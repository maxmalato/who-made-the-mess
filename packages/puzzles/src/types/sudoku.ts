// Sudoku mini: 4×4 (caixas 2×2) e 6×6 (caixas 2×3) (regras, 6.2). Grade completa sorteada
// e dados removidos enquanto a solução continua ÚNICA.
import { Rand, intArray, isInt, isRecord, param, type PuzzleDef } from '../core.ts'

export interface SudokuView {
  size: number
  boxRows: number
  boxCols: number
  /** Dados fixos (0 = casa vazia). */
  givens: number[]
}
export interface SudokuInst extends SudokuView {
  solution: number[]
}
export interface SudokuState {
  grid: number[]
}
export interface SudokuMove {
  cell: number
  /** 0 apaga. */
  value: number
}

/** Vizinhas de cada casa, calculadas uma vez por formato de grade (a busca consulta muito). */
const PEERS = new Map<string, readonly (readonly number[])[]>()

/** Casas que dividem linha, coluna ou caixa com `cell` (sem ela mesma). */
function peers(v: SudokuView, cell: number): readonly number[] {
  const key = `${v.size}:${v.boxRows}:${v.boxCols}`
  let table = PEERS.get(key)
  if (!table) {
    table = Array.from({ length: v.size * v.size }, (_, c) => peersOf(v, c))
    PEERS.set(key, table)
  }
  return table[cell] as readonly number[]
}

function peersOf(v: SudokuView, cell: number): number[] {
  const { size, boxRows, boxCols } = v
  const r = Math.floor(cell / size)
  const c = cell % size
  const br = r - (r % boxRows)
  const bc = c - (c % boxCols)
  const out = new Set<number>()
  for (let i = 0; i < size; i++) {
    out.add(r * size + i)
    out.add(i * size + c)
  }
  for (let i = 0; i < boxRows; i++)
    for (let j = 0; j < boxCols; j++) out.add((br + i) * size + bc + j)
  out.delete(cell)
  return [...out]
}

function candidates(v: SudokuView, grid: readonly number[], cell: number): number[] {
  let used = 0
  for (const p of peers(v, cell)) used |= 1 << (grid[p] as number)
  const out: number[] = []
  for (let n = 1; n <= v.size; n++) if ((used & (1 << n)) === 0) out.push(n)
  return out
}

/**
 * Conta soluções até `limit` (backtracking pela casa com menos candidatos). Se `order` vier,
 * tenta os valores nessa ordem e grava a primeira solução em `out`.
 */
function countSolutions(
  v: SudokuView,
  grid: number[],
  limit: number,
  rand?: Rand,
  out?: number[],
): number {
  let best = -1
  let bestCands: number[] = []
  for (let cell = 0; cell < grid.length; cell++) {
    if (grid[cell] !== 0) continue
    const cands = candidates(v, grid, cell)
    if (cands.length === 0) return 0
    if (best < 0 || cands.length < bestCands.length) {
      best = cell
      bestCands = cands
    }
  }
  if (best < 0) {
    if (out) out.splice(0, out.length, ...grid)
    return 1
  }
  let count = 0
  for (const n of rand ? rand.shuffle(bestCands) : bestCands) {
    grid[best] = n
    count += countSolutions(v, grid, limit - count, rand, count === 0 ? out : undefined)
    grid[best] = 0
    if (count >= limit) break
  }
  return count
}

/** Solução de uma grade (só os dados). `null` se não houver. */
export function solveSudokuGrid(v: SudokuView): number[] | null {
  const out: number[] = []
  return countSolutions(v, v.givens.slice(), 1, undefined, out) === 1 ? out : null
}

/** A grade (só os dados) tem exatamente uma solução? */
export const hasUniqueSolution = (v: SudokuView): boolean =>
  countSolutions(v, v.givens.slice(), 2) === 1

/** Cada linha, coluna e caixa tem 1..size sem repetir. */
function complete(v: SudokuView, grid: readonly number[]): boolean {
  return grid.every((n, cell) => n !== 0 && peers(v, cell).every((p) => grid[p] !== n))
}

/** Escreve (ou apaga) um número numa casa que não é dado fixo. */
function fill(view: SudokuView, st: SudokuState, move: SudokuMove): SudokuState | null {
  if (move.cell >= view.size * view.size || move.value > view.size) return null
  if (view.givens[move.cell] !== 0) return null
  const grid = st.grid.slice()
  grid[move.cell] = move.value
  return { grid }
}

export const sudoku: PuzzleDef<SudokuInst, SudokuView, SudokuState, SudokuMove> = {
  type: 'sudoku',
  kind: 'client-verifiable',
  generate(_level, seed, params) {
    const size = param(params, 'size')
    const boxRows = param(params, 'boxRows')
    const boxCols = param(params, 'boxCols')
    const target = param(params, 'givens')
    const rand = new Rand(seed)
    const empty = Array.from({ length: size * size }, () => 0)
    const solution: number[] = []
    countSolutions({ size, boxRows, boxCols, givens: empty }, empty.slice(), 1, rand, solution)
    const givens = solution.slice()
    let count = givens.length
    for (const cell of rand.shuffle(givens.map((_, i) => i))) {
      if (count <= target) break
      const keep = givens[cell] as number
      givens[cell] = 0
      if (hasUniqueSolution({ size, boxRows, boxCols, givens })) count--
      else givens[cell] = keep
    }
    return { size, boxRows, boxCols, givens, solution }
  },
  view: (inst) => ({
    size: inst.size,
    boxRows: inst.boxRows,
    boxCols: inst.boxCols,
    givens: [...inst.givens],
  }),
  initial: (inst) => ({ grid: [...inst.givens] }),
  parseState(inst, raw) {
    if (!isRecord(raw)) return null
    const grid = intArray(raw.grid, inst.size * inst.size, 0, inst.size)
    if (!grid || inst.givens.some((g, i) => g !== 0 && grid[i] !== g)) return null
    return { grid }
  },
  parseMove: (raw) =>
    isRecord(raw) && isInt(raw.cell, 0, 99) && isInt(raw.value, 0, 9)
      ? { cell: raw.cell, value: raw.value }
      : null,
  apply: (inst, st, move) => fill(inst, st, move),
  isSolved: (inst, st) => complete(inst, st.grid),
  progress(inst, st) {
    const open = inst.givens.filter((g) => g === 0).length
    const right = st.grid.filter((n, i) => inst.givens[i] === 0 && n === inst.solution[i]).length
    return right / Math.max(1, open)
  },
  isMistake: (inst, _st, move) => move.value !== 0 && move.value !== inst.solution[move.cell],
  solve(view, st) {
    const solution = solveSudokuGrid(view)
    if (!solution) return null
    return solution.flatMap((value, cell) => (st.grid[cell] === value ? [] : [{ cell, value }]))
  },
  reveal(inst, st) {
    const wrong = st.grid.findIndex((n, i) => n !== 0 && n !== inst.solution[i])
    if (wrong >= 0) return { data: { cell: wrong, value: inst.solution[wrong] }, state: st }
    let cell = -1
    let fewest = Number.POSITIVE_INFINITY
    st.grid.forEach((n, i) => {
      if (n !== 0) return
      const k = candidates(inst, st.grid, i).length
      if (k < fewest) {
        fewest = k
        cell = i
      }
    })
    return { data: cell < 0 ? null : { cell, value: inst.solution[cell] }, state: st }
  },
  region(inst, st) {
    const clash = st.grid.flatMap((n, i) =>
      n !== 0 && peers(inst, i).some((p) => st.grid[p] === n) ? [i] : [],
    )
    return clash.length > 0 ? clash : st.grid.flatMap((n, i) => (n === 0 ? [i] : []))
  },
  restart: (inst, st) => ({
    grid: st.grid.map((n, i) => (n === inst.solution[i] ? n : 0)),
  }),
  local: { apply: fill, isSolved: (view, st) => complete(view, st.grid) },
}
