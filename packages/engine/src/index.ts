// Motor de regras puro: sem I/O, sem relógio real e sem Math.random.
// A lógica de jogo começa na Etapa 1 (spec, seções 3 a 5).

/** Identificador da definição de jogo, usado pelo `kit`. */
export const GAME_ID = 'who-made-the-mess'

/** Contexto de uma transição. O motor recebe o tempo, nunca o lê. */
export interface Ctx {
  /** Instante atual em ms, vindo do servidor ou de um relógio falso nos testes. */
  readonly now: number
}
