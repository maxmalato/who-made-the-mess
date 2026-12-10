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
export const SLIDING_NODE_BUDGET = 50_000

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

/**
 * O tabuleiro pode chegar ao resolvido? Cada jogada troca o vazio com uma peça (muda a paridade
 * da permutação) e anda o vazio uma casa: só tem solução se as duas paridades baterem.
 */
export function slidingSolvable(size: number, board: readonly number[]): boolean {
  const n = size * size
  // Posição final de cada valor: a peça k vai para k - 1; o vazio, para a última casa.
  const goal = board.map((tile) => (tile === 0 ? n - 1 : tile - 1))
  let swaps = 0
  const seen = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (seen[i]) continue
    let length = 0
    for (let j = i; !seen[j]; j = goal[j] as number) {
      seen[j] = 1
      length++
    }
    swaps += length - 1
  }
  const blank = board.indexOf(0)
  const distance = size - 1 - Math.floor(blank / size) + (size - 1 - (blank % size))
  return swaps % 2 === distance % 2
}

/**
 * Caminho ótimo (IDA* com distância de Manhattan, atualizada a cada passo). `null` se passar do
 * limite de nós ou se o tabuleiro não tiver solução.
 */
export function solveSliding(
  size: number,
  start: readonly number[],
  budget = SLIDING_NODE_BUDGET,
): number[] | null {
  if (!slidingSolvable(size, start)) return null
  const board = start.slice()
  const neighbors = Array.from({ length: size * size }, (_, cell) => neighborsOf(size, cell))
  // Distância de cada peça a cada casa, calculada uma vez.
  const dist = (tile: number, cell: number): number => {
    const goal = tile - 1
    return (
      Math.abs(Math.floor(cell / size) - Math.floor(goal / size)) +
      Math.abs((cell % size) - (goal % size))
    )
  }
  const path: number[] = []
  let nodes = 0
  const h0 = manhattan(size, board)
  let bound = h0
  const FOUND = -1
  const search = (g: number, h: number, blank: number, prevBlank: number): number => {
    const f = g + h
    if (f > bound) return f
    if (h === 0) return FOUND
    if (++nodes > budget) return Number.POSITIVE_INFINITY
    let min = Number.POSITIVE_INFINITY
    for (const cell of neighbors[blank] as number[]) {
      if (cell === prevBlank) continue
      const tile = board[cell] as number
      const nextH = h - dist(tile, cell) + dist(tile, blank)
      board[blank] = tile
      board[cell] = 0
      path.push(cell)
      const t = search(g + 1, nextH, cell, blank)
      if (t === FOUND) return FOUND
      path.pop()
      board[cell] = tile
      board[blank] = 0
      if (t < min) min = t
    }
    return min
  }
  for (;;) {
    const t = search(0, h0, board.indexOf(0), -1)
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
    // Só tabuleiros que as jogadas de verdade alcançam (os outros não têm solução).
    return slidingSolvable(inst.size, board) ? { board } : null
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
