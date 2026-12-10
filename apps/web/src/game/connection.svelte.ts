// Conexão das telas com quem roda o motor (sandbox hoje, servidor na Etapa 6).
// As telas só leem `update` (a visão filtrada que chegou) e enviam ações; nunca calculam regra.
import type {
  Action,
  ChatMode,
  GameEvent,
  RejectReason,
  SeatId,
  SeatView,
  TableView,
} from '@who-made-the-mess/engine'
import type { RoomNotice, RoomStatus } from '@who-made-the-mess/protocol'
import { PuzzleLocal } from './puzzle-local.svelte.ts'

/** Tempo real, atualizado 5 vezes por segundo, para as contagens regressivas. */
export const ticker = $state({ real: performance.now() })
setInterval(() => {
  ticker.real = performance.now()
}, 200)

export interface ClockState {
  /** Instante do jogo no momento do envio. */
  now: number
  speed: number
  paused: boolean
}

/** Opções da sala que as telas precisam conhecer (públicas). */
export interface RoomSettings {
  chatMode: ChatMode
  /** Quem pode silenciar no chat. */
  hostSeat: SeatId | null
}

export interface Update {
  view: TableView | SeatView
  events: GameEvent[]
  clock: ClockState
  /** Um bot está jogando este assento agora. */
  bot: boolean
  settings: RoomSettings
}

/** Aviso da sala (conexões, bots, mesa) com a hora em que chegou. */
export interface RoomLogEntry {
  id: number
  real: number
  notice: RoomNotice
}

export interface LogEntry {
  id: number
  /** Tempo real em que o evento chegou (para os avisos rápidos). */
  real: number
  event: GameEvent
}

const LOG_SIZE = 30

export abstract class Connection {
  update = $state<Update | null>(null)
  /** Puzzles jogados neste aparelho (só desta partida). */
  readonly puzzles = new PuzzleLocal()
  reject = $state<{ reason: RejectReason | string; real: number } | null>(null)
  /** Situação pública da sala no servidor (modo, mesa, bots); `null` no sandbox. */
  room = $state<RoomStatus | null>(null)
  roomLog = $state<RoomLogEntry[]>([])
  log = $state<LogEntry[]>([])
  /** Ligado ao anfitrião agora? (falso = conexão perdida, tentando de novo). */
  online = $state(true)
  private receivedAt = 0
  private nextLogId = 1

  abstract act(action: Action): void

  /** Instante de jogo estimado agora (o relógio do anfitrião, extrapolado). */
  now(): number {
    const u = this.update
    if (!u) return 0
    const c = u.clock
    if (c.paused) return c.now
    return Math.floor(c.now + Math.max(0, ticker.real - this.receivedAt) * c.speed)
  }

  receive(update: Update): void {
    const restarted = this.update !== null && update.view.now < this.update.view.now
    this.update = update
    this.receivedAt = performance.now()
    if (restarted) {
      this.log = []
      this.puzzles.reset()
    }
    if (update.events.length > 0) {
      const real = this.receivedAt
      const entries = update.events.map((event) => ({ id: this.nextLogId++, real, event }))
      this.log = [...entries.reverse(), ...this.log].slice(0, LOG_SIZE)
    }
  }

  /** Avisos da sala que chegaram junto com uma atualização. */
  receiveNotices(notices: readonly RoomNotice[]): void {
    if (notices.length === 0) return
    const real = performance.now()
    const entries = notices.map((notice) => ({ id: this.nextLogId++, real, notice }))
    this.roomLog = [...entries.reverse(), ...this.roomLog].slice(0, LOG_SIZE)
  }

  /** A sala voltou ao lobby (jogar de novo): esquece a partida que acabou. */
  clearGame(): void {
    this.update = null
    this.puzzles.reset()
    this.log = []
    this.roomLog = []
    this.reject = null
    this.room = null
  }

  rejected(reason: RejectReason | string): void {
    this.reject = { reason, real: performance.now() }
  }
}

/** Conexão parada numa visão fixa (galeria de telas e testes). Ações só são anotadas. */
export class StaticConnection extends Connection {
  readonly acted: Action[] = []

  /** `toast`: o aviso rápido do evento mais novo fica na tela (para a galeria). */
  constructor(update: Update, log: GameEvent[] = [], toast = false) {
    super()
    this.receive({ ...update, events: log })
    const real = toast ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY
    this.log = this.log.map((entry) => ({ ...entry, real }))
  }

  /** Mostra uma recusa fixa (galeria). */
  showReject(reason: RejectReason): void {
    this.reject = { reason, real: Number.POSITIVE_INFINITY }
  }

  act(action: Action): void {
    this.acted.push(action)
  }
}
