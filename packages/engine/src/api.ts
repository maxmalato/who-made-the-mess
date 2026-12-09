// Ações, eventos, visões e resultado das funções do motor (spec, seções 3, 4 e 4.1).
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

/**
 * Estado final do puzzle falso desta etapa. Na Etapa 3, `puzzle-submit` passa a levar o
 * estado real do puzzle, conferido por `verify`.
 */
export const FAKE_PUZZLE_SOLVED = 'solved'

export type Action =
  | { type: 'move'; to: RoomId }
  | { type: 'secret-passage'; to: RoomId }
  | { type: 'open-station'; station: StationId }
  | { type: 'leave-station' }
  | { type: 'puzzle-submit'; station: StationId; finalState: unknown }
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
  | { type: 'person-left'; seat: SeatId | null; room: RoomId }
  | { type: 'person-arrived'; seat: SeatId | null; room: RoomId; viaPassage: boolean }
  | { type: 'scare-witnessed'; actor: SeatId | null; victim: SeatId; room: RoomId }
  | { type: 'task-done'; station: StationId; points: number }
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
  peek: { room: RoomId; until: number; people: PersonInRoom[] } | null
}

export type Viewer = SeatId | 'table'
