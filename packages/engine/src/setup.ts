// Preparação da partida (regras, seção 4; spec, seção 5). Tudo com o PRNG com semente.
import type { GameEvent } from './api.ts'
import { allStations, roomDef } from './map.ts'
import { nextInt, seedRng, shuffle } from './rng.ts'
import type {
  GameConfig,
  GameState,
  Level,
  MansionMap,
  Player,
  PuzzleType,
  RngState,
  RulesData,
  SeatId,
  Side,
  SpecialRole,
  StationDef,
  StationId,
  Task,
} from './types.ts'

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard']

/** Erro de configuração vindo do lobby (dados inválidos). Nunca cita papéis nem semente. */
export class SetupError extends Error {
  override name = 'SetupError'
}

export interface GameData {
  rules: RulesData
  map: MansionMap
}

export function tricksterCountFor(rules: RulesData, players: number): number {
  const count = rules.tricksterCountByPlayers[String(players)]
  if (count === undefined) throw new SetupError(`Sem número de Traquinas para ${players} assentos.`)
  return count
}

/** Sorteia quem é Traquinas. Devolve o lado de cada assento. */
export function assignRoles(
  seats: readonly SeatId[],
  tricksterCount: number,
  rng: RngState,
): [Record<SeatId, Side>, RngState] {
  const [order, next] = shuffle(rng, seats)
  const sides: Record<SeatId, Side> = {}
  order.forEach((seat, i) => {
    sides[seat] = i < tricksterCount ? 'trickster' : 'resident'
  })
  return [sides, next]
}

/** Sorteia os papéis especiais (regras, seção 11), cada um no máximo 1 vez. */
export function assignSpecials(
  seats: readonly SeatId[],
  sides: Record<SeatId, Side>,
  rules: RulesData,
  rng: RngState,
): [Record<SeatId, SpecialRole | null>, RngState] {
  const specials: Record<SeatId, SpecialRole | null> = {}
  for (const seat of seats) specials[seat] = null
  const n = seats.length
  const [residents, r1] = shuffle(
    rng,
    seats.filter((s) => sides[s] === 'resident'),
  )
  const [tricksters, r2] = shuffle(
    r1,
    seats.filter((s) => sides[s] === 'trickster'),
  )
  const residentRoles: SpecialRole[] = []
  if (n >= rules.specials.watcher.minPlayers) residentRoles.push('watcher')
  if (n >= rules.specials.caretaker.minPlayers) residentRoles.push('caretaker')
  residentRoles.forEach((role, i) => {
    const seat = residents[i]
    if (seat !== undefined) specials[seat] = role
  })
  const sneaky = rules.specials.sneaky
  const first = tricksters[0]
  if (n >= sneaky.minPlayers && tricksters.length >= sneaky.minTricksters && first !== undefined) {
    specials[first] = 'sneaky'
  }
  return [specials, r2]
}

/** Sorteia o tipo de puzzle de cada estação, sem repetir o tipo dentro de uma sala. */
export function drawStationPuzzleTypes(
  map: MansionMap,
  rules: RulesData,
  rng: RngState,
): [Record<StationId, PuzzleType>, RngState] {
  const types: Record<StationId, PuzzleType> = {}
  let state = rng
  for (const room of map.rooms) {
    const stations = room.stations.filter((s) => s.kind === 'puzzle')
    if (stations.length > rules.puzzleTypes.length) {
      throw new SetupError(`A sala ${room.id} tem mais estações do que tipos de puzzle.`)
    }
    const [order, next] = shuffle(state, rules.puzzleTypes)
    state = next
    stations.forEach((station, i) => {
      types[station.id] = order[i] as PuzzleType
    })
  }
  return [types, state]
}

/** Estações de puzzle por nível (o nível é da sala). */
function puzzleStationsByLevel(map: MansionMap): Record<Level, StationDef[]> {
  const out: Record<Level, StationDef[]> = { easy: [], medium: [], hard: [] }
  for (const station of allStations(map)) {
    if (station.kind === 'puzzle') out[roomDef(map, station.room).level].push(station)
  }
  return out
}

/**
 * Escolhe as estações de uma pessoa: `perResident[nível]` de cada nível, todas diferentes,
 * sem passar de `maxSameTypePerSeat` do mesmo tipo. Busca em profundidade sobre listas
 * embaralhadas: acha uma escolha sempre que ela existir.
 */
function pickStations(
  byLevel: Record<Level, StationDef[]>,
  types: Record<StationId, PuzzleType>,
  rules: RulesData,
  rng: RngState,
): [StationDef[] | null, RngState] {
  let state = rng
  const shuffled: Record<Level, StationDef[]> = { easy: [], medium: [], hard: [] }
  for (const level of LEVELS) {
    const [order, next] = shuffle(state, byLevel[level])
    shuffled[level] = order
    state = next
  }
  const slots: Level[] = LEVELS.flatMap((level) =>
    Array.from({ length: rules.tasks.perResident[level] }, () => level),
  )
  const chosen: StationDef[] = []
  const typeCount = new Map<PuzzleType, number>()

  const search = (slot: number, startAt: number): boolean => {
    if (slot === slots.length) return true
    const level = slots[slot] as Level
    const candidates = shuffled[level]
    // Dentro do mesmo nível, escolhe em ordem crescente para não repetir combinações.
    const from = slot > 0 && slots[slot - 1] === level ? startAt : 0
    for (let i = from; i < candidates.length; i++) {
      const station = candidates[i] as StationDef
      const type = types[station.id] as PuzzleType
      const count = typeCount.get(type) ?? 0
      if (count >= rules.tasks.maxSameTypePerSeat) continue
      chosen.push(station)
      typeCount.set(type, count + 1)
      if (search(slot + 1, i + 1)) return true
      chosen.pop()
      typeCount.set(type, count)
    }
    return false
  }

  return [search(0, 0) ? chosen : null, state]
}

/** Sorteia tarefas (Moradores) e tarefas de fachada (Traquinas) para todos. */
export function assignTasks(
  map: MansionMap,
  rules: RulesData,
  seats: readonly SeatId[],
  sides: Record<SeatId, Side>,
  types: Record<StationId, PuzzleType>,
  rng: RngState,
): [Record<SeatId, Task[]> | null, RngState] {
  const byLevel = puzzleStationsByLevel(map)
  for (const level of LEVELS) {
    if (byLevel[level].length < rules.tasks.perResident[level]) {
      throw new SetupError(`Estações de nível ${level} insuficientes.`)
    }
  }
  const out: Record<SeatId, Task[]> = {}
  let state = rng
  for (const seat of seats) {
    const [stations, next] = pickStations(byLevel, types, rules, state)
    state = next
    if (!stations) return [null, state]
    const decoy = sides[seat] === 'trickster'
    out[seat] = stations.map((station) => {
      const level = roomDef(map, station.room).level
      return {
        station: station.id,
        level,
        puzzleType: types[station.id] as PuzzleType,
        basePoints: rules.points[level],
        done: false,
        hintsUsed: 0,
        earned: 0,
        decoy,
        puzzle: null,
      }
    })
  }
  return [out, state]
}

/** Total de pontos da casa: soma das tarefas reais de todos os Moradores. */
export function totalPoints(players: Record<SeatId, Player>): number {
  let total = 0
  for (const player of Object.values(players)) {
    for (const task of player.tasks) if (!task.decoy) total += task.basePoints
  }
  return total
}

function validateConfig(config: GameConfig, data: GameData): void {
  const { rules, map } = data
  const n = config.seats.length
  if (n < rules.players.min || n > rules.players.max) {
    throw new SetupError(`Número de assentos fora do intervalo: ${n}.`)
  }
  const ids = new Set(config.seats.map((s) => s.id))
  if (ids.size !== n) throw new SetupError('Assentos repetidos.')
  if (!ids.has(config.hostSeat)) throw new SetupError('Anfitrião sem assento.')
  if (!rules.partyDurationsMs.options.includes(config.partyMs)) {
    throw new SetupError('Duração da festa fora das opções.')
  }
  roomDef(map, map.startRoom)
}

/** Cria a partida: sorteios, todos no Hall, início protegido e relógio da festa. */
export function newGame(
  config: GameConfig,
  data: GameData,
  seed: number,
  now: number,
): { state: GameState; events: GameEvent[] } {
  validateConfig(config, data)
  const { rules, map } = data
  const seats = config.seats.map((s) => s.id)
  const tricksterCount = tricksterCountFor(rules, seats.length)
  let rng = seedRng(seed)
  const [sides, afterRoles] = assignRoles(seats, tricksterCount, rng)
  rng = afterRoles
  let specials: Record<SeatId, SpecialRole | null> = {}
  if (config.specialsOn) [specials, rng] = assignSpecials(seats, sides, rules, rng)

  let types: Record<StationId, PuzzleType> = {}
  let tasks: Record<SeatId, Task[]> | null = null
  for (let attempt = 0; attempt < 100 && !tasks; attempt++) {
    ;[types, rng] = drawStationPuzzleTypes(map, rules, rng)
    ;[tasks, rng] = assignTasks(map, rules, seats, sides, types, rng)
  }
  if (!tasks) throw new SetupError('Não foi possível sortear as tarefas com estes dados.')

  const protectedUntil = now + rules.startProtectionMs
  const players: Record<SeatId, Player> = {}
  for (const seat of seats) {
    players[seat] = {
      seat,
      side: sides[seat] as Side,
      special: specials[seat] ?? null,
      alive: true,
      knownEliminated: false,
      room: map.startRoom,
      movingTo: null,
      tasks: tasks[seat] as Task[],
      cooldowns: {
        scare: protectedUntil,
        peek: now,
        presenceBoard: now,
        secretPassage: now,
        prank: { blackout: now, doorLock: now, breakdown: now },
      },
      bellUses: 0,
      activity: null,
      peek: null,
      lastChatAt: null,
      muted: false,
    }
  }

  // Avança o PRNG uma vez para não reaproveitar o estado usado nos sorteios.
  ;[, rng] = nextInt(rng, 2)
  const total = totalPoints(players)
  const state: GameState = {
    config,
    rules,
    map,
    phase: 'playing',
    now,
    seatOrder: seats,
    players,
    stationPuzzleType: types,
    seed: seed >>> 0,
    effects: [],
    findings: [],
    meeting: null,
    partyEndsAt: now + config.partyMs,
    protectedUntil,
    breakdownsUsed: 0,
    notices: [],
    nextNoticeId: 1,
    houseProgress: { earned: 0, total },
    tricksterCount,
    rng,
    result: null,
  }
  return {
    state,
    events: [
      { at: now, to: { kind: 'all' }, payload: { type: 'house-progress', earned: 0, total } },
    ],
  }
}
