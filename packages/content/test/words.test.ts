import { describe, expect, it } from 'vitest'
import { gameData, parseGameData, wordList, wordListSchema } from '../src/index.ts'
import mansionJson from '../src/data/mansion.json' with { type: 'json' }
import rulesJson from '../src/data/rules.json' with { type: 'json' }

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

describe('lista de Palavras (spec, seção 6)', () => {
  it('tem palavras de 4, 5 e 6 letras, que são os níveis do puzzle', () => {
    const levels = Object.values(gameData.rules.puzzleParams.words).map((p) => p.letters)
    for (const letters of levels) {
      expect(wordList[String(letters)]?.length ?? 0).toBeGreaterThanOrEqual(20)
    }
  })

  it('recusa acento, tamanho errado, anagrama e palavra de uma letra só', () => {
    expect(() => wordListSchema.parse({ '4': ['AVÓS'] })).toThrow()
    expect(() => wordListSchema.parse({ '4': ['CASAS'] })).toThrow()
    expect(() => wordListSchema.parse({ '4': ['ROMA', 'AMOR'] })).toThrow(/anagramas/)
    expect(() => wordListSchema.parse({ '3': ['AAA'] })).toThrow(/uma letra/)
    expect(wordListSchema.parse({ '4': ['CASA', 'BOLO'] })).toEqual({ '4': ['CASA', 'BOLO'] })
  })
})

describe('parâmetros dos puzzles (regras, 6.2)', () => {
  it('existem para os 8 tipos nos 3 níveis', () => {
    for (const type of gameData.rules.puzzleTypes) {
      expect(Object.keys(gameData.rules.puzzleParams[type]).sort()).toEqual([
        'easy',
        'hard',
        'medium',
      ])
    }
  })

  it('recusa Sudoku com caixa que não fecha a grade', () => {
    const rules = copy(rulesJson)
    rules.puzzleParams.sudoku.easy.boxCols = 3
    expect(() => parseGameData({ rules, map: mansionJson })).toThrow(/caixa/)
  })

  it('recusa Deslizante maior que o solucionador aguenta', () => {
    const rules = copy(rulesJson)
    rules.puzzleParams.sliding.hard.size = 5
    expect(() => parseGameData({ rules, map: mansionJson })).toThrow()
  })
})
