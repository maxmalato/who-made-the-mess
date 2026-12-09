// Dados e atalhos para os testes do motor. Os dados vêm dos JSON oficiais de
// packages/content (sem criar dependência entre os pacotes; o content valida o schema).
import { expect } from 'vitest'
import mansionJson from '../../../content/src/data/mansion.json' with { type: 'json' }
import rulesJson from '../../../content/src/data/rules.json' with { type: 'json' }
import {
  newGame,
  transition,
  type Action,
  type GameConfig,
  type GameData,
  type GameEvent,
  type GameState,
  type MansionMap,
  type RejectReason,
  type RoomId,
  type RulesData,
  type SeatId,
} from '../../src/index.ts'
import { neighbors } from '../../src/map.ts'
import { testPuzzles } from './puzzles.ts'

export { testPuzzles }

export const data: GameData = {
  rules: rulesJson as RulesData,
  map: mansionJson as unknown as MansionMap,
}

const NAMES = [
  'Ana',
  'Bruno',
  'Carla',
  'Diego',
  'Elisa',
  'Fábio',
  'Gabi',
  'Hugo',
  'Iara',
  'João',
  'Kátia',
  'Léo',
]

export function makeConfig(n: number, overrides: Partial<GameConfig> = {}): GameConfig {
  const seats = Array.from({ length: n }, (_, i) => ({
    id: `s${i + 1}`,
    kind: 'human' as const,
    nickname: NAMES[i] ?? `Pessoa ${i + 1}`,
    badge: i,
  }))
  return {
    seats,
    hostSeat: 's1',
    partyMs: data.rules.partyDurationsMs.default,
    revealRole: true,
    chatMode: 'free',
    specialsOn: false,
    ...overrides,
  }
}

export function start(n = 8, seed = 1, overrides: Partial<GameConfig> = {}): GameState {
  return newGame(makeConfig(n, overrides), data, seed, 0).state
}

export const sideOf = (s: GameState, side: 'resident' | 'trickster'): SeatId[] =>
  s.seatOrder.filter((seat) => s.players[seat]?.side === side)

/** Aplica uma ação que deve ser aceita. */
export function act(
  s: GameState,
  seat: SeatId,
  action: Action,
  now: number,
): { state: GameState; events: GameEvent[] } {
  const r = transition(s, seat, action, { now, puzzles: testPuzzles })
  if (!r.ok) throw new Error(`Ação recusada (${action.type}): ${r.reason}`)
  return { state: r.state, events: r.events }
}

/** Aplica uma ação que deve ser recusada e devolve o motivo. */
export function reject(s: GameState, seat: SeatId, action: Action, now: number): RejectReason {
  const r = transition(s, seat, action, { now, puzzles: testPuzzles })
  expect(r.ok).toBe(false)
  return r.ok ? ('ok' as never) : r.reason
}

/** Caminho mais curto por portas livres. */
export function path(s: GameState, from: RoomId, to: RoomId): RoomId[] {
  const prev = new Map<RoomId, RoomId | null>([[from, null]])
  const queue: RoomId[] = [from]
  while (queue.length > 0) {
    const room = queue.shift() as RoomId
    if (room === to) break
    for (const next of neighbors(s.map, room, s.effects)) {
      if (!prev.has(next)) {
        prev.set(next, room)
        queue.push(next)
      }
    }
  }
  const out: RoomId[] = []
  for (let r: RoomId | null | undefined = to; r && r !== from; r = prev.get(r)) out.unshift(r)
  return out
}

/** Leva uma pessoa até a sala, andando porta a porta. Devolve o estado e o instante final. */
export function walkTo(
  s: GameState,
  seat: SeatId,
  to: RoomId,
  now: number,
): { state: GameState; now: number } {
  let state = s
  let t = now
  for (const room of path(state, state.players[seat]?.room as RoomId, to)) {
    state = act(state, seat, { type: 'move', to: room }, t).state
    t += data.rules.walkMs
  }
  return { state, now: t }
}

/** Ação que resolve o puzzle aberto (lê a instância do estado: só nos testes). */
export function solvingAction(s: GameState, seat: SeatId, station: string): Action {
  const rec = s.players[seat]?.tasks.find((t) => t.station === station && !t.decoy)?.puzzle
  if (!rec) throw new Error('Puzzle não aberto.')
  const inst = rec.inst as { target?: number; code?: number }
  return rec.kind === 'client-verifiable'
    ? { type: 'puzzle-submit', station, finalState: { n: inst.target } }
    : { type: 'puzzle-move', station, move: { guess: inst.code } }
}

/** Abre a estação (se preciso) e resolve o puzzle. */
export function solveTask(
  s: GameState,
  seat: SeatId,
  station: string,
  now: number,
): { state: GameState; events: GameEvent[] } {
  const p = s.players[seat]
  const open =
    p?.activity?.kind === 'puzzle' && p.activity.station === station
      ? s
      : act(s, seat, { type: 'open-station', station }, now).state
  return act(open, seat, solvingAction(open, seat, station), now)
}
