// Uma sala = um Durable Object (spec, seção 9). Guarda o estado completo e envia a cada conexão
// só a própria visão (`viewFor`) e os eventos que ela pode ver. WebSocket com a API de hibernação:
// no lobby parado e depois do fim, a sala hiberna; durante a partida, um temporizador a mantém
// acordada (prazos do motor, bots, bot que assume). O estado vai para o armazenamento em
// eventos-chave e a cada `persistEveryMs`, e um alarme de segurança retoma a partida se a sala
// reiniciar. Nenhum log aqui: nada de papel, posição, tarefas, semente, segredo ou chat.
import { DurableObject } from 'cloudflare:workers'
import { roomParams, type Locale } from '@who-made-the-mess/content'
import {
  EMPTY_COUNTER,
  RoomCore,
  TOKEN_BYTES,
  countMessage,
  hashToken,
  tokenFromBytes,
  type RoomData,
  type WindowCounter,
} from '@who-made-the-mess/kit'
import {
  PING,
  PONG,
  PROTOCOL_VERSION,
  parseClientMessage,
  type ErrorCode,
  type RoomMode,
  type RoomNotice,
  type ServerMessage,
  type Viewer,
} from '@who-made-the-mess/protocol'
import type { BotMemory } from '@who-made-the-mess/bots'
import type { Action, GameEvent, GameState } from '@who-made-the-mess/engine'
import { mansionGame, nicknamesFor, stateToStore, type GameOptions, type GameView } from './game.ts'
import { USAGE_NAME } from './usage.ts'

type Core = RoomCore<GameState, Action, GameEvent, GameOptions, GameView, BotMemory>
type Data = RoomData<GameState, GameOptions, BotMemory>
export type Outgoing = ServerMessage<GameView, GameEvent, GameOptions>

/** O que fica gravado. */
interface Stored {
  data: Data
  locale: Locale
  /** Última atividade no lobby (para fechar lobbies parados). */
  activeAt: number
}

/** Dados de cada conexão (sobrevivem à hibernação; máximo 16 KB). */
interface Attachment {
  viewer: Viewer | null
  counter: WindowCounter
}

export interface CreateRoomArgs {
  code: string
  mode: RoomMode
  locale: Locale
}

export type CreateRoomResult = { ok: true; token: string } | { ok: false; error: 'exists' }

const KEY = 'room'
const SAFETY_ALARM_MS = 60_000
/** Conexões a mais aceitas além dos assentos e da mesa (troca de aparelho, reconexão). */
const SOCKET_SLACK = 4
const RULES = {
  minHumans: roomParams.minHumans,
  botTakeoverMs: roomParams.botTakeoverMs,
  botThinkMs: roomParams.botThinkMs,
}

export class Room extends DurableObject<Env> {
  private core: Core | null = null
  private locale: Locale = 'pt-BR'
  private activeAt = 0
  private loaded = false
  private wakeTimer: ReturnType<typeof setTimeout> | null = null
  private flushTimer: ReturnType<typeof setTimeout> | null = null
  private lastPersist = 0
  /** Eventos ainda não enviados (agrupados em janelas de `batchMs`). */
  private pendingEvents: GameEvent[] = []
  private pendingNotices: RoomNotice[] = []
  /** Última vez que havia alguém conectado (para fechar a partida abandonada). */
  private lastSocketAt = 0
  /** Alarme já marcado (evita regravar o mesmo horário). */
  private alarmAt: number | null = null
  /** Um "começar" esperando a reserva da partida no contador do dia (toque duplo). */
  private startPending = false

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // O batimento do cliente é respondido sem acordar a sala.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
    void ctx.blockConcurrencyWhile(() => this.load())
  }

  // ---------- Criação (chamada pelo Worker, por RPC) ----------

  async create(args: CreateRoomArgs): Promise<CreateRoomResult> {
    await this.load()
    if (this.core) return { ok: false, error: 'exists' }
    const now = Date.now()
    const token = newToken()
    const hash = await hashToken(token, crypto.subtle)
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] as number
    this.locale = args.locale
    this.core = RoomCore.create(mansionGame, RULES, nicknamesFor(args.locale), {
      code: args.code,
      mode: args.mode,
      now,
      seed,
      tableTokenHash: args.mode === 'table' ? hash : null,
    }) as Core
    // Só celulares: quem cria é o primeiro assento (anfitrião).
    if (args.mode === 'phones') this.core.join(hash)
    this.core.drain()
    this.activeAt = now
    await this.persist()
    return { ok: true, token }
  }

  // ---------- WebSocket ----------

  override async fetch(request: Request): Promise<Response> {
    await this.load()
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('Esperava WebSocket.', { status: 426 })
    if (!this.core) return new Response('Sala não encontrada.', { status: 404 })
    // Conexões além dos assentos, da mesa e de uma folga (trocas e reconexões) são recusadas.
    if (this.ctx.getWebSockets().length >= mansionGame.seats.max + 1 + SOCKET_SLACK)
      return new Response('Sala cheia.', { status: 503 })
    const pair = new WebSocketPair()
    const [client, server] = [pair[0], pair[1]]
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ viewer: null, counter: EMPTY_COUNTER } satisfies Attachment)
    return new Response(null, { status: 101, webSocket: client })
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    await this.load()
    const core = this.core
    if (!core) return this.fail(ws, 'room-closed')
    const now = Date.now()
    const att = attachmentOf(ws)
    const limited = countMessage(att.counter, now, roomParams.messages)
    att.counter = limited.counter
    ws.serializeAttachment(att)
    if (!limited.allowed) {
      // Passou muito do limite: fecha. Passou pouco: só avisa.
      if (limited.counter.count > roomParams.messages.max * 2) return this.fail(ws, 'rate-limited')
      return this.send(ws, { t: 'rejected', reason: 'rate-limited' })
    }
    const msg = parseClientMessage(message, roomParams.messages.maxBytes)
    if (!msg) return this.fail(ws, 'bad-message')

    if (att.viewer === null) {
      if (msg.t !== 'hello') return this.fail(ws, 'bad-message')
      return this.hello(ws, att, msg.token, msg.v, now)
    }
    const viewer = att.viewer
    switch (msg.t) {
      case 'hello':
        return this.fail(ws, 'bad-message')
      case 'resync':
        this.sendFull(ws, viewer)
        return
      case 'lobby': {
        if (msg.cmd.type === 'start' && core.data.hostSeat === viewer && !core.startCheck()) {
          // A reserva é uma chamada a outro objeto: outras mensagens podem chegar no meio.
          if (this.startPending) return
          this.startPending = true
          let reserved: boolean
          try {
            reserved = await this.reserveGame()
          } finally {
            this.startPending = false
          }
          if (!reserved) return this.send(ws, { t: 'rejected', reason: 'server-full' })
          if (this.core !== core) return
        }
        const r = core.lobby(viewer, msg.cmd, now)
        if (!r.ok) return this.send(ws, { t: 'rejected', reason: r.reason })
        this.activeAt = now
        if (msg.cmd.type === 'leave') {
          ws.serializeAttachment({ ...att, viewer: null })
          ws.close(1000, 'leave')
        }
        break
      }
      case 'action': {
        const r = core.act(viewer, msg.action, now)
        if (!r.ok) this.send(ws, { t: 'rejected', reason: r.reason })
        break
      }
    }
    await this.afterChange()
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    await this.load()
    this.dropConnection(ws)
    await this.afterChange()
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.load()
    this.dropConnection(ws)
    await this.afterChange()
  }

  override async alarm(): Promise<void> {
    await this.load()
    this.alarmAt = null
    const core = this.core
    if (!core) return
    const now = Date.now()
    if (this.expired(now)) return this.close()
    if (core.data.phase === 'playing') {
      core.tick(now)
      await this.afterChange()
      return
    }
    await this.scheduleAlarm()
  }

  // ---------- Entrada ----------

  private async hello(
    ws: WebSocket,
    att: Attachment,
    token: string | null,
    version: number,
    now: number,
  ): Promise<void> {
    const core = this.core as Core
    if (version !== PROTOCOL_VERSION) return this.fail(ws, 'version')
    let viewer: Viewer
    let newSeatToken: string | null = null
    if (token !== null) {
      const found = core.resume(await hashToken(token, crypto.subtle))
      if (found === null) return this.fail(ws, 'bad-token')
      viewer = found
    } else {
      newSeatToken = newToken()
      const joined = core.join(await hashToken(newSeatToken, crypto.subtle))
      if (!joined.ok) return this.fail(ws, joined.error)
      viewer = joined.seat
    }
    // Uma conexão por assento (ou mesa): a mais nova vale, a antiga é fechada.
    for (const other of this.ctx.getWebSockets()) {
      if (other !== ws && attachmentOf(other).viewer === viewer) {
        other.serializeAttachment({ ...attachmentOf(other), viewer: null })
        this.fail(other, 'replaced')
      }
    }
    ws.serializeAttachment({ ...att, viewer })
    core.connect(viewer)
    this.activeAt = now
    this.send(ws, {
      t: 'welcome',
      v: PROTOCOL_VERSION,
      you: viewer,
      token: newSeatToken,
      serverNow: now,
    })
    this.sendFull(ws, viewer)
    await this.afterChange()
  }

  private dropConnection(ws: WebSocket): void {
    const core = this.core
    const viewer = attachmentOf(ws).viewer
    ws.serializeAttachment({ ...attachmentOf(ws), viewer: null })
    if (!core || viewer === null) return
    // Ainda há outra conexão deste assento? Então ele continua no ar.
    if (this.socketsOf(viewer).length === 0) core.disconnect(viewer, Date.now())
  }

  // ---------- Envio ----------

  /** Depois de cada mudança: agrupa o envio, grava se preciso e agenda o próximo despertar. */
  private async afterChange(): Promise<void> {
    const core = this.core
    if (!core) return
    const out = core.drain()
    this.pendingEvents.push(...out.events)
    this.pendingNotices.push(...out.notices)
    if (out.lobbyChanged) this.lobbyDirty = true
    if (out.stateChanged || out.events.length > 0 || out.notices.length > 0) this.stateDirty = true
    if (this.lobbyDirty || this.stateDirty) this.scheduleFlush()
    const now = Date.now()
    if (out.persistNow || now - this.lastPersist >= roomParams.persistEveryMs) await this.persist()
    if (this.identifiedSockets() > 0) this.lastSocketAt = now
    else if (core.data.phase === 'playing' && now - this.lastSocketAt >= roomParams.abandonedMs)
      return this.close()
    this.scheduleWake()
  }

  private lobbyDirty = false
  private stateDirty = false

  private scheduleFlush(): void {
    if (this.flushTimer !== null) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      this.flush()
    }, roomParams.batchMs)
  }

  /** Envia o que mudou: lobby para todos e a visão de cada um com os eventos que ele pode ver. */
  private flush(): void {
    const core = this.core
    if (!core) return
    const events = this.pendingEvents
    const notices = this.pendingNotices
    const lobby = this.lobbyDirty
    const state = this.stateDirty
    this.pendingEvents = []
    this.pendingNotices = []
    this.lobbyDirty = false
    this.stateDirty = false
    const now = Date.now()
    for (const ws of this.ctx.getWebSockets()) {
      const viewer = attachmentOf(ws).viewer
      if (viewer === null) continue
      if (lobby) this.send(ws, { t: 'lobby', lobby: core.lobbyFor(viewer), serverNow: now })
      if (state) this.sendState(ws, viewer, events, notices, now)
    }
  }

  private sendFull(ws: WebSocket, viewer: Viewer): void {
    const core = this.core as Core
    const now = Date.now()
    this.send(ws, { t: 'lobby', lobby: core.lobbyFor(viewer), serverNow: now })
    this.sendState(ws, viewer, [], [], now)
  }

  private sendState(
    ws: WebSocket,
    viewer: Viewer,
    events: readonly GameEvent[],
    notices: RoomNotice[],
    now: number,
  ): void {
    const core = this.core as Core
    const seen = core.viewFor(viewer, events)
    if (!seen) return
    this.send(ws, {
      t: 'state',
      view: seen.view,
      events: seen.events,
      notices,
      room: core.status(),
      bot: core.isBotControlled(viewer),
      serverNow: now,
    })
  }

  private send(ws: WebSocket, msg: Outgoing): void {
    try {
      ws.send(JSON.stringify(msg))
    } catch {
      // Conexão já fechada: o close cuida do resto.
    }
  }

  private fail(ws: WebSocket, code: ErrorCode): void {
    this.send(ws, { t: 'error', code })
    try {
      ws.close(4000, code)
    } catch {
      // Já fechada.
    }
  }

  /** Conexões que já disseram quem são (as que só abriram não contam como alguém na sala). */
  private identifiedSockets(): number {
    return this.ctx.getWebSockets().filter((ws) => attachmentOf(ws).viewer !== null).length
  }

  private socketsOf(viewer: Viewer): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => attachmentOf(ws).viewer === viewer)
  }

  // ---------- Tempo ----------

  /** Durante a partida: temporizador até o próximo prazo, bot ou tomada de assento. */
  private scheduleWake(): void {
    if (this.wakeTimer !== null) clearTimeout(this.wakeTimer)
    this.wakeTimer = null
    const core = this.core
    let at = core?.nextWake() ?? null
    if (!core || at === null) return
    if (this.identifiedSockets() === 0)
      at = Math.min(at, this.lastSocketAt + roomParams.abandonedMs)
    this.wakeTimer = setTimeout(
      () => {
        this.wakeTimer = null
        try {
          core.tick(Date.now())
        } catch {
          // Sem log (nada privado sai daqui); a sala segue e o alarme de segurança continua.
        }
        void this.afterChange()
      },
      Math.max(0, at - Date.now()),
    )
  }

  /**
   * Alarme: na partida, um alarme de segurança (se a sala reiniciar, ele a acorda e o jogo
   * continua de onde foi gravado); no lobby e depois do fim, a expiração.
   */
  private async scheduleAlarm(): Promise<void> {
    const core = this.core
    if (!core) return
    const d = core.data
    let at: number
    if (d.phase === 'playing') at = Date.now() + SAFETY_ALARM_MS
    else if (d.phase === 'finished') at = (d.finishedAt ?? Date.now()) + roomParams.finishedTtlMs
    else at = this.activeAt + roomParams.lobbyIdleMs
    at = Math.min(at, d.createdAt + roomParams.roomTtlMs)
    // Depois do fim, o alvo não muda: não regrava o mesmo alarme.
    if (d.phase !== 'playing' && at === this.alarmAt) return
    this.alarmAt = at
    await this.ctx.storage.setAlarm(at)
  }

  private expired(now: number): boolean {
    const d = (this.core as Core).data
    if (now >= d.createdAt + roomParams.roomTtlMs) return true
    if (d.phase === 'finished') return now >= (d.finishedAt ?? now) + roomParams.finishedTtlMs
    if (d.phase === 'lobby') return now >= this.activeAt + roomParams.lobbyIdleMs
    return false
  }

  // ---------- Armazenamento ----------

  private async load(): Promise<void> {
    if (this.loaded) return
    const stored = await this.ctx.storage.get<Stored>(KEY)
    this.alarmAt = await this.ctx.storage.getAlarm()
    this.loaded = true
    if (!stored) return
    this.locale = stored.locale
    this.activeAt = stored.activeAt
    this.core = new RoomCore(mansionGame, RULES, nicknamesFor(stored.locale), stored.data) as Core
    // Quem estava no ar mas não tem mais conexão (a sala reiniciou) fica fora do ar; o bot
    // assume no tempo de sempre e a pessoa retoma ao reconectar.
    const now = Date.now()
    this.lastSocketAt = now
    // O que foi lido é o que está gravado: a próxima gravação periódica conta a partir daqui.
    this.lastPersist = now
    // A presença não é gravada: refeita a partir das conexões abertas.
    const online = new Set(this.ctx.getWebSockets().map((ws) => attachmentOf(ws).viewer))
    if (online.has('table')) this.core.connect('table')
    else this.core.disconnect('table', now)
    for (const seat of stored.data.seats) {
      if (online.has(seat.id)) this.core.connect(seat.id)
      else this.core.disconnect(seat.id, now)
    }
    this.core.drain()
    // Depois de reiniciar, a partida continua: o temporizador volta a rodar.
    if (stored.data.phase === 'playing') this.scheduleWake()
  }

  private async persist(): Promise<void> {
    const core = this.core
    if (!core) return
    this.lastPersist = Date.now()
    const data = core.data
    await this.ctx.storage.put<Stored>(KEY, {
      // O chat da reunião nunca é gravado.
      data: data.game ? { ...data, game: stateToStore(data.game) } : data,
      locale: this.locale,
      activeAt: this.activeAt,
    })
    await this.scheduleAlarm()
  }

  /** Fecha a sala: avisa e fecha as conexões e apaga tudo (alarme incluído). */
  private async close(): Promise<void> {
    for (const ws of this.ctx.getWebSockets()) this.fail(ws, 'room-closed')
    if (this.wakeTimer !== null) clearTimeout(this.wakeTimer)
    if (this.flushTimer !== null) clearTimeout(this.flushTimer)
    this.wakeTimer = null
    this.flushTimer = null
    this.core = null
    this.alarmAt = null
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
  }

  /** Conta uma partida no limite diário (plano gratuito). */
  private async reserveGame(): Promise<boolean> {
    try {
      const usage = this.env.USAGE.get(this.env.USAGE.idFromName(USAGE_NAME))
      return await usage.reserve('game', Date.now())
    } catch {
      return false
    }
  }
}

function attachmentOf(ws: WebSocket): Attachment {
  return (
    (ws.deserializeAttachment() as Attachment | null) ?? { viewer: null, counter: EMPTY_COUNTER }
  )
}

function newToken(): string {
  return tokenFromBytes(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)))
}
