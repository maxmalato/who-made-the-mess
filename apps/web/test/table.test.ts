import { describe, expect, it } from 'vitest'
import { canShowTable } from '../src/lib/table.ts'

// User agents fictícios, no formato dos navegadores reais.
const UA = {
  desktop:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
  androidPhone:
    'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
  androidTablet:
    'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
  iPhone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  firefoxPhone: 'Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0',
  tizenTv:
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/5.0 TV Safari/537.36',
  webOsTv:
    'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/68.0 Safari/537.36 WebAppManager',
}

describe('canShowTable', () => {
  it('aceita telas grandes cujo menor lado tem pelo menos 600 px', () => {
    expect(canShowTable({ screen: { width: 1280, height: 720 }, userAgent: UA.desktop })).toBe(true)
    expect(
      canShowTable({ screen: { width: 800, height: 1280 }, userAgent: UA.androidTablet }),
    ).toBe(true)
    expect(canShowTable({ screen: { width: 1920, height: 1080 }, userAgent: UA.tizenTv })).toBe(
      true,
    )
    expect(canShowTable({ screen: { width: 1920, height: 1080 }, userAgent: UA.webOsTv })).toBe(
      true,
    )
    expect(canShowTable({ screen: { width: 600, height: 1024 } })).toBe(true)
  })

  it('recusa telas pequenas, em pé ou deitado', () => {
    expect(canShowTable({ screen: { width: 390, height: 844 } })).toBe(false)
    expect(canShowTable({ screen: { width: 844, height: 390 } })).toBe(false)
    expect(canShowTable({ screen: { width: 599, height: 1280 } })).toBe(false)
  })

  it('recusa celular mesmo quando ele informa uma tela grande', () => {
    // Alguns navegadores Android informam a tela em pixels do aparelho.
    const big = { width: 1080, height: 2400 }
    expect(canShowTable({ screen: big, userAgent: UA.androidPhone })).toBe(false)
    expect(canShowTable({ screen: { width: 2400, height: 1080 }, userAgent: UA.iPhone })).toBe(
      false,
    )
    expect(canShowTable({ screen: big, userAgent: UA.firefoxPhone })).toBe(false)
    expect(canShowTable({ screen: big, userAgent: UA.androidTablet, mobile: true })).toBe(false)
  })
})
