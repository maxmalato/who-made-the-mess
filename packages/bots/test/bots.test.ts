import { describe, expect, it } from 'vitest'
import mansionJson from '../../content/src/data/mansion.json' with { type: 'json' }
import rulesJson from '../../content/src/data/rules.json' with { type: 'json' }
import {
  advance,
  newGame,
  nextUint32,
  seedRng,
  transition,
  viewFor,
  type GameData,
  type GameState,
  type MansionMap,
  type RulesData,
  type SeatId,
} from '@who-made-the-mess/engine'
import { createPuzzleRegistry } from '@who-made-the-mess/puzzles'
import wordsJson from '../../content/src/data/words.json' with { type: 'json' }
import {
  CERTAIN,
  DEFAULT_SKILL,
  EMPTY_MEMORY,
  botMove,
  nextStep,
  type BotMemory,
} from '../src/index.ts'

const puzzles = createPuzzleRegistry({ words: wordsJson })

const data: GameData = { rules: rulesJson as RulesData, map: mansionJson as unknown as MansionMap }

function allBotsGame(n: number, seed: number) {
  const seats = Array.from({ length: n }, (_, i) => ({
    id: `s${i + 1}`,
    kind: 'bot' as const,
    nickname: `Bot ${i + 1}`,
    badge: i,
  }))
  const config = {
    seats,
    hostSeat: 's1',
    partyMs: data.rules.partyDurationsMs.default,
    revealRole: true,
    chatMode: 'free' as const,
    specialsOn: true,
  }
  return newGame(config, data, seed, 0).state
}

/** Confere que o segredo de cada Cofre e Palavras aberto não aparece em nenhuma visão. */
function assertSecretsHidden(state: GameState): void {
  const views = [...state.seatOrder, 'table' as const].map((v) => JSON.stringify(viewFor(state, v)))
  for (const seat of state.seatOrder) {
    for (const task of state.players[seat]?.tasks ?? []) {
      const inst = task.puzzle?.inst as { code?: number[]; word?: string } | undefined
      if (!inst || task.done) continue
      const secret = inst.code ? JSON.stringify(inst.code) : inst.word ? `"${inst.word}"` : null
      if (secret === null) continue
      for (const json of views) expect(json).not.toContain(secret)
    }
  }
}

/** Roda uma partida só com bots, decidindo a cada `stepMs`. */
function play(n: number, seed: number, stepMs = 500, check = false) {
  let state: GameState = allBotsGame(n, seed)
  let rng = seedRng(seed + 1000)
  const memory = new Map<SeatId, BotMemory>(state.seatOrder.map((s) => [s, EMPTY_MEMORY]))
  let accepted = 0
  let now = 0
  const limit = state.partyEndsAt + 30 * 60_000
  while (state.phase !== 'finished' && now < limit) {
    now += stepMs
    state = advance(state, now).state
    for (const seat of state.seatOrder) {
      const rolls: number[] = []
      for (let i = 0; i < 3; i++) {
        const [value, next] = nextUint32(rng)
        rng = next
        rolls.push(value / 2 ** 32)
      }
      const view = viewFor(state, seat)
      if (view.kind !== 'seat') throw new Error('visão errada')
      const out = botMove({
        view,
        map: data.map,
        skill: DEFAULT_SKILL,
        memory: memory.get(seat) ?? EMPTY_MEMORY,
        now,
        rolls,
      })
      memory.set(seat, out.memory)
      if (!out.action) continue
      const r = transition(state, seat, out.action, { now, puzzles })
      if (r.ok) {
        state = r.state
        accepted++
        if (check) assertSecretsHidden(state)
      }
    }
  }
  return { state, accepted }
}

describe('bots: caminho, segredos e determinismo', () => {
  it('nextStep segue o caminho mais curto e desvia de porta trancada', () => {
    expect(nextStep(data.map, 'hall', 'hall')).toBeNull()
    expect(nextStep(data.map, 'attic', 'library')).toBe('library')
    expect(nextStep(data.map, 'attic', 'garage')).toBe('library')
    const step = nextStep(data.map, 'hall', 'guestRoom')
    expect(step === 'library' || step === 'diningRoom').toBe(true)
    expect(nextStep(data.map, 'hall', 'guestRoom', ['library'])).toBe('diningRoom')
    expect(nextStep(data.map, 'hall', 'guestRoom', ['library', 'diningRoom'])).toBeNull()
  })

  it.each([5, 8, 12])('uma partida só com bots termina (%i assentos)', (n) => {
    for (const seed of [1, 2, 3]) {
      const { state, accepted } = play(n, seed)
      expect(state.phase).toBe('finished')
      expect(state.result).not.toBeNull()
      expect(accepted).toBeGreaterThan(10)
    }
  })

  it('o segredo do Cofre e das Palavras nunca aparece em visão nenhuma (spec, seção 12)', () => {
    const { state } = play(8, 11, 500, true)
    expect(state.phase).toBe('finished')
  })

  it('é determinístico para a mesma entrada', () => {
    const a = play(8, 7)
    const b = play(8, 7)
    expect(a.state).toEqual(b.state)
  })

  it.each([false, true])(
    'Morador resolve o puzzle de verdade, no ritmo do nível (com segredo: %s)',
    (secret) => {
      // Um Morador com tarefa no Hall (onde todos começam), do tipo pedido.
      let found: { state: GameState; seat: SeatId; station: string } | null = null
      for (let seed = 1; seed < 300 && !found; seed++) {
        const state = allBotsGame(8, seed)
        for (const seat of state.seatOrder) {
          const p = state.players[seat]
          const task = p?.tasks.find(
            (t) =>
              !t.decoy &&
              t.station.startsWith('hall') &&
              puzzles[t.puzzleType].kind === (secret ? 'server-secret' : 'client-verifiable'),
          )
          if (p?.side === 'resident' && task) found = { state, seat, station: task.station }
        }
      }
      if (!found) throw new Error('sem semente adequada')
      const { seat, station } = found
      let state = transition(
        found.state,
        seat,
        { type: 'open-station', station },
        { now: 0, puzzles },
      )
      if (!state.ok) throw new Error('não abriu')
      let s = state.state
      let memory = EMPTY_MEMORY
      let now = 0
      let first: number | null = null
      const done = () => s.players[seat]?.tasks.find((t) => t.station === station)?.done
      while (!done() && now < 600_000) {
        now += 250
        s = advance(s, now).state
        const view = viewFor(s, seat)
        const out = botMove({
          view,
          map: data.map,
          skill: DEFAULT_SKILL,
          memory,
          now,
          rolls: [0.9, 0.9, 0.9],
        })
        memory = out.memory
        if (!out.action) continue
        first ??= now
        expect(out.action.type).toBe(secret ? 'puzzle-move' : 'puzzle-submit')
        state = transition(s, seat, out.action, { now, puzzles })
        expect(state.ok).toBe(true)
        if (state.ok) s = state.state
      }
      expect(done()).toBe(true)
      const level = s.players[seat]?.tasks.find((t) => t.station === station)?.level ?? 'easy'
      const wait = secret ? DEFAULT_SKILL.guessMs[level] : DEFAULT_SKILL.solveMs[level]
      expect(first).toBeGreaterThanOrEqual(wait)
    },
  )
})

/** Roda todos os bots até `until(state)` ou o limite de tempo. */
function runBots(
  start: GameState,
  memory: Map<SeatId, BotMemory>,
  until: (s: GameState) => boolean,
  limitMs = 300_000,
): GameState {
  let state = start
  let rng = seedRng(99)
  const t0 = state.now
  for (let now = t0 + 500; now < t0 + limitMs && !until(state); now += 500) {
    state = advance(state, now).state
    for (const seat of state.seatOrder) {
      const rolls: number[] = []
      for (let i = 0; i < 3; i++) {
        const [value, next] = nextUint32(rng)
        rng = next
        rolls.push(value / 2 ** 32)
      }
      const out = botMove({
        view: viewFor(state, seat),
        map: data.map,
        skill: DEFAULT_SKILL,
        memory: memory.get(seat) ?? EMPTY_MEMORY,
        now,
        rolls,
      })
      memory.set(seat, out.memory)
      if (!out.action) continue
      const r = transition(state, seat, out.action, { now, puzzles })
      if (r.ok) state = r.state
      if (until(state)) break
    }
  }
  return state
}

/** Partida de 8 bots já passada do início protegido; T, A e W juntos na Biblioteca. */
function libraryScene() {
  const base = allBotsGame(8, 5)
  const state = JSON.parse(JSON.stringify(base)) as GameState
  const tricksters = state.seatOrder.filter((s) => state.players[s]?.side === 'trickster')
  const residents = state.seatOrder.filter((s) => state.players[s]?.side === 'resident')
  const [t] = tricksters as [SeatId]
  const [a, w] = residents as [SeatId, SeatId]
  state.now = state.protectedUntil + 1000
  for (const seat of [t, a, w]) {
    const p = state.players[seat]
    if (!p) throw new Error('assento')
    p.room = 'library'
    p.cooldowns.scare = 0
  }
  return { state, t, a, w }
}

describe('bots da Etapa 4 (régua de equilíbrio)', () => {
  it('quem VÊ o susto passa a ter certeza de quem foi e avisa o achado', () => {
    const { state, t, a, w } = libraryScene()
    const now = state.now
    const look = (s: GameState, at: number, memory: BotMemory) =>
      botMove({
        view: viewFor(s, w),
        map: data.map,
        skill: DEFAULT_SKILL,
        memory,
        now: at,
        rolls: [0.9, 0.9, 0.9],
      })
    const before = look(state, now, EMPTY_MEMORY)
    expect(before.memory.lastRoom?.seats).toEqual(expect.arrayContaining([t, a]))
    const scared = transition(state, t, { type: 'scare', target: a }, { now, puzzles })
    if (!scared.ok) throw new Error(scared.reason)
    const after = look(scared.state, now + 1000, before.memory)
    expect(after.memory.suspicion[t]).toBeGreaterThanOrEqual(CERTAIN)
    expect(after.action).toEqual({ type: 'report-finding', victim: a })
  })

  it('na reunião, a testemunha conta o que viu e a casa tira o Traquinas no voto', () => {
    const { state, t, a, w } = libraryScene()
    const now = state.now
    const memory = new Map<SeatId, BotMemory>()
    const scared = transition(state, t, { type: 'scare', target: a }, { now, puzzles })
    if (!scared.ok) throw new Error(scared.reason)
    // A testemunha percebe o susto (decisão antes e depois) e avisa.
    memory.set(w, { ...EMPTY_MEMORY, lastRoom: { room: 'library', seats: [t, a] } })
    const end = runBots(scared.state, memory, (s) => s.meeting?.outcome != null)
    expect(end.meeting?.outcome?.eliminated).toBe(t)
  })

  it('na Pane, os Moradores se dividem entre as duas válvulas e consertam a tempo', () => {
    const { state, t } = libraryScene()
    const r = transition(
      state,
      t,
      { type: 'prank', prank: 'breakdown' },
      { now: state.now, puzzles },
    )
    if (!r.ok) throw new Error(r.reason)
    const end = runBots(r.state, new Map(), (s) => !s.effects.some((e) => e.kind === 'breakdown'))
    expect(end.result?.reason).not.toBe('breakdown')
    expect(end.effects.some((e) => e.kind === 'breakdown')).toBe(false)
  })

  it('guarda o tempo já gasto num puzzle largado no meio (como o progresso de uma pessoa)', () => {
    const memory: BotMemory = {
      ...EMPTY_MEMORY,
      puzzle: { station: 'hall-coat-rack', generation: 0, since: 1000 },
    }
    const { state, w } = libraryScene()
    const out = botMove({
      view: viewFor(state, w),
      map: data.map,
      skill: DEFAULT_SKILL,
      memory,
      now: 11_000,
      rolls: [0.9, 0.9, 0.9],
    })
    expect(out.memory.puzzle).toBeNull()
    expect(out.memory.worked['hall-coat-rack#0']).toBe(10_000)
  })
})
