import { describe, expect, it } from 'vitest'
import mansionJson from '../../content/src/data/mansion.json' with { type: 'json' }
import rulesJson from '../../content/src/data/rules.json' with { type: 'json' }
import wordsJson from '../../content/src/data/words.json' with { type: 'json' }
import { viewFor, type MansionMap, type RulesData } from '@who-made-the-mess/engine'
import { createPuzzleRegistry } from '@who-made-the-mess/puzzles'
import {
  PACKAGE_NAME,
  checkTargets,
  mergePatch,
  puzzleReport,
  reportMarkdown,
  runBatch,
  seedFor,
  simulateGame,
  summarize,
  summaryMarkdown,
} from '../src/index.ts'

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

const data = { rules: rulesJson as RulesData, map: mansionJson as unknown as MansionMap }
const puzzles = createPuzzleRegistry({ words: wordsJson })

describe('simulação em lote (Etapa 4)', () => {
  it('é determinística: mesma semente, mesmas medidas', () => {
    const a = simulateGame({ data, puzzles, players: 6, seed: 42 })
    const b = simulateGame({ data, puzzles, players: 6, seed: 42 })
    expect(a).toEqual(b)
  })

  it('cada partida termina com medidas coerentes', () => {
    for (const players of [5, 8, 12]) {
      const m = simulateGame({ data, puzzles, players, seed: seedFor(players, 0) })
      expect(m.houseFraction).toBeGreaterThanOrEqual(0)
      expect(m.houseFraction).toBeLessThanOrEqual(1)
      expect(m.shadePoints).toBeLessThanOrEqual(m.totalPoints)
      if (m.reason === 'tasks') {
        expect(m.winner).toBe('resident')
        expect(m.houseFraction).toBe(1)
      }
      if (m.reason === 'parity' || m.reason === 'breakdown' || m.reason === 'clock')
        expect(m.winner).toBe('trickster')
      // A partida pode acabar no meio de uma reunião (sem resultado de voto).
      expect(m.votedOut.trickster + m.votedOut.resident + m.votedOut.nobody).toBeLessThanOrEqual(
        m.meetings.bell + m.meetings.finding,
      )
    }
  })

  it('os bots veem só o próprio SeatView: nenhum segredo de puzzle aparece nas visões', () => {
    simulateGame({
      data,
      puzzles,
      players: 8,
      seed: 7,
      onStep: (s) => {
        const views = s.seatOrder.map((seat) => JSON.stringify(viewFor(s, seat)))
        for (const p of Object.values(s.players)) {
          for (const t of p.tasks) {
            const inst = t.puzzle?.inst as { code?: number[]; word?: string } | undefined
            const secret = inst?.code
              ? JSON.stringify(inst.code)
              : inst?.word
                ? `"${inst.word}"`
                : null
            if (secret && !t.done) for (const v of views) expect(v).not.toContain(secret)
          }
        }
      },
    })
  })

  it('resume o lote e confere as metas', () => {
    const games = runBatch({ data, puzzles, players: 6, from: 0, count: 6 })
    const s = summarize(6, games)
    expect(s.games).toBe(6)
    expect(s.residentWinRate).toBeGreaterThanOrEqual(0)
    expect(s.durationMs.p10).toBeLessThanOrEqual(s.durationMs.median)
    const targets = {
      residentWinRate: { '6': [0, 1] as const },
      medianDurationMs: [0, 10 ** 9] as const,
      minMeetingRate: 0,
      minPrankUseRate: 0,
    }
    expect(checkTargets([s], targets).every((c) => c.ok)).toBe(true)
    const strict = { ...targets, residentWinRate: { '6': [2, 3] as const } }
    expect(checkTargets([s], strict).some((c) => !c.ok)).toBe(true)
    expect(summaryMarkdown([s], [])).toContain('| 6 | 6 |')
  })

  it('a margem da CI alarga só a taxa de vitória, conforme o tamanho da amostra', () => {
    const s = summarize(8, runBatch({ data, puzzles, players: 8, from: 0, count: 4 }))
    const t = {
      residentWinRate: { '8': [0.45, 0.55] as const },
      medianDurationMs: [0, 10 ** 9] as const,
      minMeetingRate: 0,
      minPrankUseRate: 0,
    }
    const wide = checkTargets([s], t, true).find((c) => c.name === 'residentWinRate')
    const tight = checkTargets([s], t, false).find((c) => c.name === 'residentWinRate')
    expect(wide && tight && wide.min < tight.min && wide.max > tight.max).toBe(true)
  })

  it('mergePatch troca só o que o remendo diz', () => {
    const rules = rulesJson as RulesData
    const patched = mergePatch(rules, { scare: { cooldownMs: 1 } })
    expect(patched.scare.cooldownMs).toBe(1)
    expect(patched.scare.afterMeetingCooldownMs).toBe(rules.scare.afterMeetingCooldownMs)
    expect(rules.scare.cooldownMs).not.toBe(1)
  })
})
