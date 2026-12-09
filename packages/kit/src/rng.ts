// PRNG sfc32 com semente, do próprio kit (o kit não depende do motor do jogo). Puro: devolve o
// valor e o novo estado. A semente vem de quem cria a sala (no servidor, crypto.getRandomValues).
export type KitRng = readonly [number, number, number, number]

export function seedKitRng(seed: number): KitRng {
  let s = seed >>> 0
  const next = (): number => {
    s = (s + 0x9e3779b9) >>> 0
    let z = s
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0
    return (z ^ (z >>> 16)) >>> 0
  }
  let state: KitRng = [next(), next(), next(), next()]
  for (let i = 0; i < 12; i++) state = nextKitUint32(state)[1]
  return state
}

export function nextKitUint32(rng: KitRng): [number, KitRng] {
  let [a, b, c, d] = rng
  const t = (((a + b) >>> 0) + d) >>> 0
  d = (d + 1) >>> 0
  a = b ^ (b >>> 9)
  b = (c + (c << 3)) >>> 0
  c = (c << 21) | (c >>> 11)
  c = (c + t) >>> 0
  return [t, [a >>> 0, b >>> 0, c >>> 0, d]]
}

/** Inteiro uniforme em [0, n), sem viés. */
export function nextKitInt(rng: KitRng, n: number): [number, KitRng] {
  if (!Number.isInteger(n) || n <= 0 || n > 0x100000000) throw new RangeError('n inválido')
  const limit = Math.floor(0x100000000 / n) * n
  let state = rng
  for (;;) {
    const [value, next] = nextKitUint32(state)
    state = next
    if (value < limit) return [value % n, state]
  }
}
