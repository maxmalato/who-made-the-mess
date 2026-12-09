// Puzzles puros e com semente: 8 tipos × 3 níveis (spec, seção 6). Cada tipo é gerado a
// partir da solução (sempre resolvível) e tem solucionador para a dica e para os bots.
import type { PuzzleRegistry, PuzzleType } from '@who-made-the-mess/engine'
import { toEngine, type AnyPuzzleDef, type PuzzleDeps } from './core.ts'
import { lights } from './types/lights.ts'
import { pipes } from './types/pipes.ts'
import { sequence } from './types/sequence.ts'
import { sliding } from './types/sliding.ts'
import { sudoku } from './types/sudoku.ts'
import { vault } from './types/vault.ts'
import { wires } from './types/wires.ts'
import { words } from './types/words.ts'

export const PACKAGE_NAME = '@who-made-the-mess/puzzles'

/** Definições tipadas (para testes, bots, simulação e telas). */
export const PUZZLE_DEFS = {
  wires,
  lights,
  sliding,
  pipes,
  sudoku,
  sequence,
  vault,
  words,
} as const satisfies Record<PuzzleType, AnyPuzzleDef>

/** Registro no formato do motor (dados opacos), para injetar em `ctx.puzzles`. */
export function createPuzzleRegistry(deps: PuzzleDeps): PuzzleRegistry {
  const defs: Record<PuzzleType, AnyPuzzleDef> = PUZZLE_DEFS
  const entries = Object.entries(defs).map(([type, def]) => [type, toEngine(def, deps)])
  return Object.fromEntries(entries) as PuzzleRegistry
}

/** Jogar no cliente (tela e bots): só com a parte pública. Dados opacos, como no motor. */
export interface LocalPuzzle {
  /** Nova jogada; `null` se não vale. Tipos com segredo: sempre `null` (vai ao servidor). */
  move(view: unknown, state: unknown, raw: unknown): unknown
  isSolved(view: unknown, state: unknown): boolean
  /** Próximas jogadas do solucionador (nos tipos com segredo, a próxima tentativa coerente). */
  solve(view: unknown, state: unknown): unknown[] | null
}

export function localPuzzle(type: PuzzleType): LocalPuzzle {
  const def: AnyPuzzleDef = PUZZLE_DEFS[type]
  return {
    move(view, state, raw) {
      const move = def.parseMove(raw)
      return move === null || def.local === null ? null : def.local.apply(view, state, move)
    },
    isSolved: (view, state) => def.local?.isSolved(view, state) ?? false,
    solve: (view, state) => def.solve(view, state),
  }
}

export { Rand, toEngine, type AnyPuzzleDef, type PuzzleDef, type PuzzleDeps } from './core.ts'
export * from './types/lights.ts'
export * from './types/pipes.ts'
export * from './types/sequence.ts'
export * from './types/sliding.ts'
export * from './types/sudoku.ts'
export * from './types/vault.ts'
export * from './types/wires.ts'
export * from './types/words.ts'
