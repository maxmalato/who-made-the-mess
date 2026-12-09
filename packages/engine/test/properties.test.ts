// Propriedades (spec, seção 12) sobre sequências aleatórias de ações com relógio falso.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  advance,
  doorNeighbors,
  eventsFor,
  nextDeadline,
  occupants,
  transition,
  viewFor,
  type Action,
  type GameEvent,
  type GameState,
  type PrankType,
  type RoomId,
  type SeatId,
  type Viewer,
} from '../src/index.ts'
import { deepFreeze } from './support/deep-freeze.ts'
import { solvingAction, start, testPuzzles } from './support/fixtures.ts'
import { assertNoLeak } from './support/leak.ts'

const ROOMS: RoomId[] = [
  'attic',
  'library',
  'guestRoom',
  'kitchen',
  'hall',
  'diningRoom',
  'basement',
  'conservatory',
  'garage',
]
const PRANKS: PrankType[] = ['blackout', 'doorLock', 'breakdown']

interface Step {
  seat: number
  kind: number
  a: number
  b: number
  dt: number
  text: string
}

const stepArb: fc.Arbitrary<Step> = fc.record({
  seat: fc.nat(11),
  kind: fc.nat(23),
  a: fc.nat(20),
  b: fc.nat(20),
  dt: fc.oneof(fc.constant(0), fc.nat(3000), fc.nat(60_000)),
  text: fc.string({ maxLength: 140 }),
})

const pick = <T>(items: readonly T[], i: number): T | undefined =>
  items.length === 0 ? undefined : items[i % items.length]

/** Monta uma ação concreta a partir do estado atual e dos números sorteados. */
function toAction(s: GameState, seat: SeatId, st: Step): Action | 'tick' {
  const p = s.players[seat]
  if (!p) return 'tick'
  const room = p.room
  const stations = s.map.rooms.find((r) => r.id === room)?.stations ?? []
  switch (st.kind) {
    case 0:
    case 1:
    case 2:
      return { type: 'move', to: pick(doorNeighbors(s.map, room), st.a) ?? 'hall' }
    case 3:
      return { type: 'secret-passage', to: pick(ROOMS, st.a) ?? 'attic' }
    case 4:
      return { type: 'open-station', station: pick(p.tasks, st.a)?.station ?? 'x' }
    case 5: {
      const station = p.activity?.kind === 'puzzle' ? p.activity.station : 'x'
      const task = p.tasks.find((t) => t.station === station && !t.decoy)
      if (task?.puzzle && st.b % 5 !== 0) return solvingAction(s, seat, station)
      return { type: 'puzzle-submit', station, finalState: { n: st.a } }
    }
    case 6:
      return { type: 'fake-task', station: pick(p.tasks, st.a)?.station ?? 'x' }
    case 7:
    case 8:
      return { type: 'scare', target: pick(s.seatOrder, st.a) ?? seat }
    case 9: {
      const door = pick(s.map.doors, st.b)
      return { type: 'prank', prank: pick(PRANKS, st.a) ?? 'blackout', ...(door ? { door } : {}) }
    }
    case 10:
      return {
        type: 'repair',
        station:
          pick(
            stations.filter((x) => x.kind === 'fuses' || x.kind === 'valve'),
            st.a,
          )?.id ?? 'x',
        hold: st.b % 3 !== 0,
      }
    case 11:
      return { type: 'use-presence-board' }
    case 12:
      return { type: 'use-ability', ability: 'peek', room: pick(ROOMS, st.a) ?? 'hall' }
    case 13:
      return { type: 'ring-bell' }
    case 14:
      return { type: 'report-finding', victim: pick(s.findings, st.a)?.victim ?? seat }
    case 15:
      return { type: 'chat', text: st.text }
    case 16:
      return {
        type: 'quick-phrase',
        phraseId: 'saw-in',
        args: [pick(s.seatOrder, st.a) ?? seat, pick(ROOMS, st.b) ?? 'hall'],
      }
    case 17:
      return { type: 'vote', target: st.b % 4 === 0 ? 'skip' : (pick(s.seatOrder, st.a) ?? 'skip') }
    case 18:
      return { type: 'leave-station' }
    case 19:
    case 20: {
      const station = p.activity?.kind === 'puzzle' ? p.activity.station : 'x'
      return {
        type: 'ask-hint',
        station,
        telemetry: { idleMs: st.a * 2000, mistakes: st.b % 5, repeats: st.a % 4 },
        state: { n: st.b % 3 },
      }
    }
    case 21:
      return {
        type: 'swap-puzzle',
        station: p.activity?.kind === 'puzzle' ? p.activity.station : 'x',
      }
    case 22:
      return {
        type: 'puzzle-move',
        station: p.activity?.kind === 'puzzle' ? p.activity.station : 'x',
        move: { guess: st.a % 10 },
      }
    case 23:
      return { type: 'leave-station', state: { n: st.b % 3 } }
    default:
      return 'tick'
  }
}

interface Run {
  state: GameState
  events: GameEvent[]
}

/** Roda uma partida com as ações sorteadas, conferindo as invariantes a cada passo. */
function run(n: number, seed: number, steps: Step[], check: boolean): Run {
  let state = start(n, seed, { specialsOn: seed % 2 === 0, revealRole: seed % 3 !== 0 })
  const events: GameEvent[] = []
  let now = 0
  let earned = 0
  for (const st of steps) {
    if (state.phase === 'finished') break
    now += st.dt
    const seat = state.seatOrder[st.seat % state.seatOrder.length] as SeatId
    const action = toAction(state, seat, st)
    const before = check ? deepFreeze(state) : state
    // Entrada congelada: qualquer mutação lança erro (transition e advance nunca mutam).
    const r =
      action === 'tick'
        ? advance(before, now)
        : transition(before, seat, action, { now, puzzles: testPuzzles })
    if (!r.ok) continue
    const previous = state
    state = r.state
    events.push(...r.events)
    if (!check) continue
    // Pontos: earned ≤ total e nunca diminui.
    expect(state.houseProgress.earned).toBeLessThanOrEqual(state.houseProgress.total)
    expect(state.houseProgress.earned).toBeGreaterThanOrEqual(earned)
    earned = state.houseProgress.earned
    // Vivos nunca passam do número de assentos.
    expect(Object.values(state.players).filter((p) => p.alive).length).toBeLessThanOrEqual(n)
    // Quem está andando não está em sala nenhuma.
    for (const room of ROOMS) {
      for (const p of occupants(state, room)) expect(p.movingTo).toBeNull()
    }
    // Prazo nunca aplicado duas vezes: avançar de novo no mesmo instante não muda nada.
    const again = advance(state, state.now)
    expect(again.events).toEqual([])
    expect(again.state).toEqual(state)
    const deadline = nextDeadline(state)
    if (deadline !== null) expect(deadline).toBeGreaterThan(state.now)
    // Ninguém vê alguém de outra sala, e nenhuma visão vaza.
    const viewers: Viewer[] = ['table', ...state.seatOrder]
    for (const viewer of viewers) {
      assertNoLeak(state, viewer, viewFor(state, viewer))
      for (const e of eventsFor(r.events, viewer)) assertEventAllowed(previous, state, viewer, e)
    }
  }
  return { state, events }
}

/** Eventos dirigidos só chegam a quem estava na sala do acontecimento. */
function assertEventAllowed(prev: GameState, next: GameState, viewer: Viewer, e: GameEvent): void {
  if (e.to.kind === 'all') return
  expect(viewer).not.toBe('table')
  const p = e.payload
  if (p.type === 'person-left' || p.type === 'person-arrived' || p.type === 'scare-witnessed') {
    const wasThere = (s: GameState): boolean => s.players[viewer]?.room === p.room
    expect(wasThere(prev) || wasThere(next)).toBe(true)
  }
}

describe('propriedades do motor', () => {
  it('invariantes valem em sequências aleatórias de ações', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5, max: 12 }),
        fc.integer(),
        fc.array(stepArb, { maxLength: 80 }),
        (n, seed, steps) => {
          run(n, seed, steps, true)
        },
      ),
      { numRuns: 150 },
    )
  })

  it('replay: mesma semente, mesmas ações e mesmo relógio geram o mesmo resultado', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5, max: 12 }),
        fc.integer(),
        fc.array(stepArb, { maxLength: 120 }),
        (n, seed, steps) => {
          expect(run(n, seed, steps, false)).toEqual(run(n, seed, steps, false))
        },
      ),
      { numRuns: 100 },
    )
  })
})
