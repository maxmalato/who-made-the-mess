import { describe, expect, it } from 'vitest'
import { FakePuzzles } from '../src/sandbox/fake-puzzle.ts'

describe('puzzle falso do sandbox', () => {
  it('a barra anda com o tempo e o progresso fica guardado ao sair', () => {
    const p = new FakePuzzles(10_000, 1)
    p.sync('kitchen-stove', 1000)
    expect(p.progress(6000)).toBe(5000)
    p.sync(null, 6000)
    expect(p.progress(9000)).toBe(0)
    p.sync('kitchen-stove', 20_000)
    expect(p.progress(21_000)).toBe(6000)
  })

  it('a 1ª dica é grátis; as seguintes param a barra pelo tempo de espera', () => {
    const p = new FakePuzzles(10_000, 1)
    p.sync('kitchen-stove', 0)
    expect(p.hint(1000)).toBeNull()
    expect(p.hint(2000)).toBe(12_000)
    expect(p.waitingUntil(5000)).toBe(12_000)
    expect(p.progress(5000)).toBe(2000)
    expect(p.progress(12_000)).toBe(2000)
    expect(p.progress(15_000)).toBe(5000)
    expect(p.waitingUntil(15_000)).toBeNull()
    expect(p.hintsUsed('kitchen-stove')).toBe(2)
  })
})
