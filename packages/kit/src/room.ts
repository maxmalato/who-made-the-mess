// Núcleo da sala, agnóstico de jogo (spec, seções 8 a 10): lobby, assentos, mesa, anfitrião,
// presença com bot que assume, e o laço de tempo (prazos do jogo, bots e tomadas de assento).
// Puro e síncrono: o relógio, a semente e os hashes vêm de fora. O estado (`RoomData`) é JSON e
// é o que o servidor grava. Quem envia as mensagens é o servidor: o núcleo só diz o que mudou.
import type {
  LobbyCommand,
  LobbySeat,
  LobbyState,
  RoomMode,
  RoomNotice,
  RoomStatus,
  SeatId,
  Viewer,
} from '@who-made-the-mess/protocol'
import type { GameDefinition, KitSeat } from './game.ts'
import { nextKitInt, nextKitUint32, seedKitRng, type KitRng } from './rng.ts'
import { sameHash } from './tokens.ts'

/** Parâmetros da sala que o kit usa (subconjunto de room.json). */
export interface RoomRules {
  minHumans: number
  botTakeoverMs: number
  botThinkMs: number
}

/** Por que um nome digitado foi recusado. */
export type NameError = 'name-short' | 'name-long' | 'name-chars' | 'name-blocked' | 'name-taken'

/**
 * Nomes da sala: o apelido dos bots, gerado pelo par (animal, adjetivo) no idioma da sala, e a
 * conferência do nome que cada pessoa digita (tamanho, letras, palavras bloqueadas, repetição).
 */
export interface NicknameSource {
  animals: number
  traits: number
  text(id: NicknameId): string
  /** Confere o nome digitado. `taken`: nomes dos outros assentos. */
  check(
    raw: string,
    taken: readonly string[],
  ): { ok: true; name: string } | { ok: false; reason: NameError }
}

export interface NicknameId {
  animal: number
  trait: number
}

/**
 * Presença de um assento de pessoa (spec, seção 10):
 * connected → away → bot (depois de `botTakeoverMs`) → connected de novo quando a pessoa volta.
 */
export type Presence = 'connected' | 'away' | 'bot'

export interface SeatRecord {
  id: SeatId
  kind: 'human' | 'bot'
  /** Par do apelido gerado (só bots; `null` para pessoas, que digitam o nome). */
  nick: NicknameId | null
  /** Vazio enquanto a pessoa não digitou o nome. */
  nickname: string
  badge: number
  tokenHash: string | null
  presence: Presence
  awaySince: number | null
}

export interface BotSlot<Memory> {
  memory: Memory
  nextThinkAt: number
}

export interface RoomData<State, Options, Memory> {
  format: 1
  code: string
  mode: RoomMode
  createdAt: number
  phase: 'lobby' | 'playing' | 'finished'
  options: Options
  tableTokenHash: string | null
  tableOnline: boolean
  hostSeat: SeatId | null
  seats: SeatRecord[]
  nextSeatNumber: number
  rng: KitRng
  game: State | null
  /** Bots ativos: assentos de bot e assentos de pessoas que caíram. */
  bots: Record<SeatId, BotSlot<Memory>>
  finishedAt: number | null
  /** Último instante usado: o relógio da sala nunca volta (o motor recusa tempo para trás). */
  lastNow: number
}

export type LobbyError =
  | 'not-host'
  | 'not-seat'
  | 'wrong-phase'
  | 'invalid-options'
  | 'room-full'
  | 'not-bot'
  | 'not-enough-seats'
  | 'not-enough-humans'
  | 'unnamed'
  | NameError

export type ActError = 'wrong-phase' | 'not-seat' | 'bot-controlled' | 'invalid-action'

export type JoinResult =
  { ok: true; seat: SeatId } | { ok: false; error: 'game-started' | 'room-full' }

/** O que mudou desde a última entrega (o servidor agrupa e envia). */
export interface Outbox<Event> {
  events: Event[]
  notices: RoomNotice[]
  lobbyChanged: boolean
  stateChanged: boolean
  /** Houve evento-chave: gravar já. */
  persistNow: boolean
}

export interface CreateRoomInput {
  code: string
  mode: RoomMode
  now: number
  seed: number
  tableTokenHash: string | null
}

type Def<State, Action, Event, Options, View, Memory> = GameDefinition<
  State,
  Action,
  Event,
  Options,
  View,
  Memory
>

export class RoomCore<State, Action, Event, Options, View, Memory> {
  readonly def: Def<State, Action, Event, Options, View, Memory>
  readonly rules: RoomRules
  readonly nicknames: NicknameSource
  data: RoomData<State, Options, Memory>
  private outbox: Outbox<Event> = emptyOutbox()

  constructor(
    def: Def<State, Action, Event, Options, View, Memory>,
    rules: RoomRules,
    nicknames: NicknameSource,
    data: RoomData<State, Options, Memory>,
  ) {
    this.def = def
    this.rules = rules
    this.nicknames = nicknames
    this.data = data
  }

  static create<S, A, E, O, V, M>(
    def: Def<S, A, E, O, V, M>,
    rules: RoomRules,
    nicknames: NicknameSource,
    input: CreateRoomInput,
  ): RoomCore<S, A, E, O, V, M> {
    return new RoomCore(def, rules, nicknames, {
      format: 1,
      code: input.code,
      mode: input.mode,
      createdAt: input.now,
      phase: 'lobby',
      options: def.defaultOptions(),
      tableTokenHash: input.tableTokenHash,
      tableOnline: false,
      hostSeat: null,
      seats: [],
      nextSeatNumber: 1,
      rng: seedKitRng(input.seed),
      game: null,
      bots: {},
      finishedAt: null,
      lastNow: input.now,
    })
  }

  // ---------- Entrada e presença ----------

  /** Assento novo de pessoa (só no lobby). O primeiro vira anfitrião. */
  join(tokenHash: string): JoinResult {
    const d = this.data
    if (d.phase !== 'lobby') return { ok: false, error: 'game-started' }
    if (d.seats.length >= this.def.seats.max) return { ok: false, error: 'room-full' }
    const seat = this.addSeat('human', tokenHash)
    seat.presence = 'connected'
    if (d.hostSeat === null) d.hostSeat = seat.id
    this.touchLobby()
    return { ok: true, seat: seat.id }
  }

  /** Quem é o dono deste token (hash)? */
  resume(tokenHash: string): Viewer | null {
    const d = this.data
    if (d.tableTokenHash !== null && sameHash(d.tableTokenHash, tokenHash)) return 'table'
    const seat = d.seats.find((s) => s.tokenHash !== null && sameHash(s.tokenHash, tokenHash))
    return seat ? seat.id : null
  }

  /** Uma conexão deste assento (ou da mesa) abriu. */
  connect(viewer: Viewer): void {
    const d = this.data
    if (viewer === 'table') {
      if (!d.tableOnline && d.phase === 'playing') this.notice({ kind: 'table-back' })
      d.tableOnline = true
      this.presenceChanged()
      return
    }
    const seat = this.seat(viewer)
    if (!seat || seat.kind !== 'human') return
    const was = seat.presence
    seat.presence = 'connected'
    seat.awaySince = null
    if (was === 'bot') {
      // A pessoa retoma já: a ação do bot que já foi aceita (um voto, por exemplo) continua valendo.
      d.bots = Object.fromEntries(Object.entries(d.bots).filter(([id]) => id !== seat.id))
      this.notice({ kind: 'player-returned', seat: seat.id })
      this.outbox.stateChanged = true
    }
    this.presenceChanged()
  }

  /** A última conexão deste assento (ou da mesa) fechou. */
  disconnect(viewer: Viewer, now: number): void {
    const d = this.data
    if (viewer === 'table') {
      if (d.tableOnline && d.phase === 'playing') this.notice({ kind: 'table-away' })
      d.tableOnline = false
      this.presenceChanged()
      return
    }
    const seat = this.seat(viewer)
    if (!seat || seat.kind !== 'human' || seat.presence !== 'connected') return
    seat.presence = 'away'
    seat.awaySince = now
    if (d.phase === 'playing') this.notice({ kind: 'seat-away', seat: seat.id })
    this.presenceChanged()
  }

  // ---------- Lobby ----------

  lobby(
    viewer: Viewer,
    cmd: LobbyCommand,
    now: number,
  ): { ok: true } | { ok: false; reason: LobbyError } {
    const d = this.data
    now = this.clock(now)
    if (d.phase === 'playing') return { ok: false, reason: 'wrong-phase' }
    if (viewer === 'table') return { ok: false, reason: 'not-seat' }
    const me = this.seat(viewer)
    if (!me) return { ok: false, reason: 'not-seat' }
    if (d.phase === 'finished') return this.afterGame(me, cmd, now)
    if (cmd.type === 'play-again') return { ok: false, reason: 'wrong-phase' }
    if (cmd.type === 'set-name') {
      const taken = d.seats
        .filter((s) => s.id !== me.id && s.nickname !== '')
        .map((s) => s.nickname)
      const r = this.nicknames.check(cmd.name, taken)
      if (!r.ok) return r
      me.nickname = r.name
      this.touchLobby()
      return { ok: true }
    }
    if (cmd.type === 'leave') {
      this.removeSeat(me.id)
      this.touchLobby()
      return { ok: true }
    }
    if (d.hostSeat !== me.id) return { ok: false, reason: 'not-host' }
    switch (cmd.type) {
      case 'set-options': {
        const options = this.def.parseOptions(cmd.options, d.options)
        if (options === null) return { ok: false, reason: 'invalid-options' }
        d.options = options
        break
      }
      case 'add-bot':
        if (d.seats.length >= this.def.seats.max) return { ok: false, reason: 'room-full' }
        this.addSeat('bot', null)
        break
      case 'remove-bot': {
        const seat = this.seat(cmd.seat)
        if (!seat || seat.kind !== 'bot') return { ok: false, reason: 'not-bot' }
        this.removeSeat(seat.id)
        break
      }
      case 'start': {
        const check = this.startCheck()
        if (check) return { ok: false, reason: check }
        this.start(now)
        return { ok: true }
      }
    }
    this.touchLobby()
    return { ok: true }
  }

  /**
   * Depois do fim: cada um pode sair, e o anfitrião leva todos de volta ao lobby (regras,
   * seção 10: revanche na mesma sala, com novos papéis e sorteios). As opções e os bots
   * continuam; quem estava com bot no lugar volta como fora do ar.
   */
  private afterGame(
    me: SeatRecord,
    cmd: LobbyCommand,
    now: number,
  ): { ok: true } | { ok: false; reason: LobbyError } {
    const d = this.data
    if (cmd.type === 'leave') {
      this.removeSeat(me.id)
      this.touchLobby()
      return { ok: true }
    }
    if (cmd.type !== 'play-again') return { ok: false, reason: 'wrong-phase' }
    if (d.hostSeat !== me.id) return { ok: false, reason: 'not-host' }
    d.phase = 'lobby'
    d.game = null
    d.finishedAt = null
    d.bots = {}
    for (const s of d.seats) {
      if (s.kind === 'human' && s.presence === 'bot') {
        s.presence = 'away'
        s.awaySince = now
      }
    }
    this.outbox.lobbyChanged = true
    this.outbox.persistNow = true
    return { ok: true }
  }

  /**
   * Por que ainda não dá para começar (ou `null` se dá). Quem entrou sem digitar o nome e já
   * saiu do ar não conta (e sai da sala ao começar); quem está conectado sem nome segura o início.
   */
  startCheck(): LobbyError | null {
    const seats = this.data.seats.filter((s) => !isDroppedAtStart(s))
    if (seats.length < this.def.seats.min) return 'not-enough-seats'
    if (seats.filter((s) => s.kind === 'human').length < this.rules.minHumans)
      return 'not-enough-humans'
    if (seats.some((s) => s.nickname === '')) return 'unnamed'
    return null
  }

  private start(now: number): void {
    const d = this.data
    const [seed, rng] = nextKitUint32(d.rng)
    d.rng = rng
    d.seats = d.seats.filter((s) => !isDroppedAtStart(s))
    const seats: KitSeat[] = d.seats.map((s) => ({
      id: s.id,
      kind: s.kind,
      nickname: s.nickname,
      badge: s.badge,
    }))
    d.game = this.def.newGame({
      seats,
      hostSeat: d.hostSeat as SeatId,
      options: d.options,
      seed,
      now,
    })
    d.phase = 'playing'
    d.bots = {}
    for (const s of d.seats) {
      // Bots desde o início e pessoas que já estão fora do ar quando a partida começa.
      if (s.kind === 'bot') this.startBot(s.id, now)
      else if (s.presence !== 'connected') {
        s.presence = 'away'
        s.awaySince ??= now
      }
    }
    this.outbox.lobbyChanged = true
    this.outbox.stateChanged = true
    this.outbox.persistNow = true
  }

  // ---------- Partida ----------

  /** Ação de uma pessoa. Prazos vencidos são aplicados antes (spec, seção 3). */
  act(viewer: Viewer, raw: unknown, now: number): { ok: true } | { ok: false; reason: string } {
    const d = this.data
    now = this.clock(now)
    if (d.phase !== 'playing' || d.game === null) return { ok: false, reason: 'wrong-phase' }
    if (viewer === 'table') return { ok: false, reason: 'not-seat' }
    const seat = this.seat(viewer)
    if (!seat || seat.kind !== 'human') return { ok: false, reason: 'not-seat' }
    if (d.bots[seat.id]) return { ok: false, reason: 'bot-controlled' }
    const action = this.def.parseAction(raw)
    if (action === null) return { ok: false, reason: 'invalid-action' }
    this.advanceTo(now)
    if (d.phase !== 'playing' || d.game === null) return { ok: false, reason: 'wrong-phase' }
    let r: ReturnType<typeof this.def.transition>
    try {
      r = this.def.transition(d.game, seat.id, action, now)
    } catch {
      // A transição é pura: um dado estranho que passou pela forma não estraga o estado.
      return { ok: false, reason: 'invalid-action' }
    }
    if (!r.ok) return r
    this.apply(r.state, r.events, now)
    return { ok: true }
  }

  /**
   * Faz o tempo andar até `now`: prazos do jogo, bots que assumem assentos e decisões dos bots.
   * O servidor chama no despertar (temporizador ou alarme) e depois agenda `nextWake`.
   */
  tick(now: number): void {
    const d = this.data
    now = this.clock(now)
    if (d.phase !== 'playing' || d.game === null) return
    this.advanceTo(now)
    for (const s of d.seats) {
      if (s.kind !== 'human' || s.presence !== 'away' || s.awaySince === null) continue
      if (now - s.awaySince < this.rules.botTakeoverMs) continue
      s.presence = 'bot'
      this.startBot(s.id, now)
      this.notice({ kind: 'bot-took-over', seat: s.id })
      this.outbox.stateChanged = true
      this.outbox.lobbyChanged = true
    }
    for (const [seatId, slot] of Object.entries(d.bots)) {
      if (d.phase !== 'playing' || d.game === null) break
      if (slot.nextThinkAt > now) continue
      const rolls: [number, number, number] = [this.roll(), this.roll(), this.roll()]
      slot.nextThinkAt = now + this.thinkDelay()
      let r: ReturnType<typeof this.def.transition> | null = null
      try {
        const out = this.def.bot.move(this.def.viewFor(d.game, seatId), slot.memory, now, rolls)
        slot.memory = out.memory
        if (out.action !== null) r = this.def.transition(d.game, seatId, out.action, now)
      } catch {
        // Um bot com problema não para a partida: ele só perde a vez (como a ação recusada).
        continue
      }
      if (r?.ok) this.apply(r.state, r.events, now)
    }
  }

  /** Próximo instante em que a sala precisa acordar (ou `null`: nada agendado). */
  nextWake(): number | null {
    const d = this.data
    if (d.phase !== 'playing' || d.game === null) return null
    let wake = this.def.nextDeadline(d.game) ?? Number.POSITIVE_INFINITY
    for (const slot of Object.values(d.bots)) wake = Math.min(wake, slot.nextThinkAt)
    for (const s of d.seats) {
      if (s.presence === 'away' && s.awaySince !== null)
        wake = Math.min(wake, s.awaySince + this.rules.botTakeoverMs)
    }
    return Number.isFinite(wake) ? wake : null
  }

  /**
   * Aplica os prazos vencidos. Sem prazo vencido, nada muda: o estado fica como está e nenhuma
   * visão é reenviada (os clientes contam o tempo a partir do relógio do servidor).
   */
  private advanceTo(now: number): void {
    const d = this.data
    if (d.game === null) return
    const deadline = this.def.nextDeadline(d.game)
    if (deadline === null || deadline > now) return
    const due = this.def.advance(d.game, now)
    this.apply(due.state, due.events, now)
  }

  private apply(state: State, events: Event[], now: number): void {
    const d = this.data
    d.game = state
    this.outbox.stateChanged = true
    this.outbox.events.push(...events)
    if (events.some((e) => this.def.isKeyEvent(e))) this.outbox.persistNow = true
    if (this.def.isFinished(state) && d.phase === 'playing') {
      d.phase = 'finished'
      d.finishedAt = now
      d.bots = {}
      this.outbox.lobbyChanged = true
      this.outbox.persistNow = true
    }
  }

  // ---------- Saída ----------

  /** Entrega o que mudou e zera a caixa de saída. */
  drain(): Outbox<Event> {
    const out = this.outbox
    this.outbox = emptyOutbox()
    return out
  }

  lobbyFor(viewer: Viewer): LobbyState<Options> {
    const d = this.data
    return {
      code: d.code,
      mode: d.mode,
      phase: d.phase,
      seats: d.seats.map((s): LobbySeat => ({
        seat: s.id,
        nickname: s.nickname,
        badge: s.badge,
        bot: s.kind === 'bot' || s.presence === 'bot',
        connected: s.kind === 'bot' || s.presence === 'connected',
        host: s.id === d.hostSeat,
      })),
      you: viewer,
      hostSeat: d.hostSeat,
      options: d.options,
      minSeats: this.def.seats.min,
      maxSeats: this.def.seats.max,
      minHumans: this.rules.minHumans,
      canStart: this.startCheck() === null,
      tableOnline: d.mode === 'table' ? d.tableOnline : null,
    }
  }

  /** Visão filtrada (`viewFor`) e eventos que este destinatário pode ver. */
  viewFor(viewer: Viewer, events: readonly Event[]): { view: View; events: Event[] } | null {
    const game = this.data.game
    if (game === null) return null
    return { view: this.def.viewFor(game, viewer), events: this.def.eventsFor(events, viewer) }
  }

  status(): RoomStatus {
    const d = this.data
    return {
      mode: d.mode,
      hostSeat: d.hostSeat,
      tableOnline: d.mode === 'table' ? d.tableOnline : null,
      bots: Object.keys(d.bots),
    }
  }

  isBotControlled(viewer: Viewer): boolean {
    return viewer !== 'table' && this.data.bots[viewer] !== undefined
  }

  // ---------- Ajudantes ----------

  seat(id: SeatId): SeatRecord | undefined {
    return this.data.seats.find((s) => s.id === id)
  }

  private addSeat(kind: 'human' | 'bot', tokenHash: string | null): SeatRecord {
    const d = this.data
    const used = new Set(d.seats.map((s) => s.badge))
    let badge = 0
    while (used.has(badge)) badge++
    const seat: SeatRecord = {
      id: `s${d.nextSeatNumber}`,
      kind,
      nick: null,
      nickname: '',
      badge,
      tokenHash,
      presence: kind === 'bot' ? 'connected' : 'away',
      awaySince: null,
    }
    d.nextSeatNumber += 1
    if (kind === 'bot') this.setBotNickname(seat)
    d.seats.push(seat)
    return seat
  }

  private removeSeat(id: SeatId): void {
    const d = this.data
    d.seats = d.seats.filter((s) => s.id !== id)
    if (d.hostSeat === id) d.hostSeat = d.seats.find((s) => s.kind === 'human')?.id ?? null
  }

  /**
   * Sorteia o apelido de um bot: animal que nenhum outro bot usa e, se o texto coincidir com o
   * nome que alguém digitou, o próximo adjetivo.
   */
  private setBotNickname(seat: SeatRecord): void {
    const others = this.data.seats.filter((s) => s.id !== seat.id)
    const animals = new Set(others.map((s) => s.nick?.animal))
    const names = new Set(others.map((s) => s.nickname.toLowerCase()))
    const free = Array.from({ length: this.nicknames.animals }, (_, i) => i).filter(
      (i) => !animals.has(i),
    )
    const [a, r1] = nextKitInt(this.data.rng, free.length)
    const [t, r2] = nextKitInt(r1, this.nicknames.traits)
    this.data.rng = r2
    const animal = free[a] as number
    for (let i = 0; i < this.nicknames.traits; i++) {
      seat.nick = { animal, trait: (t + i) % this.nicknames.traits }
      seat.nickname = this.nicknames.text(seat.nick)
      if (!names.has(seat.nickname.toLowerCase())) return
    }
  }

  private startBot(seat: SeatId, now: number): void {
    this.data.bots[seat] = {
      memory: this.def.bot.initialMemory(),
      nextThinkAt: now + this.thinkDelay(),
    }
  }

  private clock(now: number): number {
    const t = Math.max(now, this.data.lastNow)
    this.data.lastNow = t
    return t
  }

  private roll(): number {
    const [value, rng] = nextKitUint32(this.data.rng)
    this.data.rng = rng
    return value / 2 ** 32
  }

  /** Intervalo entre decisões de um bot: 60% a 140% do valor médio. */
  private thinkDelay(): number {
    return Math.round(this.rules.botThinkMs * (0.6 + this.roll() * 0.8))
  }

  private notice(notice: RoomNotice): void {
    this.outbox.notices.push(notice)
  }

  /**
   * Quem está no ar mudou: só o lobby é reenviado. A presença não é gravada (o servidor a refaz
   * a partir das conexões abertas quando a sala volta).
   */
  private presenceChanged(): void {
    this.outbox.lobbyChanged = true
  }

  private touchLobby(): void {
    this.outbox.lobbyChanged = true
    if (this.data.phase === 'lobby') this.outbox.persistNow = true
  }
}

/** Pessoa que entrou, não digitou o nome e saiu do ar: não segura o início e sai ao começar. */
function isDroppedAtStart(s: SeatRecord): boolean {
  return s.kind === 'human' && s.nickname === '' && s.presence !== 'connected'
}

function emptyOutbox<Event>(): Outbox<Event> {
  return { events: [], notices: [], lobbyChanged: false, stateChanged: false, persistNow: false }
}
