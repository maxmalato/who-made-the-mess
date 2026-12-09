// Utilitários puros do motor.
import type { GameState } from './types.ts'

/** Cópia profunda de dado simples (objetos, listas e primitivos). */
export function clone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item: unknown) => clone(item)) as T
  const src = value as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(src)) out[key] = clone(src[key])
  return out as T
}

/**
 * Cópia do estado para uma transição. Divide (sem copiar) o que nunca muda depois de criado:
 * regras, mapa e, em cada puzzle, a instância e a parte pública. O resto é copiado fundo.
 * Motivo: copiar tudo a cada ação era o maior custo da simulação em lote (Etapa 4).
 */
export function cloneState(state: GameState): GameState {
  const { rules, map, players, ...rest } = state
  const out = clone(rest) as Omit<GameState, 'rules' | 'map' | 'players'>
  const copied: GameState['players'] = {}
  for (const [seat, player] of Object.entries(players)) {
    const { tasks, ...p } = player
    copied[seat] = {
      ...clone(p),
      tasks: tasks.map(({ puzzle, ...task }) => ({
        ...clone(task),
        puzzle: puzzle && {
          ...clone({ ...puzzle, inst: null, view: null }),
          inst: puzzle.inst,
          view: puzzle.view,
        },
      })),
    }
  }
  return { ...out, rules, map, players: copied }
}

/** Falha de programação (nunca deve acontecer com dados válidos). */
export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Invariante violada: ${message}`)
}
