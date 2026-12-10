// Conexão com o servidor de verdade (Etapa 6): WebSocket da sala, token guardado no aparelho para
// voltar ao mesmo assento, reconexão com espera crescente e batimento. As telas continuam só lendo
// `update` (a visão filtrada que o servidor mandou) e enviando ações.
import type { Action } from '@who-made-the-mess/engine'
import {
  PING,
  PROTOCOL_VERSION,
  type ErrorCode,
  type LobbyCommand,
  type LobbyState,
  type ServerMessage,
  type Viewer,
} from '@who-made-the-mess/protocol'
import type { GameEvent, SeatView, TableView } from '@who-made-the-mess/engine'
import { Connection } from '../game/connection.svelte.ts'
import type { LobbyOptions } from '../ui/lobby/types.ts'
import { checkServer } from './server-status.ts'
import { forgetToken, loadToken, saveToken, type TokenRole } from './tokens.ts'

type Incoming = ServerMessage<SeatView | TableView, GameEvent, LobbyOptions>

/** Erros finais: a conexão não tenta de novo sozinha. */
export type FatalError = ErrorCode | 'not-found'

const PING_MS = 20_000
const RETRY_MS = [500, 1000, 2000, 4000, 8000]
/** Tentativas seguidas sem conexão antes de perguntar ao servidor se ele chegou ao limite do dia. */
const CHECK_AFTER_TRIES = 3

/** Monta o endereço do WebSocket da sala no mesmo site (http → ws, https → wss). */
export function socketUrl(code: string, origin: string = location.origin): string {
  return `${origin.replace(/^http/, 'ws')}/api/rooms/${code}/ws`
}

export class NetConnection extends Connection {
  lobby = $state<LobbyState<LobbyOptions> | null>(null)
  you = $state<Viewer | null>(null)
  error = $state<FatalError | null>(null)
  /** Já recebeu o `welcome` alguma vez (a sala existe e o assento vale). */
  joined = $state(false)
  readonly code: string
  readonly role: TokenRole
  private ws: WebSocket | null = null
  private tries = 0
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private pingTimer: ReturnType<typeof setInterval> | null = null
  private closedByUs = false
  /** Já perguntou ao servidor nesta sequência de falhas. */
  private checked = false

  constructor(code: string, role: TokenRole) {
    super()
    this.code = code
    this.role = role
    this.online = false
    this.open()
    addEventListener('online', this.onWake)
    document.addEventListener('visibilitychange', this.onWake)
  }

  act(action: Action): void {
    this.send({ t: 'action', action })
  }

  lobbyCommand(cmd: LobbyCommand): void {
    this.send({ t: 'lobby', cmd })
  }

  /** Volta a jogar nesta aba depois de outra aba ter tomado o lugar. */
  reconnect(): void {
    this.error = null
    this.tries = 0
    this.open()
  }

  close(): void {
    this.closedByUs = true
    this.stopTimers()
    removeEventListener('online', this.onWake)
    document.removeEventListener('visibilitychange', this.onWake)
    this.ws?.close(1000, 'bye')
    this.ws = null
  }

  /** Sair da sala (no lobby ou depois do fim): libera o assento e esquece o token. */
  leave(): void {
    this.lobbyCommand({ type: 'leave' })
    forgetToken(this.code, this.role)
    this.close()
  }

  private open(): void {
    if (this.closedByUs || this.error) return
    // A mesa só entra com o próprio token: sem ele, nunca vira um assento por engano.
    if (this.role === 'table' && loadToken(this.code, 'table') === null) {
      this.error = 'bad-token'
      return
    }
    this.stopTimers()
    // Uma conexão anterior ainda aberta (ex.: "jogar aqui" tocado duas vezes) é fechada antes.
    const old = this.ws
    this.ws = null
    old?.close(1000, 'reopen')
    const ws = new WebSocket(socketUrl(this.code))
    this.ws = ws
    ws.addEventListener('open', () => {
      this.send({ t: 'hello', v: PROTOCOL_VERSION, token: loadToken(this.code, this.role) })
      this.pingTimer = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send(PING), PING_MS)
    })
    ws.addEventListener('message', (e) => {
      // Só a conexão atual fala com a tela.
      if (this.ws !== ws || typeof e.data !== 'string' || e.data === 'pong') return
      let msg: Incoming
      try {
        msg = JSON.parse(e.data) as Incoming
      } catch {
        return
      }
      this.handle(msg)
    })
    ws.addEventListener('close', () => {
      if (this.ws !== ws) return
      this.ws = null
      this.online = false
      this.stopTimers()
      if (this.closedByUs || this.error) return
      // Nunca entrou e a conexão caiu de cara: a sala não existe, a rede está fora ou o servidor
      // chegou ao limite do dia (aí, "servidor cheio" no lugar de "sala não encontrada").
      if (!this.joined && this.tries >= 2) {
        void this.failAfterCheck('not-found')
        return
      }
      // Já estava na sala e não volta: talvez o servidor tenha chegado ao limite do dia.
      if (this.joined && this.tries >= CHECK_AFTER_TRIES && !this.checked) {
        this.checked = true
        void this.failAfterCheck(null)
      }
      const wait = RETRY_MS[Math.min(this.tries, RETRY_MS.length - 1)] as number
      this.tries += 1
      this.retryTimer = setTimeout(() => this.open(), wait)
    })
  }

  /** Pergunta ao servidor; cheio vira `server-full`, senão `otherwise` (ou segue tentando). */
  private async failAfterCheck(otherwise: FatalError | null): Promise<void> {
    const status = await checkServer()
    if (this.closedByUs || this.error || this.online) return
    if (status === 'full') {
      this.stopTimers()
      this.error = 'server-full'
    } else if (otherwise !== null) {
      this.error = otherwise
    }
  }

  private handle(msg: Incoming): void {
    switch (msg.t) {
      case 'welcome':
        if (msg.token) saveToken(this.code, this.role, msg.token)
        this.you = msg.you
        this.joined = true
        this.online = true
        this.tries = 0
        this.checked = false
        return
      case 'lobby':
        // Voltou ao lobby depois do fim (jogar de novo): a partida anterior some das telas.
        if (msg.lobby.phase === 'lobby' && this.update !== null) this.clearGame()
        this.lobby = msg.lobby
        return
      case 'state':
        this.room = msg.room
        this.receiveNotices(msg.notices)
        this.receive({
          view: msg.view,
          events: msg.events,
          clock: { now: msg.serverNow, speed: 1, paused: false },
          bot: msg.bot,
          settings: {
            chatMode: this.lobby?.options.chatMode ?? 'free',
            hostSeat: msg.room.hostSeat,
          },
        })
        return
      case 'rejected':
        this.rejected(msg.reason)
        return
      case 'error':
        if (msg.code === 'bad-token') forgetToken(this.code, this.role)
        this.error = msg.code
        this.online = false
        return
    }
  }

  private send(msg: object): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg))
  }

  private stopTimers(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer)
    if (this.pingTimer !== null) clearInterval(this.pingTimer)
    this.retryTimer = null
    this.pingTimer = null
  }

  /** O aparelho voltou (rede ou tela): tenta já, sem esperar o próximo intervalo. */
  private readonly onWake = (): void => {
    if (document.visibilityState !== 'visible' || this.ws || this.closedByUs || this.error) return
    this.tries = 0
    this.open()
  }
}

/** Cria a sala no servidor. Devolve o código ou o motivo da recusa. */
export async function createRoom(
  mode: 'table' | 'phones',
  locale: 'pt-BR' | 'en',
): Promise<{ ok: true; code: string } | { ok: false; error: ErrorCode | 'network' }> {
  try {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode, locale }),
    })
    // Passado o limite de requisições do dia, a Cloudflare responde 429 sem o nosso JSON.
    const body = (await res.json().catch(() => null)) as
      { ok: true; code: string; token: string } | { ok: false; error: ErrorCode } | null
    if (body === null) {
      return {
        ok: false,
        error: res.status === 429 || res.status === 503 ? 'server-full' : 'network',
      }
    }
    if (!body.ok) return body
    saveToken(body.code, mode === 'table' ? 'table' : 'seat', body.token)
    return { ok: true, code: body.code }
  } catch {
    return { ok: false, error: 'network' }
  }
}
