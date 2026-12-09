import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { encodeQr, type QrLevel } from '../src/lib/qr.ts'

// Matrizes de referência geradas por outra implementação (segno), com
// test/fixtures/make-qr-vectors.py. O gerador próprio precisa dar o mesmo desenho,
// módulo a módulo, para cada texto, nível, versão e máscara.
interface Case {
  text: string
  level: QrLevel
  minVersion: number
  mask: number | null
  version: number
  chosenMask: number
  rows: string[]
}
const { cases } = JSON.parse(
  readFileSync(new URL('./fixtures/qr-vectors.json', import.meta.url), 'utf8'),
) as { cases: Case[] }

const unpack = (rows: string[], size: number): boolean[][] =>
  rows.map((hex) =>
    Array.from(hex)
      .flatMap((h) => parseInt(h, 16).toString(2).padStart(4, '0').split(''))
      .slice(0, size)
      .map((b) => b === '1'),
  )

describe('gerador de QR próprio', () => {
  it('tem vetores de todas as versões (1 a 10) e níveis', () => {
    expect(new Set(cases.map((c) => c.version)).size).toBe(10)
    expect(new Set(cases.map((c) => c.level))).toEqual(new Set(['L', 'M', 'Q', 'H']))
  })

  it.each(cases.map((c, i) => [i, c] as const))(
    'caso %i igual à referência (máscara fixa)',
    (_, c) => {
      const qr = encodeQr(c.text, { level: c.level, minVersion: c.minVersion, mask: c.chosenMask })
      expect(qr.version).toBe(c.version)
      expect(qr.modules).toEqual(unpack(c.rows, c.version * 4 + 17))
    },
  )

  it('escolhe sozinho uma máscara que dá um QR válido', () => {
    for (const c of cases.filter((x) => x.mask === null)) {
      const qr = encodeQr(c.text, { level: c.level })
      expect(qr.version).toBe(c.version)
      expect(qr.mask).toBeGreaterThanOrEqual(0)
      expect(qr.mask).toBeLessThan(8)
    }
  })

  it('recusa texto que não cabe na versão 10', () => {
    expect(() => encodeQr('x'.repeat(400), { level: 'M' })).toThrow(RangeError)
  })
})
