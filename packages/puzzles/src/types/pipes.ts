// Encanamento: girar peças até a água ir da entrada (esquerda) à saída (direita) (regras, 6.2).
// Gerado a partir de um caminho aleatório; depois as peças são giradas ao acaso.
import { Rand, intArray, isInt, isRecord, param, type PuzzleDef } from '../core.ts'

// Aberturas: Norte 1, Leste 2, Sul 4, Oeste 8.
const N = 1
const E = 2
const S = 4
const W = 8
const DIRS = [N, E, S, W] as const
const OPPOSITE: Record<number, number> = { [N]: S, [E]: W, [S]: N, [W]: E }
/** Formas base: reta (N-S), curva (N-L) e tê (N-L-S). */
export const SHAPES = { straight: N | S, elbow: N | E, tee: N | E | S } as const

/** Gira uma forma `turns` vezes no sentido horário. */
export function rotate(mask: number, turns: number): number {
  let m = mask
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15
  return m
}

export interface PipesView {
  size: number
  /** Forma base de cada casa (antes de girar). */
  shapes: number[]
  /** Linha da entrada (borda esquerda) e da saída (borda direita). */
  source: number
  sink: number
}
export interface PipesInst extends PipesView {
  /** Giro inicial de cada casa. */
  start: number[]
  /** Caminho da solução gerada (casas em ordem) e o giro certo de cada uma. */
  path: number[]
  turns: number[]
}
export interface PipesState {
  rot: number[]
}
export interface PipesMove {
  cell: number
}

function step(size: number, cell: number, dir: number): number | null {
  const r = Math.floor(cell / size)
  const c = cell % size
  if (dir === N) return r > 0 ? cell - size : null
  if (dir === S) return r < size - 1 ? cell + size : null
  if (dir === W) return c > 0 ? cell - 1 : null
  return c < size - 1 ? cell + 1 : null
}

const openings = (view: PipesView, st: PipesState, cell: number): number =>
  rotate(view.shapes[cell] as number, st.rot[cell] as number)

/** Gira a casa uma vez no sentido horário. */
function turnCell(view: PipesView, st: PipesState, move: PipesMove): PipesState | null {
  if (move.cell >= view.size * view.size) return null
  const rot = st.rot.slice()
  rot[move.cell] = ((rot[move.cell] as number) + 1) % 4
  return { rot }
}

/** A água chega da entrada até a saída? */
function connected(view: PipesView, st: PipesState): boolean {
  const { size } = view
  const start = view.source * size
  if (!(openings(view, st, start) & W)) return false
  const goal = view.sink * size + size - 1
  const seen = new Set([start])
  const queue = [start]
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head] as number
    const open = openings(view, st, cell)
    if (cell === goal && open & E) return true
    for (const dir of DIRS) {
      if (!(open & dir)) continue
      const next = step(size, cell, dir)
      if (next === null || seen.has(next)) continue
      if (!(openings(view, st, next) & (OPPOSITE[dir] as number))) continue
      seen.add(next)
      queue.push(next)
    }
  }
  return false
}

/** Giros (0 a 3) de uma forma que tem as duas aberturas pedidas. */
const turnsWith = (shape: number, need: number): number[] =>
  [0, 1, 2, 3].filter((t) => (rotate(shape, t) & need) === need)

/** Cliques (no sentido horário) para ir do giro atual a um giro alvo. */
const clicks = (from: number, to: number): number => (((to - from) % 4) + 4) % 4

/**
 * Giros pedidos, já em ordem de menos cliques a partir do giro atual (tabela calculada uma vez:
 * a busca consulta isto em cada nó). Índice: forma (0-15), aberturas (0-15), giro atual (0-3).
 */
const TURNS_BY_CLICKS: readonly (readonly number[])[] = Array.from(
  { length: 16 * 16 * 4 },
  (_, i) => {
    const shape = i >> 6
    const need = (i >> 2) & 15
    const current = i & 3
    return turnsWith(shape, need).sort((a, b) => clicks(current, a) - clicks(current, b))
  },
)
const turnsByClicks = (shape: number, need: number, current: number): readonly number[] =>
  TURNS_BY_CLICKS[(shape << 6) | (need << 2) | current] as readonly number[]

/** Vizinhos de cada casa num tabuleiro `size` × `size` (calculado uma vez por tamanho). */
const NEIGHBORS = new Map<number, readonly (readonly number[])[]>()
function neighborsTable(size: number): readonly (readonly number[])[] {
  let table = NEIGHBORS.get(size)
  if (!table) {
    table = Array.from({ length: size * size }, (_, cell) =>
      DIRS.map((dir) => step(size, cell, dir)).filter((next) => next !== null),
    )
    NEIGHBORS.set(size, table)
  }
  return table
}

/** Ordem das saídas: primeiro para a coluna da saída (leste), depois norte/sul, oeste por último. */
const EXIT_ORDER = [E, N, S, W] as const

/**
 * A saída ainda é alcançável a partir de `from` sem passar por casas já usadas? `used` marca as
 * casas do caminho atual; `seen` é um rascunho do mesmo tamanho, reaproveitado entre chamadas.
 */
function canReach(
  neighbors: readonly (readonly number[])[],
  from: number,
  goal: number,
  used: Uint8Array,
  seen: Uint32Array,
  mark: number,
): boolean {
  seen[from] = mark
  const stack = [from]
  while (stack.length > 0) {
    const cell = stack.pop() as number
    if (cell === goal) return true
    for (const next of neighbors[cell] as readonly number[]) {
      if (used[next] === 0 && seen[next] !== mark) {
        seen[next] = mark
        stack.push(next)
      }
    }
  }
  return false
}

/**
 * Solucionador só com a parte pública: busca o caminho com menos cliques (profundidade com
 * poda: custo e "a saída ainda é alcançável"). Tenta primeiro ir para leste e girar menos,
 * então acha logo uma solução e depois só melhora. `null` se nenhuma couber no limite.
 */
export function solvePipes(
  view: PipesView,
  st: PipesState,
  budget = 200_000,
  firstFound = false,
): PipesMove[] | null {
  const { size } = view
  const start = view.source * size
  const goal = view.sink * size + size - 1
  let best: { cost: number; plan: [number, number][] } | null = null
  let nodes = 0
  const neighbors = neighborsTable(size)
  const visited = new Uint8Array(size * size)
  const seen = new Uint32Array(size * size)
  let mark = 0
  const plan: [number, number][] = []
  const dfs = (cell: number, entry: number, cost: number): void => {
    if (++nodes > budget || (firstFound && best)) return
    if (best && cost >= best.cost) return
    const shape = view.shapes[cell] as number
    const current = st.rot[cell] as number
    visited[cell] = 1
    for (const exit of EXIT_ORDER) {
      if (exit === entry) continue
      const atGoal = cell === goal && exit === E
      const next = atGoal ? null : step(size, cell, exit)
      if (!atGoal && (next === null || visited[next] === 1)) continue
      if (next !== null && !canReach(neighbors, next, goal, visited, seen, ++mark)) continue
      for (const t of turnsByClicks(shape, entry | exit, current)) {
        const c = cost + clicks(current, t)
        if (best && c >= best.cost) continue
        plan.push([cell, t])
        if (atGoal) best = { cost: c, plan: plan.slice() }
        else dfs(next as number, OPPOSITE[exit] as number, c)
        plan.pop()
      }
    }
    visited[cell] = 0
  }
  dfs(start, W, 0)
  if (!best) return null
  const found: { cost: number; plan: [number, number][] } = best
  return found.plan.flatMap(([cell, t]) =>
    Array.from({ length: clicks(st.rot[cell] as number, t) }, () => ({ cell })),
  )
}

/** Caminho aleatório sem repetir casa, da entrada até a última coluna. */
function randomPath(rand: Rand, size: number, source: number): number[] {
  const path: number[] = []
  const seen = new Set<number>()
  const dfs = (cell: number): boolean => {
    path.push(cell)
    seen.add(cell)
    if (cell % size === size - 1 && rand.int(3) > 0) return true
    for (const dir of rand.shuffle(DIRS)) {
      const next = step(size, cell, dir)
      if (next !== null && !seen.has(next) && dfs(next)) return true
    }
    if (cell % size === size - 1) return true
    path.pop()
    seen.delete(cell)
    return false
  }
  dfs(source * size)
  return path
}

/** Busca máxima aceita na geração: acima disso o desenho é descartado (custo de CPU limitado). */
export const PIPES_GENERATE_BUDGET = 20_000

export const pipes: PuzzleDef<PipesInst, PipesView, PipesState, PipesMove> = {
  type: 'pipes',
  kind: 'client-verifiable',
  generate(_level, seed, params) {
    const size = param(params, 'size')
    const rand = new Rand(seed)
    for (;;) {
      const inst = drawPipes(rand, size)
      // Só vale desenho que o solucionador público resolve com pouca busca (bots e CPU).
      if (solvePipes(inst, { rot: inst.start }, PIPES_GENERATE_BUDGET, true) !== null) return inst
    }
  },
  view: (inst) => ({
    size: inst.size,
    shapes: [...inst.shapes],
    source: inst.source,
    sink: inst.sink,
  }),
  initial: (inst) => ({ rot: [...inst.start] }),
  parseState(inst, raw) {
    if (!isRecord(raw)) return null
    const rot = intArray(raw.rot, inst.size * inst.size, 0, 3)
    return rot ? { rot } : null
  },
  parseMove: (raw) => (isRecord(raw) && isInt(raw.cell, 0, 99) ? { cell: raw.cell } : null),
  apply: (inst, st, move) => turnCell(inst, st, move),
  isSolved: (inst, st) => connected(inst, st),
  progress(inst, st) {
    if (connected(inst, st)) return 1
    const ok = inst.path.filter((cell, i) => pathCellOk(inst, st, cell, i)).length
    return ok / inst.path.length
  },
  isMistake(inst, st, move) {
    const i = inst.path.indexOf(move.cell)
    return i >= 0 && pathCellOk(inst, st, move.cell, i)
  },
  solve: (view, st) => solvePipes(view, st),
  reveal(inst, st) {
    const i = inst.path.findIndex((cell, k) => !pathCellOk(inst, st, cell, k))
    if (i < 0) return { data: null, state: st }
    const cell = inst.path[i] as number
    return {
      data: { cell, turns: clicks(st.rot[cell] as number, inst.turns[i] as number) },
      state: st,
    }
  },
  region: (inst) => [inst.source * inst.size, inst.sink * inst.size + inst.size - 1],
  restart: (inst) => ({ rot: [...inst.start] }),
  local: { apply: turnCell, isSolved: connected },
}

/** Um desenho: caminho aleatório, formas em volta e giros iniciais que não ligam a água. */
function drawPipes(rand: Rand, size: number): PipesInst {
  const source = rand.int(size)
  const path = randomPath(rand, size, source)
  const last = path[path.length - 1] as number
  const sink = Math.floor(last / size)
  const shapes: number[] = []
  const turns: number[] = []
  for (let cell = 0; cell < size * size; cell++) {
    shapes.push(rand.pick([SHAPES.straight, SHAPES.elbow, SHAPES.tee]))
  }
  path.forEach((cell, i) => {
    const prev = path[i - 1]
    const next = path[i + 1]
    const dirTo = (to: number): number => DIRS.find((d) => step(size, cell, d) === to) as number
    const entry = prev === undefined ? W : dirTo(prev)
    const exit = next === undefined ? E : dirTo(next)
    const shape = entry === OPPOSITE[exit] ? SHAPES.straight : SHAPES.elbow
    shapes[cell] = shape
    turns.push(turnsWith(shape, entry | exit)[0] as number)
  })
  for (;;) {
    const start = shapes.map(() => rand.int(4))
    const inst: PipesInst = { size, shapes, source, sink, start, path, turns }
    if (!connected(inst, { rot: start })) return inst
  }
}

/** A casa `cell` (posição `i` do caminho gerado) já tem as aberturas certas? */
function pathCellOk(inst: PipesInst, st: PipesState, cell: number, i: number): boolean {
  const want = rotate(inst.shapes[cell] as number, inst.turns[i] as number)
  return openings(inst, st, cell) === want
}
