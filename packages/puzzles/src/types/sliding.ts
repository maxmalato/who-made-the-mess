// Deslizante: deslizar peças até ordenar 1, 2, 3... com o vazio no fim (regras, 6.2).
// Gerado por movimentos válidos a partir do resolvido: sempre resolvível.
import { Rand, intArray, isInt, isRecord, param, type PuzzleDef } from '../core.ts'

export interface SlidingInst {
  size: number
  /** Tabuleiro inicial; 0 é o vazio. */
  board: number[]
}
export interface SlidingState {
  board: number[]
}
export interface SlidingMove {
  /** Casa da peça que desliza para o vazio (vizinha do vazio). */
  cell: number
}

/** Limite de nós da busca: acima disso o solucionador desiste e a dica sugere recomeçar. */
export const SLIDING_NODE_BUDGET = 200_000

const solved = (size: number): number[] =>
  Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size))

function neighborsOf(size: number, cell: number): number[] {
  const r = Math.floor(cell / size)
  const c = cell % size
  const out: number[] = []
  if (r > 0) out.push(cell - size)
  if (r < size - 1) out.push(cell + size)
  if (c > 0) out.push(cell - 1)
  if (c < size - 1) out.push(cell + 1)
  return out
}

function slide(size: number, board: readonly number[], cell: number): number[] | null {
  const blank = board.indexOf(0)
  if (!neighborsOf(size, blank).includes(cell)) return null
  const out = board.slice()
  out[blank] = out[cell] as number
  out[cell] = 0
  return out
}

function manhattan(size: number, board: readonly number[]): number {
  let sum = 0
  board.forEach((tile, i) => {
    if (tile === 0) return
    const goal = tile - 1
    sum +=
      Math.abs(Math.floor(i / size) - Math.floor(goal / size)) +
      Math.abs((i % size) - (goal % size))
  })
  return sum
}

/** Caminho ótimo (IDA* com distância de Manhattan). `null` se passar do limite de nós. */
export function solveSliding(
  size: number,
  start: readonly number[],
  budget = SLIDING_NODE_BUDGET,
): number[] | null {
  const board = start.slice()
  const path: number[] = []
  let nodes = 0
  let bound = manhattan(size, board)
  const FOUND = -1
  const search = (g: number, prevBlank: number): number => {
    const h = manhattan(size, board)
    const f = g + h
    if (f > bound) return f
    if (h === 0) return FOUND
    if (++nodes > budget) return Number.POSITIVE_INFINITY
    let min = Number.POSITIVE_INFINITY
    const blank = board.indexOf(0)
    for (const cell of neighborsOf(size, blank)) {
      if (cell === prevBlank) continue
      board[blank] = board[cell] as number
      board[cell] = 0
      path.push(cell)
      const t = search(g + 1, blank)
      if (t === FOUND) return FOUND
      path.pop()
      board[cell] = board[blank] as number
      board[blank] = 0
      if (t < min) min = t
    }
    return min
  }
  for (;;) {
    const t = search(0, -1)
    if (t === FOUND) return path.slice()
    if (!Number.isFinite(t) || nodes > budget) return null
    bound = t
  }
}

export const sliding: PuzzleDef<SlidingInst, SlidingInst, SlidingState, SlidingMove> = {
  type: 'sliding',
  kind: 'client-verifiable',
  generate(_level, seed, params) {
    const size = param(params, 'size')
    const steps = param(params, 'scramble')
    const rand = new Rand(seed)
    for (;;) {
      let board = solved(size)
      let prev = -1
      for (let i = 0; i < steps; i++) {
        const blank = board.indexOf(0)
        const options = neighborsOf(size, blank).filter((c) => c !== prev)
        const cell = rand.pick(options)
        board = slide(size, board, cell) as number[]
        prev = blank
      }
      if (manhattan(size, board) > 0) return { size, board }
    }
  },
  view: (inst) => ({ size: inst.size, board: [...inst.board] }),
  initial: (inst) => ({ board: [...inst.board] }),
  parseState(inst, raw) {
    if (!isRecord(raw)) return null
    const n = inst.size * inst.size
    const board = intArray(raw.board, n, 0, n - 1)
    if (!board || new Set(board).size !== n) return null
    return { board }
  },
  parseMove: (raw) => (isRecord(raw) && isInt(raw.cell, 0, 99) ? { cell: raw.cell } : null),
  apply(inst, st, move) {
    if (move.cell >= inst.size * inst.size) return null
    const board = slide(inst.size, st.board, move.cell)
    return board ? { board } : null
  },
  isSolved: (inst, st) => st.board.every((tile, i) => tile === solved(inst.size)[i]),
  progress: (inst, st) =>
    1 - manhattan(inst.size, st.board) / Math.max(1, manhattan(inst.size, inst.board)),
  // O "erro" do Deslizante é tempo parado (telemetria do cliente), não uma jogada.
  isMistake: () => false,
  solve: (view, st) => solveSliding(view.size, st.board)?.map((cell) => ({ cell })) ?? null,
  reveal(inst, st) {
    const cell = solveSliding(inst.size, st.board)?.[0]
    return { data: cell === undefined ? { restart: true } : { cell }, state: st }
  },
  region: (inst, st) =>
    st.board.flatMap((tile, i) => (tile !== 0 && tile !== solved(inst.size)[i] ? [i] : [])),
  restart: (inst) => ({ board: [...inst.board] }),
  local: {
    apply: (view, st, move) => sliding.apply(view, st, move),
    isSolved: (view, st) => sliding.isSolved(view, st),
  },
}
