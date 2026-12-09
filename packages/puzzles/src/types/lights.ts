// Luzes (apaga-tudo): tocar numa casa troca ela e as vizinhas; apagar todas (regras, 6.2).
// Gerado a partir do tabuleiro apagado com toques aleatórios: sempre resolvível.
import { Rand, boolArray, isInt, isRecord, param, type PuzzleDef } from '../core.ts'

export interface LightsInst {
  size: number
  /** Luzes acesas no início. */
  grid: boolean[]
}
export interface LightsState {
  grid: boolean[]
}
export interface LightsMove {
  cell: number
}

function press(size: number, grid: readonly boolean[], cell: number): boolean[] {
  const out = grid.slice()
  const r = Math.floor(cell / size)
  const c = cell % size
  const flip = (rr: number, cc: number): void => {
    if (rr < 0 || cc < 0 || rr >= size || cc >= size) return
    const i = rr * size + cc
    out[i] = !out[i]
  }
  flip(r, c)
  flip(r - 1, c)
  flip(r + 1, c)
  flip(r, c - 1)
  flip(r, c + 1)
  return out
}

/**
 * Menor conjunto de toques que apaga tudo (eliminação de Gauss em GF(2) e busca no espaço
 * nulo). Tabuleiros de até 5×5: no máximo 2^4 combinações para testar.
 */
export function minimalPresses(size: number, grid: readonly boolean[]): number[] | null {
  const n = size * size
  // Matriz aumentada: linha i = casa i; coluna j = toque j; última coluna = estado.
  const rows: number[][] = []
  for (let i = 0; i < n; i++) {
    const row: number[] = []
    for (let j = 0; j < n; j++)
      row.push(press(size, new Array<boolean>(n).fill(false), j)[i] ? 1 : 0)
    row.push(grid[i] ? 1 : 0)
    rows.push(row)
  }
  const pivotCol: number[] = []
  let r = 0
  for (let col = 0; col < n && r < n; col++) {
    const p = rows.findIndex((row, k) => k >= r && row[col] === 1)
    if (p < 0) continue
    ;[rows[r], rows[p]] = [rows[p] as number[], rows[r] as number[]]
    for (let k = 0; k < n; k++) {
      if (k !== r && rows[k]?.[col] === 1) {
        const target = rows[k] as number[]
        const src = rows[r] as number[]
        for (let c = col; c <= n; c++) target[c] = (target[c] as number) ^ (src[c] as number)
      }
    }
    pivotCol.push(col)
    r++
  }
  // Sem solução se sobrar linha 0 = 1.
  for (let k = r; k < n; k++) if (rows[k]?.[n] === 1) return null
  const free = Array.from({ length: n }, (_, j) => j).filter((j) => !pivotCol.includes(j))
  let best: number[] | null = null
  for (let mask = 0; mask < 1 << free.length; mask++) {
    const x = new Array<number>(n).fill(0)
    free.forEach((j, b) => (x[j] = (mask >> b) & 1))
    pivotCol.forEach((col, k) => {
      const row = rows[k] as number[]
      let v = row[n] as number
      for (const j of free) v ^= (row[j] as number) & (x[j] as number)
      x[col] = v
    })
    const presses = x.flatMap((v, j) => (v ? [j] : []))
    if (!best || presses.length < best.length) best = presses
  }
  return best
}

export const lights: PuzzleDef<LightsInst, LightsInst, LightsState, LightsMove> = {
  type: 'lights',
  kind: 'client-verifiable',
  generate(_level, seed, params) {
    const size = param(params, 'size')
    const count = param(params, 'presses')
    const rand = new Rand(seed)
    const cells = Array.from({ length: size * size }, (_, i) => i)
    for (;;) {
      let grid = new Array<boolean>(size * size).fill(false)
      for (const cell of rand.shuffle(cells).slice(0, count)) grid = press(size, grid, cell)
      if (grid.some(Boolean)) return { size, grid }
    }
  },
  view: (inst) => ({ size: inst.size, grid: [...inst.grid] }),
  initial: (inst) => ({ grid: [...inst.grid] }),
  parseState(inst, raw) {
    if (!isRecord(raw)) return null
    const grid = boolArray(raw.grid, inst.size * inst.size)
    if (!grid) return null
    // O estado precisa ser alcançável a partir do início (todo estado com solução é).
    return minimalPresses(inst.size, grid) ? { grid } : null
  },
  parseMove: (raw) => (isRecord(raw) && isInt(raw.cell, 0, 99) ? { cell: raw.cell } : null),
  apply: (inst, st, move) =>
    move.cell < inst.size * inst.size ? { grid: press(inst.size, st.grid, move.cell) } : null,
  isSolved: (_inst, st) => st.grid.every((on) => !on),
  progress(inst, st) {
    const start = minimalPresses(inst.size, inst.grid)?.length ?? 1
    const now = minimalPresses(inst.size, st.grid)?.length ?? start
    return 1 - now / Math.max(1, start)
  },
  isMistake: (inst, st, move) => !(minimalPresses(inst.size, st.grid) ?? []).includes(move.cell),
  solve: (view, st) => minimalPresses(view.size, st.grid)?.map((cell) => ({ cell })) ?? null,
  reveal(inst, st) {
    const cell = minimalPresses(inst.size, st.grid)?.[0]
    return { data: cell === undefined ? null : { cell }, state: st }
  },
  region: (_inst, st) => st.grid.flatMap((on, i) => (on ? [i] : [])),
  restart: (inst) => ({ grid: [...inst.grid] }),
  local: {
    apply: (view, st, move) => lights.apply(view, st, move),
    isSolved: (view, st) => lights.isSolved(view, st),
  },
}
