// Anfitrião do sandbox (só desenvolvimento; spec, seção 11; roadmap, Etapa 2).
// Guarda UM motor em memória, com relógio virtual acelerável e pausável, e roda os bots.
// Serve à página do sandbox (tudo no navegador) e ao modo em rede local (no servidor do Vite).
// Toda regra vem do motor: aqui só se agenda o tempo e se repassam visões filtradas.
import {
  DEFAULT_SKILL,
  EMPTY_MEMORY,
  botMove,
  type BotMemory,
  type BotSkill,
} from '@who-made-the-mess/bots'
import { wordList } from '@who-made-the-mess/content'
import {
  advance,
  eventsFor,
  newGame,
  nextDeadline,
  nextUint32,
  seedRng,
  transition,
  viewFor,
  type Action,
  type ChatMode,
  type GameData,
  type GameEvent,
  type GameState,
  type Level,
  type PuzzleRegistry,
  type RejectReason,
  type RngState,
  type SeatId,
  type SeatView,
  type TableView,
  type Viewer,
} from '@who-made-the-mess/engine'
import { createPuzzleRegistry } from '@who-made-the-mess/puzzles'

/** Nomes fictícios para os assentos do sandbox (CLAUDE.md, dados de exemplo). */
export const SANDBOX_NAMES = [
  'Ana',
  'Bruno',
  'Carla',
  'Diego',
  'Elisa',
  'Fábio',
  'Gabi',
  'Hugo',
  'Iara',
  'João',
  'Kátia',
  'Léo',
] as const

export interface SandboxOptions {
  seats: number
  seed: number
  partyMs: number
  chatMode: ChatMode
  revealRole: boolean
  specialsOn: boolean
  /** Tempo do puzzle falso por nível (pessoas e bots). Metas das regras, seção 6.1. */
  solveMs: Record<Level, number>
  /** Intervalo médio entre decisões de um bot (tempo de jogo). */
  botThinkMs: number
}

export function defaultOptions(data: GameData): SandboxOptions {
  return {
    seats: 6,
    seed: 1,
    partyMs: data.rules.partyDurationsMs.default,
    chatMode: 'free',
    revealRole: true,
    specialsOn: false,
    solveMs: { ...DEFAULT_SKILL.solveMs },
    botThinkMs: 1500,
  }
}

export interface ClockState {
  /** Instante do jogo no momento do envio. */
  now: number
  speed: number
  paused: boolean
}

export interface Update {
  view: TableView | SeatView
  events: GameEvent[]
  clock: ClockState
  bot: boolean
  options: SandboxOptions
}

/** Relógio e temporizador reais, injetáveis para teste. */
export interface Timers {
  realNow(): number
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

export const realTimers: Timers = {
  realNow: () => performance.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
}

/** Relógio virtual: tempo de jogo = tempo real × velocidade, com pausa. */
export class VirtualClock {
  private readonly timers: Timers
  private base = 0
  private realBase: number
  speed = 1
  paused = false

  constructor(timers: Timers) {
    this.timers = timers
    this.realBase = timers.realNow()
  }

  now(): number {
    if (this.paused) return this.base
    return Math.floor(this.base + (this.timers.realNow() - this.realBase) * this.speed)
  }

  private rebase(): void {
    this.base = this.now()
    this.realBase = this.timers.realNow()
  }

  setSpeed(speed: number): void {
    this.rebase()
    this.speed = speed
  }

  setPaused(paused: boolean): void {
    this.rebase()
    this.paused = paused
  }

  reset(): void {
    this.base = 0
    this.realBase = this.timers.realNow()
  }

  /** Quanto tempo real falta até o instante de jogo `at`. */
  realDelayUntil(at: number): number {
    return Math.max(0, (at - this.now()) / this.speed)
  }
}

interface BotSlot {
  memory: BotMemory
  nextThinkAt: number
}

export type Listener = (events: GameEvent[]) => void

export class SandboxHost {
  readonly data: GameData
  readonly clock: VirtualClock
  private readonly timers: Timers
  private timer: unknown = null
  private listeners = new Set<Listener>()
  private rng: RngState = seedRng(1)
  private bots = new Map<SeatId, BotSlot>()
  /** Os 8 tipos de puzzle (injetados no motor). */
  private readonly puzzles: PuzzleRegistry = createPuzzleRegistry({ words: wordList })
  options: SandboxOptions
  state: GameState | null = null

  constructor(data: GameData, timers: Timers = realTimers) {
    this.data = data
    this.timers = timers
    this.clock = new VirtualClock(timers)
    this.options = defaultOptions(data)
  }

  /** Começa uma partida nova. `botSeats`: assentos jogados por bots. */
  start(options: SandboxOptions, botSeats: readonly number[] | 'all' = []): void {
    this.options = options
    const seats = Array.from({ length: options.seats }, (_, i) => ({
      id: `s${i + 1}`,
      kind: 'human' as const,
      nickname: SANDBOX_NAMES[i] ?? `Pessoa ${i + 1}`,
      badge: i,
    }))
    this.clock.reset()
    this.state = newGame(
      {
        seats,
        hostSeat: 's1',
        partyMs: options.partyMs,
        revealRole: options.revealRole,
        chatMode: options.chatMode,
        specialsOn: options.specialsOn,
      },
      this.data,
      options.seed,
      0,
    ).state
    this.rng = seedRng(options.seed + 7919)
    this.bots.clear()
    seats.forEach((seat, i) => {
      if (botSeats === 'all' || botSeats.includes(i)) this.setBot(seat.id, true)
    })
    this.emit([])
    this.schedule()
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  isBot(seat: SeatId): boolean {
    return this.bots.has(seat)
  }

  setBot(seat: SeatId, on: boolean): void {
    if (on && !this.bots.has(seat)) {
      this.bots.set(seat, { memory: EMPTY_MEMORY, nextThinkAt: this.clock.now() + this.jitter() })
    } else if (!on) {
      this.bots.delete(seat)
    }
    this.emit([])
    this.schedule()
  }

  clockState(): ClockState {
    return { now: this.clock.now(), speed: this.clock.speed, paused: this.clock.paused }
  }

  setSpeed(speed: number): void {
    this.clock.setSpeed(speed)
    this.emit([])
    this.schedule()
  }

  setPaused(paused: boolean): void {
    this.step()
    this.clock.setPaused(paused)
    this.emit([])
    this.schedule()
  }

  /** Visão filtrada de quem olha e os eventos que ele pode ver. */
  update(viewer: Viewer, events: readonly GameEvent[]): Update | null {
    if (!this.state) return null
    return {
      view: viewFor(this.state, viewer),
      events: eventsFor(events, viewer),
      clock: this.clockState(),
      bot: viewer !== 'table' && this.bots.has(viewer),
      options: this.options,
    }
  }

  /** Ação de uma pessoa. A pausa congela o jogo: nenhuma ação vale enquanto pausado. */
  act(seat: SeatId, action: Action): { ok: true } | { ok: false; reason: RejectReason } {
    if (!this.state) return { ok: false, reason: 'wrong-phase' }
    if (this.clock.paused) return { ok: false, reason: 'wrong-phase' }
    const r = transition(this.state, seat, action, { now: this.clock.now(), puzzles: this.puzzles })
    if (!r.ok) return r
    this.state = r.state
    this.emit(r.events)
    this.schedule()
    return { ok: true }
  }

  stop(): void {
    if (this.timer !== null) this.timers.clearTimeout(this.timer)
    this.timer = null
  }

  /** Aplica prazos vencidos e decisões de bots até agora. */
  step(): void {
    if (!this.state || this.clock.paused) return
    const now = this.clock.now()
    const due = advance(this.state, now)
    this.state = due.state
    const events = [...due.events]
    for (const [seat, slot] of this.bots) {
      if (slot.nextThinkAt > now || this.state.phase === 'finished') continue
      const view = viewFor(this.state, seat)
      const out = botMove({
        view,
        map: this.data.map,
        skill: this.skill(),
        memory: slot.memory,
        now,
        rolls: [this.roll(), this.roll(), this.roll()],
      })
      slot.memory = out.memory
      slot.nextThinkAt = now + this.jitter()
      if (!out.action) continue
      const r = transition(this.state, seat, out.action, { now, puzzles: this.puzzles })
      if (r.ok) {
        this.state = r.state
        events.push(...r.events)
      }
    }
    this.emit(events)
  }

  private skill(): BotSkill {
    return { ...DEFAULT_SKILL, solveMs: this.options.solveMs }
  }

  private roll(): number {
    const [value, next] = nextUint32(this.rng)
    this.rng = next
    return value / 2 ** 32
  }

  private jitter(): number {
    const base = this.options.botThinkMs
    return Math.round(base * (0.6 + this.roll() * 0.8))
  }

  private emit(events: GameEvent[]): void {
    for (const listener of this.listeners) listener(events)
  }

  /** Agenda o próximo despertar: o prazo mais próximo do motor ou a próxima decisão de bot. */
  private schedule(): void {
    this.stop()
    if (!this.state || this.clock.paused || this.state.phase === 'finished') return
    let wake = nextDeadline(this.state) ?? Number.POSITIVE_INFINITY
    for (const slot of this.bots.values()) wake = Math.min(wake, slot.nextThinkAt)
    if (!Number.isFinite(wake)) return
    // Teto de 1 s real: mantém o relógio dos clientes em dia mesmo sem prazos.
    const delay = Math.min(1000, this.clock.realDelayUntil(wake))
    this.timer = this.timers.setTimeout(() => {
      this.timer = null
      this.step()
      this.schedule()
    }, delay)
  }
}
