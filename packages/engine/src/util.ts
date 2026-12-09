// Utilitários puros do motor.

/** Cópia profunda de dado simples (objetos, listas e primitivos). */
export function clone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item: unknown) => clone(item)) as T
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) out[key] = clone(item)
  return out as T
}

/** Falha de programação (nunca deve acontecer com dados válidos). */
export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Invariante violada: ${message}`)
}
