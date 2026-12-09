import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { GAME_ID } from '../src/index.ts'
import { deepFreeze, isDeepFrozen } from './support/deep-freeze.ts'

describe('engine', () => {
  it('expõe o identificador do jogo', () => {
    expect(GAME_ID).toBe('who-made-the-mess')
  })
})

describe('deepFreeze (apoio aos testes de propriedade)', () => {
  it('congela qualquer valor JSON em todos os níveis', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        expect(isDeepFrozen(deepFreeze(value))).toBe(true)
      }),
    )
  })

  it('faz uma mutação falhar em modo estrito', () => {
    const state = deepFreeze({ seats: [{ id: 'a' }] })
    expect(() => {
      ;(state.seats[0] as { id: string }).id = 'b'
    }).toThrow(TypeError)
  })
})
