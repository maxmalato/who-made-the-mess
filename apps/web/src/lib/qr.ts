// Gerador de QR Code próprio (ISO/IEC 18004), sem dependência: só o necessário para o
// endereço de entrada da sala. Modo byte (UTF-8), versões 1 a 10, nível de correção L, M, Q
// ou H, máscara escolhida pela menor penalidade (ou fixa, nos testes).
// Saída: matriz de módulos (`true` = escuro), sem a zona de silêncio.

export type QrLevel = 'L' | 'M' | 'Q' | 'H'

const MAX_VERSION = 10
const LEVEL_INDEX: Record<QrLevel, number> = { L: 0, M: 1, Q: 2, H: 3 }
/** Bits do nível no formato (não segue a ordem L, M, Q, H). */
const LEVEL_BITS: Record<QrLevel, number> = { L: 1, M: 0, Q: 3, H: 2 }

// Tabela 9 da norma, versões 1 a 10 (índice 0 sem uso). Por nível L, M, Q, H.
const EC_PER_BLOCK = [
  [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
  [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
  [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24],
  [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28],
] as const
const BLOCKS = [
  [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
  [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
  [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8],
  [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8],
] as const

const at = <T>(list: readonly T[], i: number): T => list[i] as T

/** Módulos que guardam dados e correção (tudo menos os padrões fixos e o formato). */
function rawModules(version: number): number {
  let n = (16 * version + 128) * version + 64
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2
    n -= (25 * align - 10) * align - 55
    if (version >= 7) n -= 36
  }
  return n
}

function dataCapacity(version: number, level: QrLevel): number {
  const l = LEVEL_INDEX[level]
  const ec = at(at(EC_PER_BLOCK, l), version) * at(at(BLOCKS, l), version)
  return Math.floor(rawModules(version) / 8) - ec
}

// ---------- Reed-Solomon em GF(256), polinômio 0x11D ----------

function gfMul(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z & 0xff
}

function rsDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0)
  result[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(at(result, j), root) ^ (j + 1 < degree ? at(result, j + 1) : 0)
    }
    root = gfMul(root, 0x02)
  }
  return result
}

function rsRemainder(data: readonly number[], divisor: readonly number[]): number[] {
  const result = new Array<number>(divisor.length).fill(0)
  for (const b of data) {
    const factor = b ^ (result.shift() as number)
    result.push(0)
    divisor.forEach((d, i) => (result[i] = at(result, i) ^ gfMul(d, factor)))
  }
  return result
}

// ---------- Codificação dos dados ----------

function utf8(text: string): number[] {
  return Array.from(new TextEncoder().encode(text))
}

function dataCodewords(bytes: readonly number[], version: number, level: QrLevel): number[] {
  const bits: number[] = []
  const put = (value: number, length: number): void => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  put(0b0100, 4) // modo byte
  put(bytes.length, version < 10 ? 8 : 16)
  for (const b of bytes) put(b, 8)
  const capacityBits = dataCapacity(version, level) * 8
  put(0, Math.min(4, capacityBits - bits.length)) // terminador
  put(0, (8 - (bits.length % 8)) % 8)
  const words: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    words.push(bits.slice(i, i + 8).reduce((acc, bit) => (acc << 1) | bit, 0))
  }
  for (let pad = 0xec; words.length < capacityBits / 8; pad ^= 0xec ^ 0x11) words.push(pad)
  return words
}

/** Divide em blocos, calcula a correção de cada um e intercala (seção 7.6 da norma). */
function interleave(data: readonly number[], version: number, level: QrLevel): number[] {
  const l = LEVEL_INDEX[level]
  const blocks = at(at(BLOCKS, l), version)
  const ecLen = at(at(EC_PER_BLOCK, l), version)
  const rawWords = Math.floor(rawModules(version) / 8)
  const shortBlocks = blocks - (rawWords % blocks)
  const shortLen = Math.floor(rawWords / blocks)
  const divisor = rsDivisor(ecLen)
  const parts: number[][] = []
  for (let i = 0, k = 0; i < blocks; i++) {
    const len = shortLen - ecLen + (i < shortBlocks ? 0 : 1)
    const dat = data.slice(k, k + len)
    k += len
    const block = [...dat, ...rsRemainder(dat, divisor)]
    if (i < shortBlocks) block.splice(shortLen - ecLen, 0, -1) // vaga dos blocos curtos
    parts.push(block)
  }
  const result: number[] = []
  for (let i = 0; i < at(parts, 0).length; i++) {
    for (const part of parts) if (at(part, i) !== -1) result.push(at(part, i))
  }
  return result
}

// ---------- Matriz ----------

function alignmentPositions(version: number): number[] {
  if (version === 1) return []
  const count = Math.floor(version / 7) + 2
  const step = Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2
  const result = [6]
  for (let pos = version * 4 + 10; result.length < count; pos -= step) result.splice(1, 0, pos)
  return result
}

/** BCH: `value` seguido do resto da divisão pelo gerador (formato e versão). */
function bch(value: number, generator: number, length: number): number {
  const top = Math.floor(Math.log2(generator))
  let rem = value << top
  for (let i = length - 1; i >= top; i--) if ((rem >>> i) & 1) rem ^= generator << (i - top)
  return (value << top) | rem
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

class Grid {
  readonly version: number
  readonly size: number
  readonly dark: boolean[][]
  readonly fixed: boolean[][]

  constructor(version: number) {
    this.version = version
    this.size = version * 4 + 17
    this.dark = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false))
    this.fixed = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false))
    this.functionPatterns()
  }

  set(x: number, y: number, dark: boolean): void {
    ;(this.dark[y] as boolean[])[x] = dark
    ;(this.fixed[y] as boolean[])[x] = true
  }

  private functionPatterns(): void {
    const n = this.size
    for (let i = 0; i < n; i++) {
      this.set(6, i, i % 2 === 0)
      this.set(i, 6, i % 2 === 0)
    }
    // Localizadores com a borda clara em volta.
    for (const [cx, cy] of [
      [3, 3],
      [n - 4, 3],
      [3, n - 4],
    ] as const) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx
          const y = cy + dy
          if (x < 0 || y < 0 || x >= n || y >= n) continue
          const d = Math.max(Math.abs(dx), Math.abs(dy))
          this.set(x, y, d !== 2 && d !== 4)
        }
      }
    }
    // Alinhamento.
    const pos = alignmentPositions(this.version)
    pos.forEach((ay, i) =>
      pos.forEach((ax, j) => {
        const corner =
          (i === 0 && j === 0) ||
          (i === 0 && j === pos.length - 1) ||
          (i === pos.length - 1 && j === 0)
        if (corner) return
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++)
            this.set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
        }
      }),
    )
    this.format(0) // reserva as áreas do formato (desenhadas de novo depois da máscara)
    this.versionInfo()
  }

  /** Formato: nível e máscara, com BCH (gerador 0x537) e a máscara fixa 0x5412. */
  format(bits: number): void {
    const n = this.size
    const bit = (i: number): boolean => ((bits >>> i) & 1) !== 0
    for (let i = 0; i <= 5; i++) this.set(8, i, bit(i))
    this.set(8, 7, bit(6))
    this.set(8, 8, bit(7))
    this.set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) this.set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) this.set(n - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) this.set(8, n - 15 + i, bit(i))
    this.set(8, n - 8, true) // módulo escuro fixo
  }

  /** Versão (7 em diante): BCH com o gerador 0x1F25. */
  private versionInfo(): void {
    if (this.version < 7) return
    const bits = bch(this.version, 0x1f25, 18)
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) !== 0
      const a = this.size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      this.set(a, b, dark)
      this.set(b, a, dark)
    }
  }

  /** Coloca os bits em zigue-zague, de baixo para cima, em colunas duplas da direita. */
  place(words: readonly number[]): void {
    const n = this.size
    let i = 0
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5
      for (let vert = 0; vert < n; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j
          const upward = ((right + 1) & 2) === 0
          const y = upward ? n - 1 - vert : vert
          if ((this.fixed[y] as boolean[])[x] || i >= words.length * 8) continue
          ;(this.dark[y] as boolean[])[x] = ((at(words, i >>> 3) >>> (7 - (i & 7))) & 1) !== 0
          i++
        }
      }
    }
  }

  applyMask(mask: number): void {
    const fn = MASKS[mask] as (x: number, y: number) => boolean
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (!(this.fixed[y] as boolean[])[x] && fn(x, y)) {
          ;(this.dark[y] as boolean[])[x] = !(this.dark[y] as boolean[])[x]
        }
      }
    }
  }
}

/** Penalidade da norma (seção 7.8.3): linhas iguais, blocos 2×2, falsos localizadores, equilíbrio. */
export function penalty(m: readonly (readonly boolean[])[]): number {
  const n = m.length
  const cell = (x: number, y: number): boolean => at(at(m, y), x)
  let score = 0
  const line = (get: (i: number) => boolean): void => {
    let run = 1
    for (let i = 1; i <= n; i++) {
      if (i < n && get(i) === get(i - 1)) run++
      else {
        if (run >= 5) score += run - 2
        run = 1
      }
    }
    // 1:1:3:1:1 com 4 claros de um lado (dentro da matriz ou na zona de silêncio).
    const v = (i: number): boolean => (i >= 0 && i < n ? get(i) : false)
    for (let i = -4; i < n; i++) {
      const core = v(i) && !v(i + 1) && v(i + 2) && v(i + 3) && v(i + 4) && !v(i + 5) && v(i + 6)
      if (!core) continue
      const before = !v(i - 1) && !v(i - 2) && !v(i - 3) && !v(i - 4)
      const after = !v(i + 7) && !v(i + 8) && !v(i + 9) && !v(i + 10)
      if (before || after) score += 40
    }
  }
  for (let y = 0; y < n; y++) line((x) => cell(x, y))
  for (let x = 0; x < n; x++) line((y) => cell(x, y))
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const c = cell(x, y)
      if (c === cell(x + 1, y) && c === cell(x, y + 1) && c === cell(x + 1, y + 1)) score += 3
    }
  }
  let dark = 0
  for (const row of m) for (const c of row) if (c) dark++
  const k = Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1
  return score + k * 10
}

export interface QrOptions {
  level?: QrLevel
  /** Máscara fixa (0 a 7). Sem ela, vale a de menor penalidade. */
  mask?: number
  /** Versão mínima (a menor que couber, a partir dela). */
  minVersion?: number
}

export interface QrCode {
  version: number
  level: QrLevel
  mask: number
  /** `modules[y][x]`: `true` é escuro. */
  modules: boolean[][]
}

export function encodeQr(text: string, opts: QrOptions = {}): QrCode {
  const level = opts.level ?? 'M'
  const bytes = utf8(text)
  let version = Math.max(1, opts.minVersion ?? 1)
  const fits = (v: number): boolean =>
    4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= dataCapacity(v, level) * 8
  while (version <= MAX_VERSION && !fits(version)) version++
  if (version > MAX_VERSION) throw new RangeError('texto longo demais para o QR')

  const words = interleave(dataCodewords(bytes, version, level), version, level)
  const build = (mask: number): Grid => {
    const g = new Grid(version)
    g.place(words)
    g.applyMask(mask)
    g.format(bch((LEVEL_BITS[level] << 3) | mask, 0x537, 15) ^ 0x5412)
    return g
  }
  let mask = opts.mask ?? -1
  if (mask < 0) {
    let best = Number.POSITIVE_INFINITY
    for (let k = 0; k < 8; k++) {
      const p = penalty(build(k).dark)
      if (p < best) {
        best = p
        mask = k
      }
    }
  }
  return { version, level, mask, modules: build(mask).dark }
}
