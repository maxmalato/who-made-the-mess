// Núcleo comum dos puzzles (spec, seção 6): interface tipada, sorteio com semente,
// conferência de entrada não confiável e montagem da dica. Tudo puro.
import {
  nextInt,
  seedRng,
  type Hint,
  type HintKind,
  type Level,
  type PuzzleEngine,
  type PuzzleParams,
  type PuzzleType,
  type RngState,
} from '@who-made-the-mess/engine'

/** Dependências de dados de alguns tipos (Palavras usa a lista curada do `content`). */
export interface PuzzleDeps {
  /** Palavras por número de letras, em maiúsculas, sem acento. */
  words: Readonly<Record<string, readonly string[]>>
}

/**
 * Um tipo de puzzle. `Inst` é a instância completa (pode ter segredo), `View` o que o cliente
 * recebe, `St` o estado e `Move` uma jogada.
 */
export interface PuzzleDef<Inst, View, St, Move> {
  readonly type: PuzzleType
  readonly kind: 'client-verifiable' | 'server-secret'
  generate(level: Level, seed: number, params: PuzzleParams, deps: PuzzleDeps): Inst
  view(inst: Inst): View
  initial(inst: Inst): St
  /** Estado vindo do cliente. `null` se não for válido para esta instância. */
  parseState(inst: Inst, raw: unknown): St | null
  /** Jogada vinda do cliente. `null` se não tiver a forma certa. */
  parseMove(raw: unknown): Move | null
  /** Aplica uma jogada. `null` se a jogada não vale neste estado. */
  apply(inst: Inst, st: St, move: Move): St | null
  isSolved(inst: Inst, st: St): boolean
  progress(inst: Inst, st: St): number
  isMistake(inst: Inst, st: St, move: Move): boolean
  /**
   * Próximas jogadas a partir só da parte pública (usado pelos bots e pelas dicas).
   * Nos tipos com segredo, devolve só a próxima tentativa coerente com o que já se sabe.
   * `null` se o solucionador desistir (limite de busca).
   */
  solve(view: View, st: St): Move[] | null
  /** Ajuda "revela um acerto": dados da dica e o estado (que pode guardar a revelação). */
  reveal(inst: Inst, st: St): { data: unknown; state: St }
  /** Região a destacar na ajuda "lembra a regra" (índices de casas ou posições). */
  region(inst: Inst, st: St): number[]
  /** Um "ponto bom" para recomeçar. */
  restart(inst: Inst, st: St): St
  /**
   * Tipos jogados no cliente: jogar e conferir só com a parte pública (tela e bots).
   * `null` nos tipos com segredo (cada tentativa vai ao servidor).
   */
  readonly local: {
    apply(view: View, st: St, move: Move): St | null
    isSolved(view: View, st: St): boolean
  } | null
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- registro heterogêneo
export type AnyPuzzleDef = PuzzleDef<any, any, any, any>

/** Sorteio com semente (sfc32 do motor). Nunca Math.random. */
export class Rand {
  private state: RngState

  constructor(seed: number) {
    this.state = seedRng(seed)
  }

  int(n: number): number {
    const [value, next] = nextInt(this.state, n)
    this.state = next
    return value
  }

  pick<T>(items: readonly T[]): T {
    return items[this.int(items.length)] as T
  }

  shuffle<T>(items: readonly T[]): T[] {
    const out = items.slice()
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(i + 1)
      const tmp = out[i] as T
      out[i] = out[j] as T
      out[j] = tmp
    }
    return out
  }
}

/** Parâmetro inteiro obrigatório (os dados já foram validados pelo `content`). */
export function param(params: PuzzleParams, name: string): number {
  const value = params[name]
  if (value === undefined || !Number.isInteger(value)) {
    throw new Error(`Parâmetro de puzzle ausente: ${name}`)
  }
  return value
}

// ---------- Conferência de entrada não confiável ----------

export function isRecord(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw)
}

export function isInt(raw: unknown, min: number, max: number): raw is number {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= min && raw <= max
}

export function intArray(raw: unknown, length: number, min: number, max: number): number[] | null {
  if (!Array.isArray(raw) || raw.length !== length) return null
  return raw.every((x) => isInt(x, min, max)) ? (raw as number[]).slice() : null
}

export function boolArray(raw: unknown, length: number): boolean[] | null {
  if (!Array.isArray(raw) || raw.length !== length) return null
  return raw.every((x) => typeof x === 'boolean') ? (raw as boolean[]).slice() : null
}

export const clamp01 = (x: number): number => Math.max(0, Math.min(1, x))

// ---------- Adaptador para o motor ----------

function hintFor<I, V, S, M>(
  def: PuzzleDef<I, V, S, M>,
  inst: I,
  st: S,
  kind: HintKind,
): { hint: Hint; state: S } {
  switch (kind) {
    case 'reveal': {
      const r = def.reveal(inst, st)
      return { hint: { kind, data: r.data }, state: r.state }
    }
    case 'reminder':
      return { hint: { kind, data: { cells: def.region(inst, st) } }, state: st }
    case 'almost':
      return { hint: { kind, data: null }, state: st }
    case 'restart':
      return { hint: { kind, data: { state: def.restart(inst, st) } }, state: st }
  }
}

/**
 * Converte um tipo tipado no contrato do motor (dados opacos). Nada que venha do cliente
 * derruba o servidor: entradas inválidas viram `null`/`false`.
 */
export function toEngine<I, V, S, M>(def: PuzzleDef<I, V, S, M>, deps: PuzzleDeps): PuzzleEngine {
  const safe = <T>(fn: () => T, fallback: T): T => {
    try {
      return fn()
    } catch {
      return fallback
    }
  }
  return {
    kind: def.kind,
    generate: (level, seed, params) => def.generate(level, seed, params, deps),
    publicView: (inst) => def.view(inst as I),
    initial: (inst) => def.initial(inst as I),
    parseState: (inst, raw) => safe(() => def.parseState(inst as I, raw), null),
    move: (inst, state, raw) =>
      safe(() => {
        const move = def.parseMove(raw)
        return move === null ? null : def.apply(inst as I, state as S, move)
      }, null),
    isSolved: (inst, state) => def.isSolved(inst as I, state as S),
    verify: (inst, raw) =>
      safe(() => {
        if (def.kind === 'server-secret') return false
        const st = def.parseState(inst as I, raw)
        return st !== null && def.isSolved(inst as I, st)
      }, false),
    hint: (inst, state, kind) => hintFor(def, inst as I, state as S, kind),
    progress: (inst, state) => clamp01(def.progress(inst as I, state as S)),
    isMistake: (inst, before, raw) =>
      safe(() => {
        const move = def.parseMove(raw)
        return move !== null && def.isMistake(inst as I, before as S, move)
      }, false),
  }
}
