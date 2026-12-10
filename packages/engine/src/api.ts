// Ações, eventos, visões e resultado das funções do motor (spec, seções 3, 4 e 4.1).
import type { HintKind, PuzzleRegistry, PuzzleTelemetry } from './puzzle.ts'
import type {
  ChatMessage,
  Door,
  GameResult,
  GameState,
  Level,
  MeetingPhase,
  Notice,
  PrankType,
  PuzzleType,
  RoomId,
  SeatId,
  Side,
  SpecialRole,
  StationId,
  StationKind,
  WinReason,
} from './types.ts'

export type Action =
  | { type: 'move'; to: RoomId }
  | { type: 'secret-passage'; to: RoomId }
  | { type: 'open-station'; station: StationId }
  /** Sair do puzzle. `state` (tipos jogados no cliente) guarda o progresso no servidor. */
  | { type: 'leave-station'; state?: unknown }
  /** Estado final de um puzzle jogado no cliente; o servidor confere com `verify`. */
  | { type: 'puzzle-submit'; station: StationId; finalState: unknown }
  /** Uma tentativa num puzzle com segredo (Cofre, Palavras), conferida no servidor. */
  | { type: 'puzzle-move'; station: StationId; move: unknown }
  /** "Preciso de ajuda". `state` é o estado atual (tipos jogados no cliente). */
  | { type: 'ask-hint'; station: StationId; telemetry: PuzzleTelemetry; state?: unknown }
  /** Troca por outro puzzle do mesmo nível, depois de uma espera. */
  | { type: 'swap-puzzle'; station: StationId }
  | { type: 'fake-task'; station: StationId }
  | { type: 'scare'; target: SeatId }
  | { type: 'prank'; prank: PrankType; door?: Door }
  | { type: 'repair'; station: StationId; hold: boolean }
  | { type: 'use-presence-board' }
  | { type: 'use-ability'; ability: 'peek'; room: RoomId }
  | { type: 'ring-bell' }
  | { type: 'report-finding'; victim: SeatId }
  | { type: 'chat'; text: string }
  | { type: 'quick-phrase'; phraseId: string; args: string[] }
  | { type: 'vote'; target: SeatId | 'skip' }
  | { type: 'mute'; seat: SeatId }

export type ActionType = Action['type']

/** Contexto de uma transição. O motor recebe o tempo, nunca o lê. */
export interface Ctx {
  /** Instante atual em ms, vindo do servidor ou de um relógio falso nos testes. */
  readonly now: number
  /** Tipos de puzzle (injetados: o motor não depende do pacote `puzzles`). */
  readonly puzzles: PuzzleRegistry
}

export type RejectReason =
  | 'game-finished'
  | 'wrong-phase'
  | 'unknown-seat'
  | 'not-alive'
  | 'not-trickster'
  | 'not-resident'
  | 'not-special'
  | 'not-host'
  | 'cooldown'
  | 'protected-start'
  | 'not-in-same-room'
  | 'no-door'
  | 'door-locked'
  | 'already-moving'
  | 'busy'
  | 'station-not-here'
  | 'no-task-here'
  | 'task-done'
  | 'puzzle-invalid'
  | 'puzzle-paused'
  | 'hint-pending'
  | 'not-at-station'
  | 'invalid-target'
  | 'prank-active'
  | 'prank-limit'
  | 'prank-blocked'
  | 'no-effect'
  | 'bell-used'
  | 'bell-disabled'
  | 'no-finding'
  | 'already-voted'
  | 'chat-off'
  | 'phrases-only'
  | 'muted'
  | 'rate-limited'
  | 'text-invalid'
  | 'phrase-invalid'
  | 'clock-backwards'

/** Quem pode ver um evento. `all` inclui a mesa. */
export type Audience = { kind: 'all' } | { kind: 'seats'; seats: SeatId[] }

export type EventPayload =
  | { type: 'person-left'; seat: SeatId | null; room: RoomId; viaPassage: boolean }
  | { type: 'person-arrived'; seat: SeatId | null; room: RoomId; viaPassage: boolean }
  | { type: 'scare-witnessed'; actor: SeatId | null; victim: SeatId; room: RoomId }
  | { type: 'task-done'; station: StationId; points: number }
  | { type: 'hint-ready'; station: StationId }
  | { type: 'house-progress'; earned: number; total: number }
  | { type: 'prank-started'; prank: PrankType }
  | { type: 'prank-ended'; prank: PrankType; repaired: boolean }
  | {
      type: 'meeting-started'
      reason: 'bell' | 'finding'
      caller: SeatId
      room: RoomId | null
      victim: SeatId | null
    }
  | { type: 'meeting-phase'; phase: MeetingPhase; endsAt: number }
  | { type: 'meeting-ended' }
  | { type: 'chat-message'; message: ChatMessage }
  | { type: 'vote-cast'; votesCast: number; voters: number }
  | { type: 'meeting-result'; eliminated: SeatId | null; revealed: Side | null; tally: VoteTally }
  | { type: 'game-finished'; winner: Side; reason: WinReason }

export interface GameEvent {
  at: number
  to: Audience
  payload: EventPayload
}

export type Result =
  { ok: true; state: GameState; events: GameEvent[] } | { ok: false; reason: RejectReason }

/** Totais da votação: por alvo e Pular (sem dizer quem votou em quem). */
export interface VoteTally {
  bySeat: Record<SeatId, number>
  skip: number
}

// ---------- Visões ----------

export interface PublicAlarm {
  prank: PrankType
  /** Prazo (Pane) ou fim previsto (Apagão, Porta trancada). Sem local. */
  endsAt: number
}

export interface RosterEntry {
  seat: SeatId
  nickname: string
  badge: number
  status: 'inGame' | 'eliminated'
}

export interface PublicMeeting {
  reason: 'bell' | 'finding'
  caller: SeatId
  room: RoomId | null
  victim: SeatId | null
  phase: MeetingPhase
  phaseEndsAt: number
  votesCast: number
  voters: number
  tally: VoteTally | null
  outcome: { eliminated: SeatId | null; revealed: Side | null } | null
}

export interface PublicView {
  now: number
  phase: GameState['phase']
  partyRemainingMs: number
  houseProgress: { earned: number; total: number }
  alarms: PublicAlarm[]
  roster: RosterEntry[]
  tricksterCount: number
  /** `null` se a revelação do papel estiver desligada. */
  tricksterRemaining: number | null
  notices: Notice[]
  meeting: PublicMeeting | null
  chat: ChatMessage[] | null
  result: (GameResult & { roles: Record<SeatId, Side> }) | null
}

export type TableView = PublicView & { kind: 'table' }

export type PersonInRoom =
  | { kind: 'person'; seat: SeatId; nickname: string; badge: number; working: boolean }
  | { kind: 'someone' }

export interface DoorView {
  to: RoomId
  locked: boolean
}

export interface StationView {
  id: StationId
  kind: StationKind
  level: Level
  points: number
  puzzleType: PuzzleType | null
}

export interface TaskView {
  station: StationId
  room: RoomId
  level: Level
  puzzleType: PuzzleType
  points: number
  done: boolean
  decoy: boolean
}

export interface SeatView extends PublicView {
  kind: 'seat'
  me: {
    seat: SeatId
    side: Side
    special: SpecialRole | null
    partners: SeatId[]
    alive: boolean
    room: RoomId
    movingTo: { room: RoomId; arriveAt: number } | null
    activity: GameState['players'][string]['activity']
    bellUsesLeft: number
    muted: boolean
    myVote: SeatId | 'skip' | null
  }
  room: {
    id: RoomId
    level: Level
    people: PersonInRoom[]
    doors: DoorView[]
    secretPassage: RoomId | null
    stations: StationView[]
    finding: { victim: SeatId } | null
  }
  tasks: TaskView[]
  cooldowns: {
    scare: number | null
    peek: number | null
    presenceBoard: number
    secretPassage: number | null
    prank: Record<PrankType, number> | null
  }
  presenceBoard: { until: number; counts: Record<RoomId, number> } | null
  /**
   * Conserto que a pessoa está segurando: quando começou a contar e quando termina, ou
   * `waiting` (válvula: falta alguém na outra; decidido em 10/12/2026).
   */
  repair: RepairView | null
  puzzle: PuzzleView | null
  peek: { room: RoomId; until: number; people: PersonInRoom[] } | null
}

export type RepairView =
  | { station: StationId; waiting: true }
  | { station: StationId; waiting: false; startedAt: number; doneAt: number }

/** O puzzle aberto, só para quem está jogando. Nunca leva a instância inteira. */
export interface PuzzleView {
  station: StationId
  type: PuzzleType
  level: Level
  kind: 'client-verifiable' | 'server-secret'
  /** Muda a cada troca: o cliente descarta o estado local antigo. */
  generation: number
  /** Parte pública da instância; `null` enquanto a troca não termina. */
  view: unknown
  /** Último estado guardado no servidor (o cliente joga a partir dele). */
  state: unknown
  /** Até quando o puzzle fica parado (troca ou espera da dica). */
  pausedUntil: number | null
  hintsUsed: number
  /** A próxima ajuda chega na hora (ainda é grátis)? */
  nextHintFree: boolean
  hint: { kind: HintKind; data: unknown; ready: boolean; readyAt: number } | null
  /** Erros seguidos contados no servidor (Cofre, Palavras); o botão de ajuda pisca. */
  mistakes: number
}

export type Viewer = SeatId | 'table'
