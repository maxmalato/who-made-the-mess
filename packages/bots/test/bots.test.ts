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
import { DEFAULT_SKILL, EMPTY_MEMORY, botMove, nextStep, type BotMemory } from '../src/index.ts'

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

/** Roda uma partida só com bots, decidindo a cada `stepMs`. */
function play(n: number, seed: number, stepMs = 500) {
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
      const r = transition(state, seat, out.action, { now })
      if (r.ok) {
        state = r.state
        accepted++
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

  it('é determinístico para a mesma entrada', () => {
    const a = play(8, 7)
    const b = play(8, 7)
    expect(a.state).toEqual(b.state)
  })

  it('Morador conclui o puzzle falso só depois do tempo do nível', () => {
    const state = allBotsGame(8, 1)
    const seat = state.seatOrder.find((s) => state.players[s]?.side === 'resident') as SeatId
    const view = viewFor(state, seat)
    if (view.kind !== 'seat') throw new Error('visão errada')
    const task = view.tasks.find((t) => t.room === 'hall') ?? view.tasks[0]
    if (!task) throw new Error('sem tarefa')
    const atStation = {
      ...view,
      me: {
        ...view.me,
        room: task.room,
        activity: { kind: 'puzzle' as const, station: task.station },
      },
    }
    const base = { map: data.map, skill: DEFAULT_SKILL, rolls: [0.9, 0.9, 0.9] }
    const first = botMove({ ...base, view: atStation, memory: EMPTY_MEMORY, now: 1000 })
    expect(first.action).toBeNull()
    expect(first.memory.puzzle).toEqual({ station: task.station, since: 1000 })
    const early = botMove({ ...base, view: atStation, memory: first.memory, now: 1500 })
    expect(early.action).toBeNull()
    const done = botMove({
      ...base,
      view: atStation,
      memory: first.memory,
      now: 1000 + DEFAULT_SKILL.solveMs[task.level],
    })
    expect(done.action).toMatchObject({ type: 'puzzle-submit', station: task.station })
  })
})
