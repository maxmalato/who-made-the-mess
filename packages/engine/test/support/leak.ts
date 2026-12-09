// Verificação de vazamento (spec, seção 12): o que cada visão pode ou não conter.
import { expect } from 'vitest'
import {
  occupants,
  type GameState,
  type SeatView,
  type TableView,
  type Viewer,
} from '../../src/index.ts'

/** Chaves que nunca podem aparecer em nenhuma visão (estado interno). */
const FORBIDDEN_KEYS = new Set([
  'rng',
  'seed',
  'votes',
  'findings',
  'players',
  'effects',
  'held',
  'config',
  'stationPuzzleType',
  'rules',
  'map',
  // Puzzle: a instância (com o segredo do Cofre e das Palavras) e a dica ainda não liberada.
  'inst',
  'nextState',
  'code',
  'word',
  'solution',
])
/** Chaves que só existem na visão de um assento. */
const SEAT_ONLY_KEYS = new Set([
  'me',
  'room',
  'tasks',
  'cooldowns',
  'presenceBoard',
  'peek',
  'people',
  'puzzle',
])

type Visit = (path: string[], key: string | null, value: unknown) => void

function walk(value: unknown, visit: Visit, path: string[] = []): void {
  visit(path, path.at(-1) ?? null, value)
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) walk(v, visit, [...path, k])
  }
}

/** Onde o lado "trickster" pode aparecer para quem não é Traquinas. */
function sideAllowed(path: string[], view: SeatView | TableView): boolean {
  if (path.includes('roles') || path.at(-1) === 'winner') return true
  if (path.at(-1) === 'revealed') return true
  return view.kind === 'seat' && view.me.side === 'trickster' && path.join('.') === 'me.side'
}

export function assertNoLeak(state: GameState, viewer: Viewer, view: SeatView | TableView): void {
  const json = JSON.stringify(view)
  // O estado do PRNG nunca sai (só valores grandes, para não confundir com instantes).
  for (const n of state.rng) if (n >= 100_000_000) expect(json).not.toContain(String(n))

  walk(view, (path, key, value) => {
    if (key !== null && path.length > 0) {
      expect(FORBIDDEN_KEYS.has(key), `chave proibida ${path.join('.')}`).toBe(false)
      if (view.kind === 'table' && (path.length === 1 || key === 'people')) {
        expect(SEAT_ONLY_KEYS.has(key), `mesa com ${path.join('.')}`).toBe(false)
      }
    }
    if (value === 'trickster' && !(view.kind === 'seat' && view.me.side === 'trickster')) {
      expect(sideAllowed(path, view), `lado vazado em ${path.join('.')}`).toBe(true)
    }
  })

  // Sombra ainda não achada aparece como "na partida" para todos.
  for (const p of Object.values(state.players)) {
    if (!p.alive && !p.knownEliminated) {
      expect(view.roster.find((r) => r.seat === p.seat)?.status).toBe('inGame')
    }
  }
  // O chat só existe durante a reunião.
  if (!state.meeting) expect(view.chat).toBeNull()
  // Totais da votação só depois de votar; quem votou em quem nunca.
  if (view.meeting && !view.meeting.outcome) expect(view.meeting.tally).toBeNull()

  if (view.kind === 'table' || viewer === 'table') return
  const me = state.players[viewer]
  if (!me) throw new Error('assento')
  // Só as próprias tarefas.
  expect(view.tasks.map((t) => t.station)).toEqual(me.tasks.map((t) => t.station))
  // Parceiros só para Traquinas.
  if (me.side === 'resident') expect(view.me.partners).toEqual([])
  // Ninguém vê alguém de outra sala (nem quem anda, nem sombras).
  const here = me.movingTo ? [] : occupants(state, me.room).map((p) => p.seat)
  for (const person of view.room.people) {
    if (person.kind === 'person') expect(here).toContain(person.seat)
    else expect(me.side).toBe('resident')
  }
  // Achado só para quem está na sala dele.
  if (view.room.finding) {
    expect(me.movingTo).toBeNull()
    expect(
      state.findings.some((f) => f.room === me.room && f.victim === view.room.finding?.victim),
    ).toBe(true)
  }
  // Puzzle só o próprio, aberto agora; dica só depois da espera.
  if (view.puzzle) {
    expect(me.activity).toEqual({ kind: 'puzzle', station: view.puzzle.station })
    if (view.puzzle.hint && !view.puzzle.hint.ready) expect(view.puzzle.hint.data).toBeNull()
  }
  // Espiar só para o Vigia; descansos de Traquinas só para Traquinas.
  if (view.peek) expect(me.special).toBe('watcher')
  if (me.side === 'resident') {
    expect(view.cooldowns.scare).toBeNull()
    expect(view.cooldowns.prank).toBeNull()
    expect(view.room.secretPassage).toBeNull()
  }
}
