// PRNG sfc32 com semente (decidido na Etapa 0). Puro: cada chamada devolve o valor e o novo
// estado, sem efeito colateral. Nunca use Math.random no motor.
import type { RngState } from './types.ts'

/** Cria o estado do PRNG a partir de uma semente inteira de 32 bits. */
export function seedRng(seed: number): RngState {
  // Mistura a semente com splitmix32 para preencher os quatro registros.
  let s = seed >>> 0
  const next = (): number => {
    s = (s + 0x9e3779b9) >>> 0
    let z = s
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0
    return (z ^ (z >>> 16)) >>> 0
  }
  let state: RngState = [next(), next(), next(), next()]
  // Descarta os primeiros valores, como recomendado para o sfc32.
  for (let i = 0; i < 12; i++) state = nextUint32(state)[1]
  return state
}

/** Próximo inteiro sem sinal de 32 bits. */
export function nextUint32(rng: RngState): [number, RngState] {
  let [a, b, c, d] = rng
  const t = (((a + b) >>> 0) + d) >>> 0
  d = (d + 1) >>> 0
  a = b ^ (b >>> 9)
  b = (c + (c << 3)) >>> 0
  c = (c << 21) | (c >>> 11)
  c = (c + t) >>> 0
  return [t, [a >>> 0, b >>> 0, c >>> 0, d]]
}

/** Inteiro uniforme em [0, n), sem viés (rejeição). */
export function nextInt(rng: RngState, n: number): [number, RngState] {
  if (!Number.isInteger(n) || n <= 0 || n > 0x100000000) throw new RangeError('n inválido')
  const limit = Math.floor(0x100000000 / n) * n
  let state = rng
  for (;;) {
    const [value, next] = nextUint32(state)
    state = next
    if (value < limit) return [value % n, state]
  }
}

/** Embaralha uma cópia da lista (Fisher-Yates). */
export function shuffle<T>(rng: RngState, items: readonly T[]): [T[], RngState] {
  const out = items.slice()
  let state = rng
  for (let i = out.length - 1; i > 0; i--) {
    const [j, next] = nextInt(state, i + 1)
    state = next
    const tmp = out[i] as T
    out[i] = out[j] as T
    out[j] = tmp
  }
  return [out, state]
}

/**
 * Semente derivada de várias partes (ex.: partida, estação, assento, troca). Mistura com o
 * finalizador do murmur3: partes diferentes dão sementes bem diferentes.
 */
export function deriveSeed(...parts: number[]): number {
  let h = 0x811c9dc5
  for (const part of parts) {
    h = Math.imul(h ^ (part >>> 0), 0x01000193) >>> 0
    h ^= h >>> 16
    h = Math.imul(h, 0x85ebca6b) >>> 0
    h ^= h >>> 13
    h = Math.imul(h, 0xc2b2ae35) >>> 0
    h ^= h >>> 16
  }
  return h >>> 0
}
