import { expect, it } from 'vitest'
import { ROOM_CODE_LENGTH } from '../src/index.ts'

it('o código da sala tem 6 caracteres', () => {
  expect(ROOM_CODE_LENGTH).toBe(6)
})
