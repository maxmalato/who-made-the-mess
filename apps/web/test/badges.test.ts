import { describe, expect, it } from 'vitest'
import { BADGES, INK, OUT_FILL, OUT_LETTER, OUT_LINE } from '../src/lib/badges.ts'

// Contraste WCAG 2 entre duas cores #RRGGBB.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ]
  const f = (c: number): number => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

describe('fichas de pessoa', () => {
  it('12 fichas, com formas e cores diferentes (até 12 pessoas)', () => {
    expect(BADGES).toHaveLength(12)
    expect(new Set(BADGES.map((b) => b.shape)).size).toBe(12)
    expect(new Set(BADGES.map((b) => b.color)).size).toBe(12)
  })

  it('a letra escura tem contraste de pelo menos 4,5:1 em todas as cores', () => {
    for (const b of BADGES) expect(contrast(b.color, INK)).toBeGreaterThanOrEqual(4.5)
  })

  it('a ficha vazada de eliminado tem letra com pelo menos 4,5:1 e contorno visível', () => {
    expect(contrast(OUT_LETTER, OUT_FILL)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(OUT_LINE, OUT_FILL)).toBeGreaterThanOrEqual(3)
  })

  it('a letra fica dentro da ficha', () => {
    for (const b of BADGES) {
      expect(b.cy - 14.5).toBeGreaterThan(10)
      expect(b.cy + 14.5).toBeLessThan(90)
    }
  })
})
