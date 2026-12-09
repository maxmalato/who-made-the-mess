// Fios: ligar cada ponta da esquerda à ponta da direita da mesma cor (regras, 6.2).
import { Rand, isInt, isRecord, param, type PuzzleDef } from '../core.ts'

export interface WiresInst {
  /** Cor de cada ponta da esquerda (de cima para baixo). */
  left: number[]
  /** Cor de cada ponta da direita. */
  right: number[]
}
export interface WiresState {
  /** Para cada ponta da esquerda, a ponta da direita ligada (ou null). */
  links: (number | null)[]
}
export interface WiresMove {
  left: number
  right: number | null
}

const correctRight = (inst: WiresInst, left: number): number =>
  inst.right.indexOf(inst.left[left] as number)

const isCorrect = (inst: WiresInst, st: WiresState, left: number): boolean => {
  const r = st.links[left]
  return r !== null && r !== undefined && inst.right[r] === inst.left[left]
}

export const wires: PuzzleDef<WiresInst, WiresInst, WiresState, WiresMove> = {
  type: 'wires',
  kind: 'client-verifiable',
  generate(_level, seed, params) {
    const pairs = param(params, 'pairs')
    const rand = new Rand(seed)
    const colors = Array.from({ length: pairs }, (_, i) => i)
    const left = rand.shuffle(colors)
    let right = rand.shuffle(colors)
    // Nunca começa com tudo alinhado em linha reta.
    while (pairs > 1 && right.every((c, i) => c === left[i])) right = rand.shuffle(colors)
    return { left, right }
  },
  view: (inst) => ({ left: [...inst.left], right: [...inst.right] }),
  initial: (inst) => ({ links: inst.left.map(() => null) }),
  parseState(inst, raw) {
    if (!isRecord(raw) || !Array.isArray(raw.links) || raw.links.length !== inst.left.length)
      return null
    const n = inst.left.length
    const links = raw.links as unknown[]
    if (!links.every((x) => x === null || isInt(x, 0, n - 1))) return null
    const used = links.filter((x) => x !== null)
    if (new Set(used).size !== used.length) return null
    return { links: links as (number | null)[] }
  },
  parseMove(raw) {
    if (!isRecord(raw) || !isInt(raw.left, 0, 99)) return null
    if (raw.right !== null && !isInt(raw.right, 0, 99)) return null
    return { left: raw.left, right: raw.right as number | null }
  },
  apply(inst, st, move) {
    const n = inst.left.length
    if (move.left >= n || (move.right !== null && move.right >= n)) return null
    // Ligar a uma ponta já usada solta a ligação anterior.
    const links = st.links.map((r) => (move.right !== null && r === move.right ? null : r))
    links[move.left] = move.right
    return { links }
  },
  isSolved: (inst, st) => inst.left.every((_, i) => isCorrect(inst, st, i)),
  progress: (inst, st) =>
    inst.left.filter((_, i) => isCorrect(inst, st, i)).length / inst.left.length,
  isMistake: (inst, _st, move) =>
    move.right !== null && inst.right[move.right] !== inst.left[move.left],
  solve(view, st) {
    return view.left.flatMap((_, i) =>
      isCorrect(view, st, i) ? [] : [{ left: i, right: correctRight(view, i) }],
    )
  },
  reveal(inst, st) {
    const i = inst.left.findIndex((_, k) => !isCorrect(inst, st, k))
    return { data: i < 0 ? null : { left: i, right: correctRight(inst, i) }, state: st }
  },
  region: (inst, st) => inst.left.flatMap((_, i) => (isCorrect(inst, st, i) ? [] : [i])),
  restart: (inst, st) => ({
    links: st.links.map((r, i) => (isCorrect(inst, st, i) ? r : null)),
  }),
  local: {
    apply: (view, st, move) => wires.apply(view, st, move),
    isSolved: (view, st) => wires.isSolved(view, st),
  },
}
