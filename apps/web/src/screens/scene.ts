// Cenas da galeria de telas (só desenvolvimento): partidas reais do motor, levadas a um
// momento com ações de verdade e, quando preciso, pequenos ajustes de posição no estado.
// Servem para ver e aprovar cada tela; nunca entram no build de produção.
import { gameData, wordList } from '@who-made-the-mess/content'
import {
  advance,
  newGame,
  stationDef,
  transition,
  viewFor,
  type Action,
  type ChatMode,
  type GameEvent,
  type GameState,
  type PuzzleType,
  type RejectReason,
  type RoomId,
  type SeatId,
  type Side,
  type StationId,
  type Viewer,
} from '@who-made-the-mess/engine'
import { createPuzzleRegistry } from '@who-made-the-mess/puzzles'
import { StaticConnection } from '../game/connection.svelte.ts'

const puzzles = createPuzzleRegistry({ words: wordList })

/** Nomes fictícios (CLAUDE.md, dados de exemplo). */
export const NAMES = [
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

export interface SceneOptions {
  seats?: number
  seed?: number
  chatMode?: ChatMode
  specialsOn?: boolean
  revealRole?: boolean
}

export class SceneError extends Error {}

export class Scene {
  state: GameState
  /** Eventos dirigidos e públicos desde o começo (para o registro "O que você viu"). */
  events: GameEvent[] = []
  readonly chatMode: ChatMode

  constructor(opts: SceneOptions = {}) {
    const n = opts.seats ?? 8
    this.chatMode = opts.chatMode ?? 'free'
    this.state = newGame(
      {
        seats: Array.from({ length: n }, (_, i) => ({
          id: `s${i + 1}`,
          kind: 'human' as const,
          nickname: NAMES[i] ?? `P${i + 1}`,
          badge: i,
        })),
        hostSeat: 's1',
        partyMs: gameData.rules.partyDurationsMs.default,
        revealRole: opts.revealRole ?? true,
        chatMode: this.chatMode,
        specialsOn: opts.specialsOn ?? false,
      },
      gameData,
      opts.seed ?? 7,
      0,
    ).state
  }

  get now(): number {
    return this.state.now
  }

  /** Avança o relógio até `t` (aplica os prazos vencidos). */
  at(t: number): this {
    const r = advance(this.state, Math.max(t, this.state.now))
    this.state = r.state
    this.events.push(...r.events)
    return this
  }

  /** Avança `ms` a partir de agora. */
  wait(ms: number): this {
    return this.at(this.state.now + ms)
  }

  do(seat: SeatId, action: Action): this {
    const r = transition(this.state, seat, action, { now: this.state.now, puzzles })
    if (!r.ok) throw new SceneError(`${seat} ${action.type}: ${r.reason satisfies RejectReason}`)
    this.state = r.state
    this.events.push(...r.events)
    return this
  }

  /** Ajuste direto no estado (só para montar a cena; o motor continua valendo depois). */
  edit(fn: (s: GameState) => void): this {
    const copy = structuredClone(this.state)
    fn(copy)
    this.state = copy
    return this
  }

  /** O n-ésimo assento de um lado (na ordem da mesa). */
  seat(side: Side, n = 0): SeatId {
    const list = this.state.seatOrder.filter((s) => this.state.players[s]?.side === side)
    const seat = list[n]
    if (!seat) throw new SceneError(`sem ${side} número ${n}`)
    return seat
  }

  special(role: 'watcher' | 'caretaker' | 'sneaky'): SeatId {
    const seat = this.state.seatOrder.find((s) => this.state.players[s]?.special === role)
    if (!seat) throw new SceneError(`sem ${role}`)
    return seat
  }

  /** Põe uma pessoa numa sala, parada e sem fazer nada. */
  place(seat: SeatId, room: RoomId): this {
    return this.edit((s) => {
      const p = s.players[seat]
      if (!p) return
      p.room = room
      p.movingTo = null
      p.activity = null
    })
  }

  /** Uma tarefa (não fachada) do assento; opcionalmente troca o tipo de puzzle dela. */
  task(seat: SeatId, index = 0, type?: PuzzleType): StationId {
    const p = this.state.players[seat]
    const task = p?.tasks.filter((t) => !t.decoy)[index]
    if (!task) throw new SceneError(`${seat} sem tarefa ${index}`)
    if (type) {
      this.edit((s) => {
        const t = s.players[seat]?.tasks.find((x) => x.station === task.station)
        if (t) t.puzzleType = type
        s.stationPuzzleType[task.station] = type
      })
    }
    return task.station
  }

  /** Abre a tarefa: leva a pessoa até a sala da estação e abre o puzzle. */
  open(seat: SeatId, station: StationId): this {
    const room = stationDef(this.state.map, station)?.room
    if (!room) throw new SceneError(`estação ${station} sem sala`)
    return this.place(seat, room).do(seat, { type: 'open-station', station })
  }

  /** Conexão parada nesta cena para quem olha. */
  conn(viewer: Viewer, extra: { bot?: boolean; online?: boolean; toast?: boolean } = {}) {
    const view = viewFor(this.state, viewer)
    const seen = this.events.filter(
      (e) => e.to.kind === 'all' || (viewer !== 'table' && e.to.seats.includes(viewer)),
    )
    const c = new StaticConnection(
      {
        view,
        events: [],
        clock: { now: this.state.now, speed: 1, paused: true },
        bot: extra.bot ?? false,
        settings: { chatMode: this.chatMode, hostSeat: this.state.config.hostSeat },
      },
      seen,
      extra.toast ?? false,
    )
    if (extra.online === false) c.online = false
    return c
  }
}

/** Instante logo depois do início protegido (sustos e sino liberados). */
export const AFTER_PROTECTION = gameData.rules.startProtectionMs + 1000
