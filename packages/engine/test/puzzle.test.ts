// Puzzles no motor (regras, seção 6): abrir, guardar, conferir, tentar com segredo, dica sob
// medida com espera e troca de puzzle. Usa os puzzles de teste (test/support/puzzles.ts).
import { describe, expect, it } from 'vitest'
import {
  advance,
  chooseHintKind,
  deriveSeed,
  eventsFor,
  nextDeadline,
  sanitizeTelemetry,
  viewFor,
  type GameState,
  type SeatId,
} from '../src/index.ts'
import { act, data, reject, sideOf, solvingAction, start, testPuzzles } from './support/fixtures.ts'
import { assertNoLeak } from './support/leak.ts'

const R = data.rules

/** Morador com tarefa numa estação do Hall cujo tipo é (ou não) com segredo. */
function residentAtHall(secret: boolean): { s: GameState; m: SeatId; station: string } {
  for (let seed = 1; seed < 500; seed++) {
    const s = start(8, seed)
    for (const m of sideOf(s, 'resident')) {
      const task = s.players[m]?.tasks.find((t) => {
        const room = s.map.rooms.find((r) => r.stations.some((st) => st.id === t.station))
        return (
          room?.id === 'hall' &&
          testPuzzles[t.puzzleType].kind === (secret ? 'server-secret' : 'client-verifiable')
        )
      })
      if (task) return { s, m, station: task.station }
    }
  }
  throw new Error('sem semente adequada')
}

const open = (s: GameState, m: SeatId, station: string, now = 0): GameState =>
  act(s, m, { type: 'open-station', station }, now).state
const puzzleOf = (s: GameState, m: SeatId, station: string) =>
  s.players[m]?.tasks.find((t) => t.station === station && !t.decoy)?.puzzle

describe('abrir e guardar o puzzle (regras, 6.2 e 6.3)', () => {
  it('abrir cria a instância da semente (partida, estação, assento); só quem joga vê', () => {
    const { s, m, station } = residentAtHall(false)
    const state = open(s, m, station)
    const rec = puzzleOf(state, m, station)
    expect(rec).toMatchObject({ generation: 0, kind: 'client-verifiable', state: { n: 0 } })
    const again = open(s, m, station)
    expect(puzzleOf(again, m, station)?.inst).toEqual(rec?.inst)

    const view = viewFor(state, m)
    expect(view.puzzle).toMatchObject({ station, generation: 0, view: rec?.view, state: { n: 0 } })
    for (const viewer of [...state.seatOrder, 'table' as const]) {
      const v = viewFor(state, viewer)
      assertNoLeak(state, viewer, v)
      if (viewer !== m && v.kind === 'seat') expect(v.puzzle).toBeNull()
    }
  })

  it('a semente muda com a estação, o assento e a troca', () => {
    const seeds = new Set([
      deriveSeed(7, 0, 0, 0),
      deriveSeed(7, 1, 0, 0),
      deriveSeed(7, 0, 1, 0),
      deriveSeed(7, 0, 0, 1),
      deriveSeed(8, 0, 0, 0),
    ])
    expect(seeds.size).toBe(5)
  })

  it('sair guarda o progresso; estado inválido é ignorado; voltar continua de onde parou', () => {
    const { s, m, station } = residentAtHall(false)
    const target = (puzzleOf(open(s, m, station), m, station)?.view as { target: number }).target
    let state = open(s, m, station)
    state = act(state, m, { type: 'leave-station', state: { n: target - 1 } }, 10).state
    expect(state.players[m]?.activity).toBeNull()
    state = open(state, m, station, 20)
    expect(viewFor(state, m).puzzle?.state).toEqual({ n: target - 1 })
    state = act(state, m, { type: 'leave-station', state: { n: 99 } }, 30).state
    expect(puzzleOf(state, m, station)?.state).toEqual({ n: target - 1 })
  })
})

describe('conferir (spec, seção 6)', () => {
  it('estado final errado é recusado; tipo jogado no cliente não aceita tentativa', () => {
    const { s, m, station } = residentAtHall(false)
    const state = open(s, m, station)
    expect(reject(state, m, { type: 'puzzle-submit', station, finalState: { n: 0 } }, 10)).toBe(
      'puzzle-invalid',
    )
    expect(reject(state, m, { type: 'puzzle-move', station, move: { guess: 1 } }, 10)).toBe(
      'puzzle-invalid',
    )
    const r = act(state, m, solvingAction(state, m, station), 10)
    expect(r.state.players[m]?.tasks.find((t) => t.station === station)?.done).toBe(true)
    expect(puzzleOf(r.state, m, station)).toBeNull()
  })

  it('com segredo: cada tentativa passa pelo servidor e conta erros seguidos', () => {
    const { s, m, station } = residentAtHall(true)
    let state = open(s, m, station)
    const code = (puzzleOf(state, m, station)?.inst as { code: number }).code
    const wrong = (code + 1) % 10
    expect(reject(state, m, { type: 'puzzle-submit', station, finalState: {} }, 10)).toBe(
      'puzzle-invalid',
    )
    expect(reject(state, m, { type: 'puzzle-move', station, move: 'x' }, 10)).toBe('puzzle-invalid')
    state = act(state, m, { type: 'puzzle-move', station, move: { guess: wrong } }, 10).state
    state = act(state, m, { type: 'puzzle-move', station, move: { guess: wrong } }, 20).state
    expect(viewFor(state, m).puzzle?.mistakes).toBe(2)
    const r = act(state, m, { type: 'puzzle-move', station, move: { guess: code } }, 30)
    expect(r.state.houseProgress.earned).toBeGreaterThan(0)
    expect(eventsFor(r.events, m).map((e) => e.payload.type)).toContain('task-done')
  })
})

describe('dica sob medida (regras, 6.4)', () => {
  it('a 1ª é grátis e chega na hora; da 2ª em diante o puzzle para durante a espera', () => {
    const { s, m, station } = residentAtHall(true)
    let state = open(s, m, station)
    const code = (puzzleOf(state, m, station)?.inst as { code: number }).code
    const telemetry = { idleMs: 0, mistakes: 0, repeats: 0 }
    let r = act(state, m, { type: 'ask-hint', station, telemetry }, 100)
    state = r.state
    expect(eventsFor(r.events, m).map((e) => e.payload)).toEqual([{ type: 'hint-ready', station }])
    expect(viewFor(state, m).puzzle?.hint).toMatchObject({
      kind: 'reveal',
      ready: true,
      data: { digit: code },
    })
    expect(viewFor(state, m).puzzle?.nextHintFree).toBe(false)

    r = act(state, m, { type: 'ask-hint', station, telemetry }, 200)
    state = r.state
    const readyAt = 200 + R.hints.waitMs
    expect(r.events).toEqual([])
    expect(viewFor(state, m).puzzle).toMatchObject({
      pausedUntil: readyAt,
      hint: { ready: false, data: null, readyAt },
    })
    assertNoLeak(state, m, viewFor(state, m))
    expect(reject(state, m, { type: 'puzzle-move', station, move: { guess: code } }, 300)).toBe(
      'puzzle-paused',
    )
    expect(reject(state, m, { type: 'ask-hint', station, telemetry }, 300)).toBe('hint-pending')
    expect(nextDeadline(state)).toBe(readyAt)

    const a = advance(state, readyAt)
    expect(eventsFor(a.events, m).map((e) => e.payload)).toEqual([{ type: 'hint-ready', station }])
    expect(viewFor(a.state, m).puzzle).toMatchObject({ pausedUntil: null, hint: { ready: true } })
    expect(puzzleOf(a.state, m, station)?.state).toMatchObject({ revealed: code })
    // Sem desconto de pontos (decidido em 09/12/2026): só o tempo.
    const done = act(a.state, m, { type: 'puzzle-move', station, move: { guess: code } }, readyAt)
    expect(done.state.houseProgress.earned).toBe(
      R.points[s.players[m]?.tasks.find((t) => t.station === station)?.level ?? 'easy'],
    )
  })

  it('a ajuda depende do que a pessoa está fazendo', () => {
    const t = (idleMs: number, mistakes: number, repeats: number) => ({ idleMs, mistakes, repeats })
    expect(chooseHintKind(t(0, 0, 5), 0, R)).toBe('restart')
    expect(chooseHintKind(t(0, 3, 0), 0.9, R)).toBe('reveal')
    expect(chooseHintKind(t(30_000, 0, 0), 0.9, R)).toBe('almost')
    expect(chooseHintKind(t(30_000, 0, 0), 0.2, R)).toBe('reminder')
    expect(chooseHintKind(t(0, 0, 0), 0.2, R)).toBe('reveal')
  })

  it('telemetria do cliente é conferida (lixo vira zero)', () => {
    expect(sanitizeTelemetry({ idleMs: -5, mistakes: 'x', repeats: 2.7 })).toEqual({
      idleMs: 0,
      mistakes: 0,
      repeats: 2,
    })
    expect(sanitizeTelemetry(null)).toEqual({ idleMs: 0, mistakes: 0, repeats: 0 })
    expect(sanitizeTelemetry({ idleMs: Infinity, mistakes: 1e12 }).mistakes).toBe(1000)
  })
})

describe('reunião pausa as esperas do puzzle (spec, seção 5)', () => {
  it('a espera da dica e a da troca continuam depois da reunião, deslocadas', () => {
    const { s, m, station } = residentAtHall(false)
    const t0 = R.startProtectionMs + 1000
    let state = open(s, m, station, t0)
    const telemetry = { idleMs: 0, mistakes: 0, repeats: 0 }
    state = act(state, m, { type: 'ask-hint', station, telemetry }, t0).state
    state = act(state, m, { type: 'ask-hint', station, telemetry }, t0 + 10).state
    const hintAt = t0 + 10 + R.hints.waitMs
    expect(puzzleOf(state, m, station)?.hint?.readyAt).toBe(hintAt)

    // Outra pessoa no Hall toca o sino antes da dica chegar.
    const caller = state.seatOrder.find((x) => x !== m) as SeatId
    const bellAt = t0 + 20
    state = act(state, caller, { type: 'ring-bell' }, bellAt).state
    expect(state.phase).toBe('meeting')
    while (state.phase === 'meeting') state = advance(state, nextDeadline(state) as number).state
    const shift = state.now - bellAt
    expect(shift).toBeGreaterThan(R.hints.waitMs)
    expect(puzzleOf(state, m, station)?.hint).toMatchObject({
      ready: false,
      readyAt: hintAt + shift,
    })

    // A troca também espera o tempo que faltava.
    const { s: s2, m: m2, station: st2 } = residentAtHall(false)
    let other = open(s2, m2, st2, t0)
    other = act(other, m2, { type: 'swap-puzzle', station: st2 }, t0).state
    const caller2 = other.seatOrder.find((x) => x !== m2) as SeatId
    other = act(other, caller2, { type: 'ring-bell' }, bellAt).state
    while (other.phase === 'meeting') other = advance(other, nextDeadline(other) as number).state
    expect(puzzleOf(other, m2, st2)?.swapReadyAt).toBe(
      t0 + R.swapPuzzleWaitMs + (other.now - bellAt),
    )
  })
})

describe('trocar puzzle (regras, 6.3)', () => {
  it('nova instância depois da espera, com as dicas voltando a zero', () => {
    const { s, m, station } = residentAtHall(false)
    let state = open(s, m, station)
    state = act(state, m, { type: 'ask-hint', station, telemetry: {} as never }, 10).state
    state = act(state, m, { type: 'swap-puzzle', station }, 20).state
    const readyAt = 20 + R.swapPuzzleWaitMs
    const view = viewFor(state, m).puzzle
    expect(view).toMatchObject({
      generation: 1,
      view: null,
      pausedUntil: readyAt,
      hintsUsed: 0,
      hint: null,
    })
    expect(reject(state, m, { type: 'swap-puzzle', station }, 30)).toBe('puzzle-paused')
    expect(nextDeadline(state)).toBe(readyAt)
    state = advance(state, readyAt).state
    expect(viewFor(state, m).puzzle).toMatchObject({ generation: 1, pausedUntil: null })
    expect(viewFor(state, m).puzzle?.view).not.toBeNull()
    expect(
      act(state, m, solvingAction(state, m, station), readyAt).state.houseProgress.earned,
    ).toBeGreaterThan(0)
  })
})
