// Puzzles de teste do motor (o motor não depende do pacote `puzzles`). "Contador": somar 1
// até o alvo, jogado no cliente. "Código": adivinhar um dígito secreto, conferido no servidor.
import type { PuzzleEngine, PuzzleRegistry, PuzzleType } from '../../src/index.ts'

interface CounterInst {
  target: number
}
interface CounterState {
  n: number
}
const isObj = (raw: unknown): raw is Record<string, unknown> =>
  typeof raw === 'object' && raw !== null

function parseCounter(inst: unknown, raw: unknown): CounterState | null {
  const { target } = inst as CounterInst
  if (!isObj(raw) || !Number.isInteger(raw.n)) return null
  const n = raw.n as number
  return n >= 0 && n <= target ? { n } : null
}

export const counter: PuzzleEngine = {
  kind: 'client-verifiable',
  generate: (_level, seed) => ({ target: 1 + (seed % 3) }),
  publicView: (inst) => ({ target: (inst as CounterInst).target }),
  initial: () => ({ n: 0 }),
  parseState: parseCounter,
  move: () => null,
  isSolved: (inst, st) => (st as CounterState).n === (inst as CounterInst).target,
  verify: (inst, raw) => parseCounter(inst, raw)?.n === (inst as CounterInst).target,
  hint: (_inst, st, kind) => ({
    hint: { kind, data: kind === 'reveal' ? { next: (st as CounterState).n + 1 } : null },
    state: st,
  }),
  progress: (inst, st) => (st as CounterState).n / (inst as CounterInst).target,
  isMistake: () => false,
}

interface CodeInst {
  code: number
}
interface CodeState {
  guesses: number[]
  revealed: number | null
}

export const code: PuzzleEngine = {
  kind: 'server-secret',
  generate: (_level, seed) => ({ code: seed % 10 }),
  publicView: () => ({ digits: 1 }),
  initial: () => ({ guesses: [], revealed: null }),
  parseState: () => null,
  move(_inst, st, raw) {
    if (!isObj(raw) || !Number.isInteger(raw.guess)) return null
    const s = st as CodeState
    return { guesses: [...s.guesses, raw.guess as number], revealed: s.revealed }
  },
  isSolved: (inst, st) => (st as CodeState).guesses.includes((inst as CodeInst).code),
  verify: () => false,
  hint(inst, st, kind) {
    const s = st as CodeState
    if (kind !== 'reveal') return { hint: { kind, data: null }, state: st }
    const digit = (inst as CodeInst).code
    return { hint: { kind, data: { digit } }, state: { ...s, revealed: digit } }
  },
  progress: (_inst, st) => ((st as CodeState).revealed === null ? 0 : 0.5),
  isMistake: (inst, _st, raw) => !isObj(raw) || raw.guess !== (inst as CodeInst).code,
}

const TYPES: PuzzleType[] = ['wires', 'lights', 'sliding', 'pipes', 'sudoku', 'sequence']
export const testPuzzles: PuzzleRegistry = {
  ...(Object.fromEntries(TYPES.map((t) => [t, counter])) as Record<PuzzleType, PuzzleEngine>),
  vault: code,
  words: code,
}
