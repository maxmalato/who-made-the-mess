import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { newGame, nextInt, roomDef, seedRng, SetupError, shuffle } from '../src/index.ts'
import { data, makeConfig, sideOf, start } from './support/fixtures.ts'

describe('PRNG sfc32', () => {
  it('é determinístico e fica no intervalo', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 1, max: 1000 }), (seed, n) => {
        const [a] = nextInt(seedRng(seed), n)
        const [b] = nextInt(seedRng(seed), n)
        expect(a).toBe(b)
        expect(a).toBeGreaterThanOrEqual(0)
        expect(a).toBeLessThan(n)
      }),
    )
  })

  it('embaralhar devolve uma permutação', () => {
    fc.assert(
      fc.property(fc.integer(), fc.array(fc.integer()), (seed, items) => {
        const [out] = shuffle(seedRng(seed), items)
        expect([...out].sort()).toEqual([...items].sort())
      }),
    )
  })
})

describe('newGame', () => {
  it('a mesma semente gera a mesma partida', () => {
    expect(start(8, 42)).toEqual(start(8, 42))
    expect(start(8, 42)).not.toEqual(start(8, 43))
  })

  it.each([
    [5, 1],
    [7, 1],
    [8, 2],
    [10, 2],
    [11, 3],
    [12, 3],
  ])('com %i assentos sorteia %i Traquinas', (n, t) => {
    const s = start(n)
    expect(sideOf(s, 'trickster')).toHaveLength(t)
    expect(s.tricksterCount).toBe(t)
  })

  it('recusa número de assentos fora do intervalo', () => {
    expect(() => newGame(makeConfig(4), data, 1, 0)).toThrow(SetupError)
    expect(() => newGame(makeConfig(13), data, 1, 0)).toThrow(SetupError)
  })

  it('todos começam no Hall, vivos, com início protegido e relógio da festa', () => {
    const s = start(8)
    for (const p of Object.values(s.players)) {
      expect(p.room).toBe('hall')
      expect(p.alive).toBe(true)
    }
    expect(s.protectedUntil).toBe(data.rules.startProtectionMs)
    expect(s.partyEndsAt).toBe(data.rules.partyDurationsMs.default)
  })

  it('cada pessoa tem 2 + 2 + 2 tarefas em 6 estações diferentes, no máximo 2 do mesmo tipo', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 5, max: 12 }), (seed, n) => {
        const s = start(n, seed)
        for (const p of Object.values(s.players)) {
          expect(p.tasks).toHaveLength(6)
          expect(new Set(p.tasks.map((t) => t.station)).size).toBe(6)
          for (const level of ['easy', 'medium', 'hard'] as const) {
            expect(p.tasks.filter((t) => t.level === level)).toHaveLength(2)
          }
          const counts = new Map<string, number>()
          for (const t of p.tasks) counts.set(t.puzzleType, (counts.get(t.puzzleType) ?? 0) + 1)
          for (const c of counts.values()) expect(c).toBeLessThanOrEqual(2)
          expect(p.tasks.every((t) => t.decoy === (p.side === 'trickster'))).toBe(true)
        }
        // Tipos sem repetir dentro de uma sala.
        for (const room of s.map.rooms) {
          const types = room.stations
            .filter((st) => st.kind === 'puzzle')
            .map((st) => s.stationPuzzleType[st.id])
          expect(new Set(types).size).toBe(types.length)
        }
        // Total da casa: 12 pontos por Morador (1 + 1 + 2 + 2 + 3 + 3).
        expect(s.houseProgress).toEqual({ earned: 0, total: 12 * sideOf(s, 'resident').length })
      }),
      { numRuns: 200 },
    )
  })

  it('o nível da tarefa é o nível da sala', () => {
    const s = start(8, 7)
    for (const p of Object.values(s.players)) {
      for (const t of p.tasks) {
        const room = s.map.rooms.find((r) => r.stations.some((st) => st.id === t.station))
        expect(room && roomDef(s.map, room.id).level).toBe(t.level)
      }
    }
  })

  it('distribui papéis especiais conforme o número de pessoas', () => {
    const specials = (n: number, seed: number): string[] =>
      Object.values(start(n, seed, { specialsOn: true }).players)
        .map((p) => p.special)
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort()
    for (let seed = 1; seed <= 20; seed++) {
      expect(specials(5, seed)).toEqual(['watcher'])
      expect(specials(7, seed)).toEqual(['caretaker', 'watcher'])
      expect(specials(8, seed)).toEqual(['caretaker', 'sneaky', 'watcher'])
      const s = start(8, seed, { specialsOn: true })
      for (const p of Object.values(s.players)) {
        if (p.special === 'sneaky') expect(p.side).toBe('trickster')
        if (p.special === 'watcher' || p.special === 'caretaker') expect(p.side).toBe('resident')
      }
    }
    expect(specials(8, 1).length).toBe(3)
    expect(Object.values(start(8, 1).players).every((p) => p.special === null)).toBe(true)
  })
})
