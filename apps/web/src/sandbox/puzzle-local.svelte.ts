// Estado local dos puzzles jogados no celular, por estação e troca. Fica fora do componente
// para sobreviver à reunião, à troca de aba e a sair e voltar (regras, 6.3). O servidor
// guarda o progresso ao sair; isto só evita mandar uma mensagem a cada toque.
export const localStates: Record<string, unknown> = $state({})

/** Telemetria da dica (regras, 6.4): só muda o tipo de ajuda; não é confiável. */
export interface Telemetry {
  lastMoveAt: number
  mistakes: number
  repeats: number
  history: string[]
}

// Não precisa ser reativo: o painel relê a cada tique do relógio.
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- ver acima
export const telemetry = new Map<string, Telemetry>()

export function telemetryFor(key: string, now: number): Telemetry {
  let t = telemetry.get(key)
  if (!t) {
    t = { lastMoveAt: now, mistakes: 0, repeats: 0, history: [] }
    telemetry.set(key, t)
  }
  return t
}

/** Registra uma jogada: repetir a mesma (ou desfazer e refazer) conta como laço. */
export function recordMove(t: Telemetry, move: unknown, now: number): void {
  const text = JSON.stringify(move)
  const h = t.history
  t.repeats = text === h.at(-1) || text === h.at(-2) ? t.repeats + 1 : 0
  h.push(text)
  if (h.length > 4) h.shift()
  t.lastMoveAt = now
}
