import { describe, expect, it } from 'vitest'
import mansionJson from '../../content/src/data/mansion.json' with { type: 'json' }
import rulesJson from '../../content/src/data/rules.json' with { type: 'json' }
import wordsJson from '../../content/src/data/words.json' with { type: 'json' }
import type { RulesData } from '@who-made-the-mess/engine'
import { PACKAGE_NAME, puzzleReport, reportMarkdown } from '../src/index.ts'

it('o pacote carrega', () => {
  expect(PACKAGE_NAME).toBe('@who-made-the-mess/sim')
  expect(mansionJson).toBeTruthy()
})

describe('relatório de dificuldade (versão curta; a completa roda no puzzle:report)', () => {
  it('cobre os 8 tipos × 3 níveis, sem falhas, e monta a tabela', () => {
    let t = 0
    const rows = puzzleReport(rulesJson as RulesData, { words: wordsJson }, 5, () => t++)
    expect(rows).toHaveLength(24)
    for (const row of rows) {
      expect(row.failures).toBe(0)
      expect(row.steps.median).toBeGreaterThan(0)
    }
    expect(reportMarkdown(rows).split('\n')).toHaveLength(24 + 3)
  })
})
