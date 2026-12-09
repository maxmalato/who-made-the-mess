import { describe, expect, it } from 'vitest'
import { canShowTable } from '../src/lib/table.ts'

describe('canShowTable', () => {
  it('aceita telas cujo menor lado tem pelo menos 600 px', () => {
    expect(canShowTable({ width: 1280, height: 720 })).toBe(true)
    expect(canShowTable({ width: 600, height: 1024 })).toBe(true)
  })

  it('recusa telas de celular, em pé ou deitado', () => {
    expect(canShowTable({ width: 390, height: 844 })).toBe(false)
    expect(canShowTable({ width: 844, height: 390 })).toBe(false)
    expect(canShowTable({ width: 599, height: 1280 })).toBe(false)
  })
})
