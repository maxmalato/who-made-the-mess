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
import { DEFAULT_SKILL, EMPTY_MEMORY, botMove, nextStep, type BotMemory } from '../src/index.ts'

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

describe('bots simples do protótipo', () => {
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
