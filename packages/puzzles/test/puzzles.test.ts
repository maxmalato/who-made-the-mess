import { expect, it } from 'vitest'
import { PACKAGE_NAME } from '../src/index.ts'

it('o pacote carrega', () => {
  expect(PACKAGE_NAME).toBe('@who-made-the-mess/puzzles')
})
