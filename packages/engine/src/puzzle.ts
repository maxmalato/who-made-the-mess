// Contrato entre o motor e os puzzles (spec, seção 6). Só tipos: o motor NÃO depende do
// pacote `puzzles`. Quem monta a partida (servidor, sandbox, simulação) injeta o registro
// em `ctx.puzzles`. Tudo o que vem do cliente chega como `unknown` e é conferido aqui.
import type { Level, PuzzleType } from './types.ts'

/** Tipos de ajuda da dica sob medida (regras, seção 6.4). */
export type HintKind = 'reminder' | 'reveal' | 'almost' | 'restart'

/** Dica pronta para o cliente. `data` depende do tipo e nunca traz a solução inteira. */
export interface Hint {
  kind: HintKind
  data: unknown
}

/** O que o cliente diz que está acontecendo (não confiável: só muda o tipo de ajuda). */
export interface PuzzleTelemetry {
  idleMs: number
  mistakes: number
  repeats: number
}

/** Parâmetros de um tipo num nível (tamanhos, quantidades), vindos dos dados. */
export type PuzzleParams = Readonly<Record<string, number>>

/** Um tipo de puzzle visto pelo motor. Instância e estado são dados JSON opacos. */
export interface PuzzleEngine {
  /** `client-verifiable`: o cliente joga e manda o estado final. `server-secret`: cada tentativa passa pelo servidor. */
  readonly kind: 'client-verifiable' | 'server-secret'
  /** Instância completa (pode ter segredo). Sempre resolvível. */
  generate(level: Level, seed: number, params: PuzzleParams): unknown
  /** Parte pública da instância (o que o cliente recebe). Nunca o segredo. */
  publicView(inst: unknown): unknown
  initial(inst: unknown): unknown
  /** Estado mandado pelo cliente: devolve um estado válido ou `null`. */
  parseState(inst: unknown, raw: unknown): unknown
  /** Uma jogada (puzzles com segredo): novo estado ou `null` se a jogada for inválida. */
  move(inst: unknown, state: unknown, raw: unknown): unknown
  isSolved(inst: unknown, state: unknown): boolean
  /** Confere um estado final vindo do cliente. Nunca lança erro. */
  verify(inst: unknown, raw: unknown): boolean
  /** Dica do tipo pedido. Pode mudar o estado (ex.: revelar um dígito do Cofre). */
  hint(inst: unknown, state: unknown, kind: HintKind): { hint: Hint; state: unknown }
  /** 0 a 1, para "está perto de resolver". */
  progress(inst: unknown, state: unknown): number
  /** A última jogada foi um erro? (para contar erros nos puzzles com segredo) */
  isMistake(inst: unknown, before: unknown, raw: unknown): boolean
}

export type PuzzleRegistry = Readonly<Record<PuzzleType, PuzzleEngine>>
