// Jogo de brinquedo para testar o kit sem o motor: cada assento soma pontos; a partida acaba
// num prazo fixo. Os eventos têm destinatário, e a visão de cada um mostra só o próprio placar.
import type { GameDefinition } from '../../src/index.ts'

export interface ToyOptions {
  durationMs: number
}
export interface ToyState {
  seats: string[]
  score: Record<string, number>
  endsAt: number
  finished: boolean
  kinds: Record<string, 'human' | 'bot'>
}
export type ToyAction = { type: 'inc' } | { type: 'big' }
export interface ToyEvent {
  to: string | 'all'
  kind: 'scored' | 'finished'
}
export type ToyView =
  | { kind: 'table'; total: number; finished: boolean }
  | { kind: 'seat'; me: string; mine: number; finished: boolean }

export const toyGame: GameDefinition<ToyState, ToyAction, ToyEvent, ToyOptions, ToyView, number> = {
  id: 'toy',
  seats: { min: 3, max: 6 },
  defaultOptions: () => ({ durationMs: 60_000 }),
  parseOptions(raw, current) {
    if (typeof raw !== 'object' || raw === null) return null
    const value = (raw as { durationMs?: unknown }).durationMs
    if (value === undefined) return current
    return value === 30_000 || value === 60_000 ? { durationMs: value } : null
  },
  parseAction(raw) {
    const type = (raw as { type?: unknown }).type
    return type === 'inc' || type === 'big' ? { type } : null
  },
  newGame({ seats, options, now }) {
    return {
      seats: seats.map((s) => s.id),
      score: Object.fromEntries(seats.map((s) => [s.id, 0])),
      endsAt: now + options.durationMs,
      finished: false,
      kinds: Object.fromEntries(seats.map((s) => [s.id, s.kind])),
    }
  },
  transition(state, seat, action) {
    if (state.finished) return { ok: false, reason: 'game-finished' }
    if (action.type === 'big') return { ok: false, reason: 'not-allowed' }
    return {
      ok: true,
      state: { ...state, score: { ...state.score, [seat]: (state.score[seat] ?? 0) + 1 } },
      events: [{ to: seat, kind: 'scored' }],
    }
  },
  advance(state, now) {
    if (state.finished || now < state.endsAt) return { state, events: [] }
    return { state: { ...state, finished: true }, events: [{ to: 'all', kind: 'finished' }] }
  },
  nextDeadline: (state) => (state.finished ? null : state.endsAt),
  isFinished: (state) => state.finished,
  viewFor(state, viewer) {
    if (viewer === 'table') {
      const total = Object.values(state.score).reduce((a, b) => a + b, 0)
      return { kind: 'table', total, finished: state.finished }
    }
    return { kind: 'seat', me: viewer, mine: state.score[viewer] ?? 0, finished: state.finished }
  },
  eventsFor: (events, viewer) => events.filter((e) => e.to === 'all' || e.to === viewer),
  isKeyEvent: (event) => event.kind === 'finished',
  bot: {
    initialMemory: () => 0,
    move: (_view, memory) => ({ action: { type: 'inc' }, memory: memory + 1 }),
  },
}

export const ANIMALS = ['Fox', 'Owl', 'Cat', 'Bee', 'Elk', 'Yak', 'Emu', 'Ant']
export const toyNicknames = {
  animals: ANIMALS.length,
  traits: 4,
  text: ({ animal, trait }: { animal: number; trait: number }) =>
    `${['Calm', 'Kind', 'Bold', 'Wise'][trait]} ${ANIMALS[animal]}`,
  /** Conferência simples para os testes: 3 a 10 letras, sem "feio" e sem repetir. */
  check: (raw: string, taken: readonly string[]) => {
    const name = raw.trim()
    if (name.length < 3) return { ok: false as const, reason: 'name-short' as const }
    if (name.length > 10) return { ok: false as const, reason: 'name-long' as const }
    if (name.toLowerCase().includes('feio'))
      return { ok: false as const, reason: 'name-blocked' as const }
    if (taken.some((t) => t.toLowerCase() === name.toLowerCase()))
      return { ok: false as const, reason: 'name-taken' as const }
    return { ok: true as const, name }
  },
}
