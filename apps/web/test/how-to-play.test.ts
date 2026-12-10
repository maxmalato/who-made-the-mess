import { describe, expect, it } from 'vitest'
import { gameData } from '@who-made-the-mess/content'
import type { GameData } from '@who-made-the-mess/engine'
import { makeText } from '../src/game/text.ts'
import { howToPlay, lineText } from '../src/lib/how-to-play.ts'

const all = (data: GameData, locale: 'pt-BR' | 'en' = 'pt-BR'): string =>
  howToPlay(makeText(locale), data)
    .flatMap((s) => [s.title, ...s.lines.map(lineText)])
    .join('\n')

describe('Como jogar', () => {
  it('não deixa marcador sem valor, nos dois idiomas', () => {
    for (const locale of ['pt-BR', 'en'] as const) {
      const text = all(gameData, locale)
      expect(text).not.toMatch(/\{\w+\}/)
      expect(text).not.toContain('undefined')
    }
  })

  it('usa os números dos dados das regras e do mapa', () => {
    const text = all(gameData)
    const r = gameData.rules
    expect(text).toContain(`De ${r.players.min} a ${r.players.max} jogadores`)
    expect(text).toContain(
      'Traquinas: 1 com 5 a 7 jogadores; 2 com 8 a 10 jogadores; 3 com 11 a 12 jogadores.',
    )
    expect(text).toContain(`por ${r.meeting.chatMs / 1000} s`)
    expect(text).toContain('10, 15 ou 20 minutos')
    expect(text).toContain('Sótão ↔ Porão')
    expect(text).toContain('válvulas no Sótão e na Garagem')
    expect(text).toContain('fusíveis no Porão')
    expect(text).toContain('Na aba Mapa')
    expect(text).toContain('nunca mostra onde estão as outras pessoas')
  })

  it('mostra o número de Traquinas como lista, um item por faixa de jogadores', () => {
    const goal = howToPlay(makeText('pt-BR'), gameData).find((s) => s.id === 'goal')
    const list = goal?.lines.find((l) => typeof l !== 'string')
    expect(list).toEqual({
      text: 'Traquinas:',
      items: ['1 com 5 a 7 jogadores;', '2 com 8 a 10 jogadores;', '3 com 11 a 12 jogadores.'],
    })
  })

  it('muda junto quando um valor muda nos dados', () => {
    const changed: GameData = {
      ...gameData,
      rules: {
        ...gameData.rules,
        walkMs: 3000,
        points: { easy: 2, medium: 4, hard: 6 },
        meeting: { ...gameData.rules.meeting, chatMs: 60_000 },
      },
    }
    const text = all(changed)
    expect(text).toContain('leva 3 s')
    expect(text).toContain('fácil vale 2 pontos')
    expect(text).toContain('por 60 s')
  })
})
