import { describe, expect, it } from 'vitest'
import { FIXTURES } from '../src/screens/fixtures.ts'

// A galeria de telas monta cada cena com o motor de verdade. Se uma regra mudar e a cena
// deixar de ser possível, este teste avisa antes de a galeria quebrar no navegador.
describe('galeria de telas', () => {
  it('tem ids únicos', () => {
    const ids = FIXTURES.map((f) => f.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it.each(FIXTURES.map((f) => [f.id, f] as const))('monta a cena %s', (_, fixture) => {
    const shot = fixture.make()
    if (shot.kind === 'phone') expect(shot.conn.update?.view.kind).toBe('seat')
    if (shot.kind === 'table') {
      // A mesa só recebe a visão pública: nada de papel, posição ou tarefa (a sala
      // de uma reunião por achado é pública).
      const view = shot.conn.update?.view
      expect(view?.kind).toBe('table')
      expect(JSON.stringify(view)).not.toMatch(/"(tasks|side|movingTo|special|cooldowns|seed)":/)
    }
  })
})
