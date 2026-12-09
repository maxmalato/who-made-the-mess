// Tipos do domínio (spec, seção 4). O estado é só dado simples (sem classes, sem funções),
// para poder ser copiado, comparado, serializado e gravado pelo servidor.
import type { HintKind } from './puzzle.ts'

export type SeatId = string
export type RoomId =
  | 'attic'
  | 'library'
  | 'guestRoom'
  | 'kitchen'
  | 'hall'
  | 'diningRoom'
  | 'basement'
  | 'conservatory'
  | 'garage'
export type Level = 'easy' | 'medium' | 'hard'
export type Side = 'resident' | 'trickster'
export type SpecialRole = 'watcher' | 'caretaker' | 'sneaky'
export type StationId = string
export type StationKind = 'puzzle' | 'bell' | 'presenceBoard' | 'fuses' | 'valve'
export type PuzzleType =
  'wires' | 'lights' | 'sliding' | 'pipes' | 'sudoku' | 'sequence' | 'vault' | 'words'
export type PrankType = 'blackout' | 'doorLock' | 'breakdown'
export type ChatMode = 'free' | 'phrasesOnly' | 'off'
/** Porta entre duas salas, sempre com as salas em ordem alfabética. */
export type Door = readonly [RoomId, RoomId]

// ---------- Dados (vêm de packages/content, validados por schema) ----------

export interface StationDef {
  id: StationId
  room: RoomId
  kind: StationKind
}

export interface RoomDef {
  id: RoomId
  level: Level
  grid: readonly [row: number, col: number]
  stations: StationDef[]
}

export interface MansionMap {
  rooms: RoomDef[]
  doors: Door[]
  secretPassages: Door[]
  startRoom: RoomId
}

/** Tudo o que as regras marcam como (inicial) vive aqui (spec, seção 7). */
export interface RulesData {
  players: { min: number; max: number }
  /** Número de Traquinas por número de assentos (chave em texto: "5" a "12"). */
  tricksterCountByPlayers: Record<string, number>
  partyDurationsMs: { default: number; options: number[] }
  walkMs: number
  secretPassageMs: number
  startProtectionMs: number
  scare: { cooldownMs: number; afterMeetingCooldownMs: number }
  bell: { usesPerSeat: number }
  meeting: {
    openingMs: number
    chatMs: number
    voteMs: number
    resultMs: number
    cancelsEffects: boolean
    /** A votação acaba antes do prazo quando todos que aparecem "na partida" já votaram. */
    endVoteWhenAllVoted: boolean
  }
  tasks: {
    perResident: Record<Level, number>
    decoyMs: number
    /** Uma pessoa não recebe o mesmo tipo de puzzle mais vezes do que isto. */
    maxSameTypePerSeat: number
  }
  puzzleTypes: PuzzleType[]
  /** Parâmetros de cada tipo em cada nível (tamanhos, quantidades). */
  puzzleParams: Record<PuzzleType, Record<Level, Readonly<Record<string, number>>>>
  points: Record<Level, number>
  hints: {
    freeCount: number
    waitMs: number
    pointPenalty: number
    minPoints: number
    offerAfterMistakes: number
    idleMs: number
    /** A partir deste progresso (0 a 1), a ajuda é "falta pouco". */
    almostProgress: number
    /** Jogadas repetidas em laço a partir das quais a ajuda sugere recomeçar. */
    loopRepeats: number
  }
  swapPuzzleWaitMs: number
  pranks: {
    blackout: { durationMs: number; cooldownMs: number }
    doorLock: { durationMs: number; cooldownMs: number }
    breakdown: {
      deadlineMs: number
      cooldownMs: number
      maxPerMatch: number
      blockedLastMs: number
    }
    secretPassage: { cooldownMs: number }
  }
  repair: { fusesHoldMs: number; valveHoldMs: number }
  presenceBoard: { viewMs: number; cooldownMs: number }
  abilities: {
    peek: { viewMs: number; cooldownMs: number }
    quickHands: { repairFactor: number }
  }
  specials: {
    watcher: { minPlayers: number }
    caretaker: { minPlayers: number }
    sneaky: { minPlayers: number; minTricksters: number }
  }
  chat: {
    maxLength: number
    minIntervalMs: number
    /** Frases prontas e o tipo de cada lacuna (os textos ficam no i18n). */
    phrases: { id: string; args: ('room' | 'seat')[] }[]
  }
  /** Quantos avisos públicos ficam no estado. */
  maxNotices: number
}

// ---------- Configuração de uma partida (vem do lobby) ----------

export interface Seat {
  id: SeatId
  kind: 'human' | 'bot'
  nickname: string
  /** Símbolo da pessoa (forma, cor e letra); índice definido pelo lobby. */
  badge: number
}

export interface GameConfig {
  seats: Seat[]
  hostSeat: SeatId
  partyMs: number
  revealRole: boolean
  chatMode: ChatMode
  specialsOn: boolean
}

// ---------- Estado ----------

export interface Task {
  station: StationId
  level: Level
  puzzleType: PuzzleType
  basePoints: number
  done: boolean
  hintsUsed: number
  earned: number
  decoy: boolean
  /** Puzzle desta tarefa (só Moradores), criado ao abrir a estação pela primeira vez. */
  puzzle: PuzzleRecord | null
}

/** Ajuda pedida: fica guardada até a espera acabar (a 1ª é grátis e chega na hora). */
export interface PendingHint {
  kind: HintKind
  data: unknown
  readyAt: number
  ready: boolean
  /** Estado do puzzle depois da ajuda (ex.: dígito revelado do Cofre), aplicado quando chega. */
  nextState: unknown
}

/**
 * Puzzle de uma tarefa. A instância pode ter segredo (Cofre, Palavras) e NUNCA sai do servidor;
 * as visões só levam a parte pública.
 */
export interface PuzzleRecord {
  /** Quantas vezes a pessoa trocou de puzzle nesta estação (entra na semente). */
  generation: number
  kind: 'client-verifiable' | 'server-secret'
  inst: unknown
  /** Parte pública da instância (vai para a visão de quem joga). */
  view: unknown
  /** Último estado conhecido pelo servidor (guardado ao sair ou a cada tentativa com segredo). */
  state: unknown
  /** Erros seguidos contados pelo servidor (tipos com segredo). */
  mistakes: number
  hint: PendingHint | null
  /** Troca de puzzle: o novo só pode ser jogado depois da espera. */
  swapReadyAt: number | null
}

/** O que a pessoa está fazendo e que quem está na sala enxerga. */
export type Activity =
  | { kind: 'puzzle'; station: StationId }
  | { kind: 'decoy'; station: StationId; until: number }
  | { kind: 'repair'; station: StationId; since: number }
  | { kind: 'presenceBoard'; until: number }

export interface Cooldowns {
  scare: number
  peek: number
  presenceBoard: number
  secretPassage: number
  prank: Record<PrankType, number>
}

export interface Player {
  seat: SeatId
  side: Side
  special: SpecialRole | null
  alive: boolean
  /** `alive: false` com `knownEliminated: false` = sombra ainda não achada. */
  knownEliminated: boolean
  room: RoomId
  movingTo: { room: RoomId; arriveAt: number; viaPassage: boolean } | null
  tasks: Task[]
  /** Instantes (ms) em que cada habilidade volta a ficar pronta. */
  cooldowns: Cooldowns
  bellUses: number
  activity: Activity | null
  /** Espiar do Vigia em andamento. */
  peek: { room: RoomId; until: number } | null
  lastChatAt: number | null
  muted: boolean
}

export interface Finding {
  room: RoomId
  victim: SeatId
}

export type Effect =
  | { kind: 'blackout'; expiresAt: number }
  | { kind: 'doorLock'; door: Door; expiresAt: number }
  | {
      kind: 'breakdown'
      deadline: number
      held: Record<StationId, { seat: SeatId; since: number }>
    }

export type ChatMessage =
  | { id: number; from: SeatId; at: number; kind: 'text'; text: string }
  | { id: number; from: SeatId; at: number; kind: 'phrase'; phraseId: string; args: string[] }

export type MeetingPhase = 'opening' | 'chat' | 'vote' | 'result'

export interface Meeting {
  caller: SeatId
  reason: 'bell' | 'finding'
  findingVictim: SeatId | null
  findingRoom: RoomId | null
  startedAt: number
  phase: MeetingPhase
  phaseEndsAt: number
  /** Efêmero: só em memória, descartado no fim da reunião. */
  chat: ChatMessage[]
  nextChatId: number
  votes: Record<SeatId, SeatId | 'skip'>
  outcome: { eliminated: SeatId | null; revealed: Side | null } | null
}

export type Notice =
  | {
      id: number
      at: number
      kind: 'meeting-called'
      reason: 'bell' | 'finding'
      caller: SeatId
      room: RoomId | null
      victim: SeatId | null
    }
  | { id: number; at: number; kind: 'prank-started'; prank: PrankType }
  | { id: number; at: number; kind: 'prank-ended'; prank: PrankType; repaired: boolean }
  | { id: number; at: number; kind: 'voted-out'; seat: SeatId | null; revealed: Side | null }

export type WinReason = 'tasks' | 'allTricksters' | 'parity' | 'breakdown' | 'clock'

export interface GameResult {
  winner: Side
  reason: WinReason
  at: number
}

export interface GameState {
  config: GameConfig
  rules: RulesData
  map: MansionMap
  phase: 'playing' | 'meeting' | 'finished'
  /** Instante do último passo aplicado (transição ou prazo). As visões usam este relógio. */
  now: number
  /** Ordem estável dos assentos (a da configuração). */
  seatOrder: SeatId[]
  players: Record<SeatId, Player>
  stationPuzzleType: Record<StationId, PuzzleType>
  /** Semente da partida (instâncias de puzzle por estação e assento). Nunca sai do servidor. */
  seed: number
  effects: Effect[]
  findings: Finding[]
  meeting: Meeting | null
  partyEndsAt: number
  protectedUntil: number
  breakdownsUsed: number
  notices: Notice[]
  nextNoticeId: number
  houseProgress: { earned: number; total: number }
  tricksterCount: number
  /** Estado do PRNG com semente (sfc32). Nunca sai do servidor. */
  rng: RngState
  result: GameResult | null
}

export type RngState = readonly [number, number, number, number]
