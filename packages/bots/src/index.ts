// Bots: funções puras só sobre a SeatView do próprio assento (spec, seção 10).
// Régua de equilíbrio MECÂNICO (Etapa 4): andam, resolvem os puzzles com o solucionador público
// (no ritmo de `solveMs`), consertam, assustam, usam travessuras e votam. A memória guarda só o que
// a própria tela mostrou (quem viu, onde e quando). Com `talk`, usam as frases prontas da reunião
// ("Acho que é...") para contar o que viram, e o Traquinas para mentir; não simulam conversa livre.
import {
  doorNeighbors,
  type Action,
  type ChatMessage,
  type Door,
  type Level,
  type MansionMap,
  type PrankType,
  type RoomId,
  type SeatId,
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
  /** Usa as frases prontas na reunião para contar o que viu (e, se Traquinas, para acusar). */
  talk: boolean
  /** Suspeita somada quando outra pessoa diz "Acho que é X". */
  trustWeight: number
  /** Suspeita mínima para votar em alguém; abaixo disso, Pular. */
  voteThreshold: number
  /** Chance de um Traquinas acusar um Morador na reunião (com `talk`). */
  lieChance: number
  /** Avistamentos na sala do achado mais novos que isto viram suspeita. */
  sightingMs: number
  /** Suspeita por ter estado na sala do achado pouco antes. */
  sightingWeight: number
  /** Chance, a cada decisão, de o Vigia espiar uma sala (quando pronto). */
  peekChance: number
}

export const DEFAULT_SKILL: BotSkill = {
  // Metas de duração por nível das regras, seção 6.1 (inicial).
  solveMs: { easy: 20_000, medium: 40_000, hard: 60_000 },
  guessMs: { easy: 5_000, medium: 8_000, hard: 10_000 },
  scareChance: 0.15,
  prankChance: 0.03,
  fixBlackoutChance: 0.4,
  talk: true,
  trustWeight: 40,
  voteThreshold: 30,
  lieChance: 0.5,
  sightingMs: 30_000,
  sightingWeight: 15,
  peekChance: 0.2,
}

/** Suspeita de quem o bot VIU dar o susto (certeza). */
export const CERTAIN = 100

/** O que o bot lembra entre uma decisão e outra (guardado por quem roda o bot). */
export interface BotMemory {
  /** Puzzle aberto: estação, troca e quando começou a jogada atual. */
  puzzle: { station: StationId; generation: number; since: number } | null
  /** Tempo já gasto em cada puzzle largado no meio ("estação#troca"): o progresso fica guardado. */
  worked: Readonly<Record<string, number>>
  /** Sala para onde está indo sem tarefa (passeio, fachada ou fuga). */
  goal: RoomId | null
  /** Se decidiu atender o alarme atual (Apagão). */
  answeringBlackout: boolean | null
  /** Quem estava (com nome) na minha sala na decisão anterior: para perceber um susto visto. */
  lastRoom: { room: RoomId; seats: SeatId[] } | null
  /** Onde e quando vi cada pessoa pela última vez (só o que a minha tela mostrou). */
  seen: Readonly<Record<SeatId, { room: RoomId; at: number }>>
  /** Suspeita sobre cada pessoa. No Traquinas, quanto cada um foi acusado. */
  suspicion: Readonly<Record<SeatId, number>>
  /** Reunião em andamento: já pensou no achado, quantas frases disse, até onde leu o chat. */
  meeting: { noted: boolean; spoke: number; readChat: number } | null
}

export const EMPTY_MEMORY: BotMemory = {
  puzzle: null,
  worked: {},
  goal: null,
  answeringBlackout: null,
  lastRoom: null,
  seen: {},
  suspicion: {},
  meeting: null,
}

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

const puzzleKey = (station: StationId, generation: number): string => `${station}#${generation}`

/** Larga o puzzle aberto, guardando o tempo já gasto nele (como o progresso de uma pessoa). */
function leavePuzzle(memory: BotMemory, now: number): BotMemory {
  const p = memory.puzzle
  if (!p) return memory
  const key = puzzleKey(p.station, p.generation)
  return {
    ...memory,
    puzzle: null,
    worked: { ...memory.worked, [key]: Math.max(0, now - p.since) },
  }
}

/** Decide a próxima ação de um bot. `null` = esperar. Pura e determinística. */
export function botMove(input: BotInput): BotOutput {
  const { view } = input
  let memory = observe(input, input.memory)
  if (view.phase === 'finished') return { action: null, memory }
  if (view.phase === 'meeting') return meetingMove(input, memory)
  if (memory.meeting) memory = afterMeeting(memory)
  if (view.me.movingTo || view.me.activity?.kind === 'presenceBoard')
    return { action: null, memory }

  // O puzzle aberto some da memória se a pessoa largou (andou, reunião, susto).
  if (memory.puzzle && view.me.activity?.kind !== 'puzzle') memory = leavePuzzle(memory, input.now)
  if (!view.alarms.some((a) => a.prank === 'blackout') && memory.answeringBlackout !== null)
    memory = { ...memory, answeringBlackout: null }

  return view.me.side === 'trickster' ? tricksterMove(input, memory) : residentMove(input, memory)
}

const named = (people: SeatView['room']['people'], me: SeatId): SeatId[] =>
  people.flatMap((p) => (p.kind === 'person' && p.seat !== me ? [p.seat] : []))

/** Atualiza a memória com o que a tela mostra agora: quem está aqui (e na sala espiada). */
function observe(input: BotInput, memory: BotMemory): BotMemory {
  const { view, now } = input
  const me = view.me
  if (view.phase !== 'playing' || me.movingTo) return { ...memory, lastRoom: null }
  const here = named(view.room.people, me.seat)
  const seen = { ...memory.seen }
  for (const seat of here) seen[seat] = { room: me.room, at: now }
  if (view.peek) {
    for (const seat of named(view.peek.people, me.seat))
      seen[seat] = { room: view.peek.room, at: now }
  }

  let suspicion = memory.suspicion
  // Susto visto: a vítima estava aqui na decisão anterior e agora há uma sombra dela na sala.
  const finding = view.room.finding
  const last = memory.lastRoom
  if (
    me.side === 'resident' &&
    me.alive &&
    finding &&
    last?.room === me.room &&
    last.seats.includes(finding.victim)
  ) {
    const suspects = [...new Set([...last.seats, ...here])].filter((s) => s !== finding.victim)
    if (suspects.length > 0) {
      const next = { ...suspicion }
      for (const s of suspects) next[s] = (next[s] ?? 0) + CERTAIN / suspects.length
      suspicion = next
    }
  }
  return { ...memory, seen, suspicion, lastRoom: { room: me.room, seats: here } }
}

/** Depois da reunião: a suspeita esfria pela metade (a certeza de ter visto continua). */
function afterMeeting(memory: BotMemory): BotMemory {
  const suspicion: Record<SeatId, number> = {}
  for (const [seat, value] of Object.entries(memory.suspicion)) {
    const cooled = value >= CERTAIN ? value : value / 2
    if (cooled >= 1) suspicion[seat] = cooled
  }
  return { ...memory, meeting: null, suspicion, goal: null, lastRoom: null }
}

/** Quem ainda aparece "na partida", fora eu (e meus parceiros, se Traquinas). */
function candidates(view: SeatView): SeatId[] {
  return view.roster
    .filter(
      (r) => r.status === 'inGame' && r.seat !== view.me.seat && !view.me.partners.includes(r.seat),
    )
    .map((r) => r.seat)
}

/** Pessoa com a maior suspeita (empate: a primeira na ordem dos assentos). */
function topSuspect(view: SeatView, memory: BotMemory): { seat: SeatId; score: number } | null {
  let best: { seat: SeatId; score: number } | null = null
  for (const seat of candidates(view)) {
    const score = memory.suspicion[seat] ?? 0
    if (score > 0 && (!best || score > best.score)) best = { seat, score }
  }
  return best
}

function meetingMove(input: BotInput, memoryIn: BotMemory): BotOutput {
  const { view, skill } = input
  const meeting = view.meeting
  let memory: BotMemory = { ...leavePuzzle(memoryIn, input.now), lastRoom: null }
  if (!meeting) return { action: null, memory }
  const me = view.me
  let state = memory.meeting ?? { noted: false, spoke: 0, readChat: 0 }

  // Achado: quem eu vi na sala do achado pouco antes fica sob suspeita.
  if (!state.noted) {
    state = { ...state, noted: true }
    if (me.side === 'resident' && meeting.room && meeting.victim) {
      const suspicion = { ...memory.suspicion }
      for (const [seat, seen] of Object.entries(memory.seen)) {
        if (seat === meeting.victim || seen.room !== meeting.room) continue
        if (input.now - seen.at <= skill.sightingMs)
          suspicion[seat] = (suspicion[seat] ?? 0) + skill.sightingWeight
      }
      memory = { ...memory, suspicion }
    }
  }

  // Lê o chat: "Acho que é X" e "Vi X na sala do achado".
  const chat: readonly ChatMessage[] = view.chat ?? []
  const fresh = chat.filter((c) => c.id >= state.readChat)
  if (fresh.length > 0) {
    const suspicion = { ...memory.suspicion }
    for (const c of fresh) {
      if (c.kind !== 'phrase' || c.from === me.seat) continue
      const accused = c.args[0]
      if (accused === undefined) continue
      const weight =
        c.phraseId === 'i-think'
          ? skill.trustWeight
          : c.phraseId === 'saw-in' && c.args[1] === meeting.room
            ? skill.sightingWeight
            : 0
      if (weight === 0) continue
      if (accused === me.seat) {
        // Sei de que lado estou: quem me acusa errou (ou mente).
        if (me.side === 'resident' && c.phraseId === 'i-think')
          suspicion[c.from] = (suspicion[c.from] ?? 0) + weight
      } else {
        suspicion[accused] = (suspicion[accused] ?? 0) + weight
      }
    }
    state = { ...state, readChat: Math.max(...fresh.map((c) => c.id)) + 1 }
    memory = { ...memory, suspicion }
  }
  memory = { ...memory, meeting: state }
  if (!me.alive) return { action: null, memory }

  // Conversa: até duas frases prontas por pessoa ("Vi X na sala do achado", "Acho que é X").
  if (meeting.phase === 'chat' && skill.talk && state.spoke < 2 && view.chat !== null) {
    const say = speech(input, memory, meeting.room)[state.spoke]
    memory = { ...memory, meeting: { ...state, spoke: say ? state.spoke + 1 : 2 } }
    return { action: say ?? null, memory }
  }

  if (meeting.phase !== 'vote' || me.myVote !== null) return { action: null, memory }
  // Voto: na maior suspeita, se passar do limite; senão, Pular. O Traquinas acompanha a
  // acusação mais forte contra um Morador (nunca contra parceiro).
  const top = topSuspect(view, memory)
  const target = top && top.score >= skill.voteThreshold ? top.seat : 'skip'
  return { action: { type: 'vote', target }, memory }
}

/** O que o bot diz na reunião, em ordem. O Traquinas inventa (às vezes). */
function speech(input: BotInput, memory: BotMemory, room: RoomId | null): Action[] {
  const { view, skill, now } = input
  const me = view.me
  const out: Action[] = []
  if (me.side === 'resident') {
    if (room) {
      // O avistamento mais recente de alguém na sala do achado.
      let best: { seat: SeatId; at: number } | null = null
      for (const seat of candidates(view)) {
        const seen = memory.seen[seat]
        if (seat === view.meeting?.victim || !seen || seen.room !== room) continue
        if (now - seen.at <= skill.sightingMs && (!best || seen.at > best.at))
          best = { seat, at: seen.at }
      }
      if (best) out.push({ type: 'quick-phrase', phraseId: 'saw-in', args: [best.seat, room] })
    }
    const top = topSuspect(view, memory)
    if (top && top.score >= skill.voteThreshold)
      out.push({ type: 'quick-phrase', phraseId: 'i-think', args: [top.seat] })
    return out
  }
  if (roll(input, 0) >= skill.lieChance) return out
  const target = pick(candidates(view), roll(input, 1))
  if (!target) return out
  if (room) out.push({ type: 'quick-phrase', phraseId: 'saw-in', args: [target, room] })
  out.push({ type: 'quick-phrase', phraseId: 'i-think', args: [target] })
  return out
}

function residentMove(input: BotInput, memory: BotMemory): BotOutput {
  const { view, map, skill, now } = input
  const me = view.me

  if (me.alive && view.room.finding)
    return { action: { type: 'report-finding', victim: view.room.finding.victim }, memory }

  // Pane: segura uma válvula até o alarme acabar.
  if (me.alive && view.alarms.some((a) => a.prank === 'breakdown')) {
    if (me.activity?.kind === 'repair') return { action: null, memory }
    const valves = stationsOfKind(map, 'valve')
    const here = valves.find((v) => v.room === me.room)
    // Numa sala de válvula: segura se ninguém está trabalhando ali; senão, vai para a outra.
    // Fora delas, metade vai para cada válvula, pela ordem dos assentos (sem combinar nada).
    // O destino fica na memória até chegar, para não mudar de ideia no caminho.
    const busy = view.room.people.some(
      (p) => p.kind === 'person' && p.seat !== me.seat && p.working,
    )
    if (here && !busy) return { action: { type: 'repair', station: here.id, hold: true }, memory }
    const index = Math.max(
      0,
      view.roster.findIndex((r) => r.seat === me.seat),
    )
    const committed = valves.some((v) => v.room === memory.goal) ? memory.goal : null
    const target =
      committed !== null && committed !== me.room
        ? committed
        : here
          ? valves.find((v) => v !== here)?.room
          : valves[index % valves.length]?.room
    if (target) return { action: walk(input, target), memory: { ...memory, goal: target } }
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

  // Vigia: espia uma sala de vez em quando (o que vê entra na memória).
  if (
    me.alive &&
    me.special === 'watcher' &&
    view.cooldowns.peek !== null &&
    now >= view.cooldowns.peek &&
    roll(input, 0) < skill.peekChance
  ) {
    const rooms = map.rooms.map((r) => r.id).filter((r) => r !== me.room)
    const room = pick(rooms, roll(input, 1))
    if (room) return { action: { type: 'use-ability', ability: 'peek', room }, memory }
  }

  // Sino: quem VIU um susto e o culpado continua na partida vai ao Hall chamar reunião.
  const top = topSuspect(view, memory)
  const bellRoom = map.rooms.find((r) => r.stations.some((st) => st.kind === 'bell'))?.id
  const canRing =
    me.alive &&
    me.bellUsesLeft > 0 &&
    top !== null &&
    top.score >= CERTAIN &&
    bellRoom !== undefined &&
    !view.alarms.some((a) => a.prank === 'breakdown')
  if (canRing) {
    if (me.room === bellRoom) return { action: { type: 'ring-bell' }, memory }
    return { action: walk(input, bellRoom), memory }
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
  const banked = memory.worked[puzzleKey(p.station, p.generation)] ?? 0
  const since = same && memory.puzzle ? memory.puzzle.since : now - banked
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
    // Susto: só a sós com um único Morador aparente (sem testemunhas).
    const others = view.room.people.filter(
      (p) => !(p.kind === 'person' && (p.seat === me.seat || me.partners.includes(p.seat))),
    )
    const only = others.length === 1 ? others[0] : undefined
    const scareReady = view.cooldowns.scare !== null && now >= view.cooldowns.scare
    if (only?.kind === 'person' && scareReady && roll(input, 0) < skill.scareChance) {
      // Depois do susto, foge para a sala mais longe (pela passagem secreta, se houver).
      const far = farthestRoom(map, me.room)
      return {
        action: { type: 'scare', target: only.seat },
        memory: { ...memory, goal: far },
      }
    }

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

    // Fugindo: usa a passagem secreta se ela levar para mais perto do destino.
    const passage = view.room.secretPassage
    const passageReady =
      view.cooldowns.secretPassage !== null && now >= view.cooldowns.secretPassage
    if (
      memory.goal !== null &&
      memory.goal !== me.room &&
      passage &&
      passageReady &&
      !me.activity &&
      distance(map, passage, memory.goal) < distance(map, me.room, memory.goal)
    ) {
      return { action: { type: 'secret-passage', to: passage }, memory }
    }
  }
  if (me.activity) return { action: null, memory }

  // Fachada: faz de conta numa estação de "tarefa" quando passa por ela.
  const decoyHere = view.tasks.find((t) => t.decoy && t.room === me.room)
  if (me.alive && decoyHere && roll(input, 2) < 0.5)
    return { action: { type: 'fake-task', station: decoyHere.station }, memory }
  return wander(input, memory)
}

/** Sala mais longe (em portas); empate: a primeira na ordem do mapa. */
function farthestRoom(map: MansionMap, from: RoomId): RoomId {
  let best = from
  let bestD = -1
  for (const room of map.rooms) {
    const d = distance(map, from, room.id)
    if (Number.isFinite(d) && d > bestD) {
      best = room.id
      bestD = d
    }
  }
  return best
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
