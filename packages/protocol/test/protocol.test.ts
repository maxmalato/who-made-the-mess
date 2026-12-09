import { expect, it } from 'vitest'
import { PROTOCOL_VERSION } from '../src/index.ts'

it('expõe a versão do protocolo', () => {
  expect(PROTOCOL_VERSION).toBe(1)
})
