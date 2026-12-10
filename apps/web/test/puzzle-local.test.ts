import { describe, expect, it } from 'vitest'
import { FIXTURES } from '../src/screens/fixtures.ts'

// O tabuleiro jogado no celular é da partida: jogar de novo (a sala volta ao lobby) não pode
// trazer o tabuleiro da partida anterior para a mesma estação.
describe('puzzles jogados no celular', () => {
  it('ficam na conexão e são esquecidos quando a partida acaba', () => {
    const shot = FIXTURES.find((f) => f.make().kind === 'phone')?.make()
    if (!shot || shot.kind !== 'phone') throw new Error('sem cena de celular')
    const { conn } = shot
    conn.puzzles.states['hall-1#0'] = { board: [1, 2, 3] }
    conn.puzzles.telemetryFor('hall-1#0', 0).mistakes = 3
    conn.clearGame()
    expect(conn.puzzles.states).toEqual({})
    expect(conn.puzzles.telemetryFor('hall-1#0', 0).mistakes).toBe(0)
  })
})
