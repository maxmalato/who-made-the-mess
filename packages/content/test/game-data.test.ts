import { describe, expect, it } from 'vitest'
import { gameData, parseGameData, simTargets, simTargetsSchema } from '../src/index.ts'
import mansionJson from '../src/data/mansion.json' with { type: 'json' }
import rulesJson from '../src/data/rules.json' with { type: 'json' }

const { map, rules } = gameData

/** Cópia profunda de dado JSON. */
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function puzzleStations(level: string): number {
  return map.rooms
    .filter((r) => r.level === level)
    .flatMap((r) => r.stations)
    .filter((s) => s.kind === 'puzzle').length
}

describe('mapa da Mansão (regras, seção 3)', () => {
  it('tem 9 salas, 10 portas e 2 passagens secretas', () => {
    expect(map.rooms).toHaveLength(9)
    expect(map.doors).toHaveLength(10)
    expect(map.secretPassages).toHaveLength(2)
    expect(map.startRoom).toBe('hall')
  })

  it('tem 15 estações de puzzle: 5 fáceis, 6 médias e 4 difíceis', () => {
    expect(puzzleStations('easy')).toBe(5)
    expect(puzzleStations('medium')).toBe(6)
    expect(puzzleStations('hard')).toBe(4)
  })

  it('Sótão e Garagem têm uma só porta; não há porta Sótão–Cozinha nem Sala de jantar–Garagem', () => {
    const doorsOf = (room: string): number =>
      map.doors.filter((d) => d.includes(room as never)).length
    expect(doorsOf('attic')).toBe(1)
    expect(doorsOf('garage')).toBe(1)
    expect(map.doors).not.toContainEqual(['attic', 'kitchen'])
    expect(map.doors).not.toContainEqual(['diningRoom', 'garage'])
  })

  it('tem sino no Hall, quadro na Biblioteca, fusíveis no Porão e válvulas no Sótão e na Garagem', () => {
    const where = (kind: string): string[] =>
      map.rooms.filter((r) => r.stations.some((s) => s.kind === kind)).map((r) => r.id)
    expect(where('bell')).toEqual(['hall'])
    expect(where('presenceBoard')).toEqual(['library'])
    expect(where('fuses')).toEqual(['basement'])
    expect(where('valve').sort()).toEqual(['attic', 'garage'])
  })
})

describe('validação por schema', () => {
  it('aceita os dados oficiais', () => {
    expect(rules.points).toEqual({ easy: 1, medium: 2, hard: 3 })
  })

  it('recusa porta fora de ordem alfabética', () => {
    const map = copy(mansionJson)
    map.doors[0] = ['library', 'attic']
    expect(() => parseGameData({ rules: rulesJson, map })).toThrow()
  })

  it('recusa estação repetida', () => {
    const map = copy(mansionJson)
    map.rooms[0]?.stations.push({ id: 'attic-trunks', room: 'attic', kind: 'puzzle' })
    expect(() => parseGameData({ rules: rulesJson, map })).toThrow()
  })

  it('recusa número de assentos sem número de Traquinas', () => {
    const rules = copy(rulesJson) as { tricksterCountByPlayers: Record<string, number> }
    delete rules.tricksterCountByPlayers['9']
    expect(() => parseGameData({ rules, map: mansionJson })).toThrow()
  })

  it('recusa valor negativo', () => {
    const rules = copy(rulesJson)
    rules.walkMs = -1
    expect(() => parseGameData({ rules, map: mansionJson })).toThrow()
  })
})

describe('metas da simulação (regras, seção 13)', () => {
  it('são válidas: mínimo ≤ máximo e só para números de assentos do jogo', () => {
    for (const [players, [min, max]] of Object.entries(simTargets.residentWinRate)) {
      expect(min).toBeLessThanOrEqual(max)
      expect(Number(players)).toBeGreaterThanOrEqual(rules.players.min)
      expect(Number(players)).toBeLessThanOrEqual(rules.players.max)
    }
    expect(simTargets.medianDurationMs[0]).toBeLessThan(simTargets.medianDurationMs[1])
    for (const p of simTargets.ci.players) expect(rules.tricksterCountByPlayers[p]).toBeDefined()
  })

  it('recusam intervalo fora de 0 a 1', () => {
    const bad = { ...copy(simTargets), minMeetingRate: 1.5 }
    expect(() => simTargetsSchema.parse(bad)).toThrow()
  })
})
