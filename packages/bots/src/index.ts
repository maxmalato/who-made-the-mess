// Bots: funções puras só sobre a SeatView do próprio assento (spec, seção 10).
// Esta é a versão SIMPLES do protótipo de sensação (Etapa 2): serve só para completar a sala.
// Os puzzles são resolvidos de verdade, com o solucionador público (Etapa 3), no ritmo de
// `solveMs`. A régua de equilíbrio (com `skill`, caminhos e votos melhores) é a Etapa 4.
import {
  doorNeighbors,
  type Action,
  type Door,
  type Level,
  type MansionMap,
  type PrankType,
  type RoomId,
  type SeatView,
  type StationId,
} from '@who-made-the-mess/engine'
import { localPuzzle } from '@who-made-the-mess/puzzles'

export interface BotSkill {
  /** Tempo para resolver um puzzle jogado no celular, por nível. */
  solveMs: Record<Level, number>
  /** Tempo entre tentativas no Cofre e nas Palavras, por nível. */
  guessMs: Record<Level, number>
  /** Chance de assustar, a cada decisão, quando está a sós com um Morador. */
  scareChance: number
  /** Chance de começar uma travessura a cada decisão. */
  prankChance: number
  /** Chance de um Morador ir aos fusíveis durante o Apagão. */
  fixBlackoutChance: number
}

export const DEFAULT_SKILL: BotSkill = {
  // Metas de duração por nível das regras, seção 6.1 (inicial).
  solveMs: { easy: 20_000, medium: 40_000, hard: 60_000 },
  guessMs: { easy: 5_000, medium: 8_000, hard: 10_000 },
  scareChance: 0.15,
  prankChance: 0.03,
  fixBlackoutChance: 0.4,
}

/** O que o bot lembra entre uma decisão e outra (guardado por quem roda o bot). */
export interface BotMemory {
  /** Puzzle aberto: estação, troca e quando começou a jogada atual. */
  puzzle: { station: StationId; generation: number; since: number } | null
  /** Sala para onde está indo sem tarefa (passeio ou fachada). */
  goal: RoomId | null
  /** Se decidiu atender o alarme atual (Apagão). */
  answeringBlackout: boolean | null
}

export const EMPTY_MEMORY: BotMemory = { puzzle: null, goal: null, answeringBlackout: null }

export interface BotInput {
  view: SeatView
  /** Mapa (dado público e fixo da partida). */
  map: MansionMap
  skill: BotSkill
  memory: BotMemory
  /** Instante atual (relógio de quem roda o bot). */
  now: number
  /** Números em [0, 1) vindos de um PRNG com semente. Pelo menos 3. */
  rolls: readonly number[]
}

export interface BotOutput {
  action: Action | null
  memory: BotMemory
}

const roll = (input: BotInput, i: number): number => input.rolls[i] ?? 0

function pick<T>(items: readonly T[], r: number): T | undefined {
  return items[Math.min(items.length - 1, Math.floor(r * items.length))]
}

/** Próxima sala no caminho mais curto (busca em largura). Evita portas trancadas que o bot vê. */
export function nextStep(
  map: MansionMap,
  from: RoomId,
  to: RoomId,
  lockedFromHere: readonly RoomId[] = [],
): RoomId | null {
  if (from === to) return null
  const prev = new Map<RoomId, RoomId>()
  const queue: RoomId[] = [from]
  const seen = new Set<RoomId>([from])
  while (queue.length > 0) {
    const room = queue.shift() as RoomId
    for (const next of doorNeighbors(map, room)) {
      if (seen.has(next)) continue
      if (room === from && lockedFromHere.includes(next)) continue
      seen.add(next)
      prev.set(next, room)
      if (next === to) {
        let step: RoomId = next
        while (prev.get(step) !== from) step = prev.get(step) as RoomId
        return step
      }
      queue.push(next)
    }
  }
  return null
}

/** Distância em portas (sem considerar trancas). */
function distance(map: MansionMap, from: RoomId, to: RoomId): number {
  const dist = new Map<RoomId, number>([[from, 0]])
  const queue: RoomId[] = [from]
  while (queue.length > 0) {
    const room = queue.shift() as RoomId
    if (room === to) return dist.get(room) as number
    for (const next of doorNeighbors(map, room)) {
      if (dist.has(next)) continue
      dist.set(next, (dist.get(room) as number) + 1)
      queue.push(next)
    }
  }
  return Number.POSITIVE_INFINITY
}

function walk(input: BotInput, to: RoomId): Action | null {
  const { view, map } = input
  const locked = view.room.doors.filter((d) => d.locked).map((d) => d.to)
  const step = nextStep(map, view.me.room, to, locked)
  return step ? { type: 'move', to: step } : null
}

function stationsOfKind(
  map: MansionMap,
  kind: 'valve' | 'fuses',
): { id: StationId; room: RoomId }[] {
  return map.rooms.flatMap((r) =>
    r.stations.filter((s) => s.kind === kind).map((s) => ({ id: s.id, room: r.id })),
  )
}

/** Decide a próxima ação de um bot. `null` = esperar. Pura e determinística. */
export function botMove(input: BotInput): BotOutput {
  const { view } = input
  let memory = input.memory
  if (view.phase === 'finished') return { action: null, memory }
  if (view.phase === 'meeting') return { action: meetingMove(input), memory: EMPTY_MEMORY }
  if (view.me.movingTo || view.me.activity?.kind === 'presenceBoard')
    return { action: null, memory }

  // O puzzle aberto some da memória se a pessoa largou (andou, reunião, susto).
  if (memory.puzzle && view.me.activity?.kind !== 'puzzle') memory = { ...memory, puzzle: null }
  if (!view.alarms.some((a) => a.prank === 'blackout') && memory.answeringBlackout !== null)
    memory = { ...memory, answeringBlackout: null }

  return view.me.side === 'trickster' ? tricksterMove(input, memory) : residentMove(input, memory)
}

function meetingMove(input: BotInput): Action | null {
  const { view } = input
  const meeting = view.meeting
  if (!meeting || meeting.phase !== 'vote' || !view.me.alive || view.me.myVote !== null) return null
  // Bot simples: Morador pula; Traquinas vota num Morador aparente de vez em quando.
  if (view.me.side === 'trickster' && roll(input, 0) < 0.3) {
    const others = view.roster.filter(
      (r) => r.status === 'inGame' && r.seat !== view.me.seat && !view.me.partners.includes(r.seat),
    )
    const target = pick(others, roll(input, 1))
    if (target) return { type: 'vote', target: target.seat }
  }
  return { type: 'vote', target: 'skip' }
}

function residentMove(input: BotInput, memory: BotMemory): BotOutput {
  const { view, map, skill } = input
  const me = view.me

  if (me.alive && view.room.finding)
    return { action: { type: 'report-finding', victim: view.room.finding.victim }, memory }

  // Pane: segura uma válvula até o alarme acabar.
  if (me.alive && view.alarms.some((a) => a.prank === 'breakdown')) {
    if (me.activity?.kind === 'repair') return { action: null, memory }
    const valves = stationsOfKind(map, 'valve')
    const here = valves.find((v) => v.room === me.room)
    if (here) return { action: { type: 'repair', station: here.id, hold: true }, memory }
    const target = pick(valves, roll(input, 1))
    if (target) return { action: walk(input, target.room), memory }
  }

  // Apagão: alguns vão aos fusíveis.
  if (me.alive && view.alarms.some((a) => a.prank === 'blackout')) {
    const answering = memory.answeringBlackout ?? roll(input, 2) < skill.fixBlackoutChance
    memory = { ...memory, answeringBlackout: answering }
    if (answering) {
      if (me.activity?.kind === 'repair') return { action: null, memory }
      const fuses = stationsOfKind(map, 'fuses')[0]
      if (fuses) {
        if (fuses.room === me.room)
          return { action: { type: 'repair', station: fuses.id, hold: true }, memory }
        return { action: walk(input, fuses.room), memory }
      }
    }
  }

  // Puzzle aberto: joga com o solucionador público, no ritmo do nível.
  if (me.activity?.kind === 'puzzle') return puzzleMove(input, memory)

  // Próxima tarefa: a mais perto.
  const open = view.tasks.filter((t) => !t.done && !t.decoy)
  if (open.length > 0) {
    const sorted = [...open].sort(
      (a, b) => distance(map, me.room, a.room) - distance(map, me.room, b.room),
    )
    const task = sorted[0] as (typeof sorted)[number]
    if (task.room === me.room)
      return { action: { type: 'open-station', station: task.station }, memory }
    return { action: walk(input, task.room), memory }
  }
  return wander(input, memory)
}

/**
 * Joga o puzzle aberto só com a parte pública (como um celular). Jogado no celular: depois de
 * `solveMs`, manda o estado final. Com segredo: uma tentativa a cada `guessMs`.
 */
function puzzleMove(input: BotInput, memory: BotMemory): BotOutput {
  const { view, skill, now } = input
  const p = view.puzzle
  if (!p || p.view === null || (p.pausedUntil !== null && now < p.pausedUntil)) {
    return { action: null, memory }
  }
  const same = memory.puzzle?.station === p.station && memory.puzzle.generation === p.generation
  const since = same && memory.puzzle ? memory.puzzle.since : now
  memory = { ...memory, puzzle: { station: p.station, generation: p.generation, since } }
  const local = localPuzzle(p.type)
  const wait = p.kind === 'server-secret' ? skill.guessMs[p.level] : skill.solveMs[p.level]
  if (now - since < wait) return { action: null, memory }
  const moves = local.solve(p.view, p.state)
  // O solucionador desistiu (limite de busca): troca de puzzle.
  if (moves === null || moves.length === 0) {
    return { action: { type: 'swap-puzzle', station: p.station }, memory }
  }
  const next = { ...memory, puzzle: { station: p.station, generation: p.generation, since: now } }
  if (p.kind === 'server-secret') {
    return { action: { type: 'puzzle-move', station: p.station, move: moves[0] }, memory: next }
  }
  let state = p.state
  for (const move of moves) {
    const after = local.move(p.view, state, move)
    if (after === null) break
    state = after
  }
  return { action: { type: 'puzzle-submit', station: p.station, finalState: state }, memory: next }
}

function tricksterMove(input: BotInput, memory: BotMemory): BotOutput {
  const { view, map, skill, now } = input
  const me = view.me
  if (me.alive) {
    // Susto: a sós com um único Morador aparente.
    const others = view.room.people.filter(
      (p) => !(p.kind === 'person' && (p.seat === me.seat || me.partners.includes(p.seat))),
    )
    const only = others.length === 1 ? others[0] : undefined
    const scareReady = view.cooldowns.scare !== null && now >= view.cooldowns.scare
    if (only?.kind === 'person' && scareReady && roll(input, 0) < skill.scareChance)
      return { action: { type: 'scare', target: only.seat }, memory }

    // Travessura de vez em quando.
    if (view.cooldowns.prank && roll(input, 1) < skill.prankChance) {
      const cds = view.cooldowns.prank
      const ready = (Object.keys(cds) as PrankType[]).filter(
        (p) => now >= cds[p] && !view.alarms.some((a) => a.prank === p),
      )
      const prank = pick(ready, roll(input, 2))
      if (prank === 'doorLock') {
        const door = pick(map.doors, roll(input, 0)) as Door
        return { action: { type: 'prank', prank, door }, memory }
      }
      if (prank) return { action: { type: 'prank', prank }, memory }
    }
  }
  if (me.activity) return { action: null, memory }

  // Fachada: faz de conta numa estação de "tarefa" quando passa por ela.
  const decoyHere = view.tasks.find((t) => t.decoy && t.room === me.room)
  if (me.alive && decoyHere && roll(input, 2) < 0.5)
    return { action: { type: 'fake-task', station: decoyHere.station }, memory }
  return wander(input, memory)
}

/** Passeio: escolhe uma sala e vai até ela; chegando, escolhe outra (às vezes espera). */
function wander(input: BotInput, memory: BotMemory): BotOutput {
  const { view, map } = input
  const here = view.me.room
  let goal = memory.goal
  if (goal === null || goal === here) {
    if (goal === here && roll(input, 1) < 0.5) return { action: null, memory }
    const rooms = map.rooms.map((r) => r.id).filter((r) => r !== here)
    goal = pick(rooms, roll(input, 2)) ?? null
  }
  if (goal === null) return { action: null, memory }
  return { action: walk(input, goal), memory: { ...memory, goal } }
}
