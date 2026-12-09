// Propriedades dos 8 tipos × 3 níveis (spec, seção 12): sempre resolvível, solucionador
// resolve só com a parte pública, `verify` coerente, dicas nunca pioram, segredo não vaza.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Level, PuzzleType } from '@who-made-the-mess/engine'
import {
  PUZZLE_DEFS,
  createPuzzleRegistry,
  hasUniqueSolution,
  localPuzzle,
  type AnyPuzzleDef,
  type PuzzleDeps,
} from '../src/index.ts'
import rulesJson from '../../content/src/data/rules.json' with { type: 'json' }
import wordsJson from '../../content/src/data/words.json' with { type: 'json' }

const deps: PuzzleDeps = { words: wordsJson }
const registry = createPuzzleRegistry(deps)
const PARAMS = rulesJson.puzzleParams as Record<PuzzleType, Record<Level, Record<string, number>>>
const TYPES = Object.keys(PUZZLE_DEFS) as PuzzleType[]
const LEVELS: Level[] = ['easy', 'medium', 'hard']
const CASES = TYPES.flatMap((type) => LEVELS.map((level) => ({ type, level })))

const json = <T>(value: T): unknown => JSON.parse(JSON.stringify(value))
const seed = fc.integer({ min: 0, max: 0xffffffff })
/** Os tipos com busca (Deslizante 4×4, Encanamento 5×5) rodam menos vezes. */
const runs = (type: PuzzleType): number => (type === 'sliding' || type === 'pipes' ? 15 : 40)

function make(type: PuzzleType, level: Level, s: number): { def: AnyPuzzleDef; inst: unknown } {
  const def = PUZZLE_DEFS[type] as AnyPuzzleDef
  return { def, inst: def.generate(level, s, PARAMS[type][level], deps) }
}

/** Joga até resolver usando só o solucionador público (como um bot). */
function playOut(def: AnyPuzzleDef, inst: unknown, maxRounds = 40): unknown {
  let st: unknown = def.initial(inst)
  for (let round = 0; round < maxRounds && !def.isSolved(inst, st); round++) {
    const moves = def.solve(def.view(inst), st)
    if (!moves || moves.length === 0) return null
    for (const move of moves) {
      const next = def.apply(inst, st, move)
      if (next === null) throw new Error(`jogada recusada: ${JSON.stringify(move)}`)
      st = next
      if (def.isSolved(inst, st)) break
    }
  }
  return def.isSolved(inst, st) ? st : null
}

describe.each(CASES)('$type ($level)', ({ type, level }) => {
  it('mesma semente gera o mesmo puzzle; não começa resolvido', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const a = make(type, level, s)
        const b = make(type, level, s)
        expect(json(a.inst)).toEqual(json(b.inst))
        expect(a.def.isSolved(a.inst, a.def.initial(a.inst))).toBe(false)
      }),
      { numRuns: runs(type) },
    )
  })

  it('sempre resolvível: o solucionador público resolve; o servidor confere', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const { def, inst } = make(type, level, s)
        const engine = registry[type]
        const solved = playOut(def, inst)
        expect(solved).not.toBeNull()
        expect(engine.progress(inst, solved)).toBe(1)
        if (def.kind === 'client-verifiable') {
          expect(engine.verify(inst, json(solved))).toBe(true)
          expect(engine.verify(inst, json(def.initial(inst)))).toBe(false)
        } else {
          // Com segredo, o cliente nunca "manda o estado final".
          expect(engine.verify(inst, json(solved))).toBe(false)
        }
      }),
      { numRuns: runs(type) },
    )
  })

  it('o celular joga só com a parte pública e o servidor confere o resultado', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const engine = registry[type]
        const inst = engine.generate(level, s, PARAMS[type][level])
        const view = json(engine.publicView(inst))
        const local = localPuzzle(type)
        let st = json(engine.initial(inst))
        if (engine.kind === 'server-secret') {
          // Com segredo, o cliente não aplica nada: a próxima tentativa vai ao servidor.
          const [guess] = local.solve(view, st) ?? []
          expect(local.move(view, st, guess)).toBeNull()
          return
        }
        for (const move of local.solve(view, st) ?? []) {
          st = local.move(view, st, json(move))
          expect(st).not.toBeNull()
          if (local.isSolved(view, st)) break
        }
        expect(local.isSolved(view, st)).toBe(true)
        expect(engine.verify(inst, json(st))).toBe(true)
      }),
      { numRuns: runs(type) },
    )
  })

  it('entrada inválida nunca derruba nem é aceita', () => {
    const junk = fc.oneof(
      fc.anything(),
      fc.record({ cell: fc.integer(), value: fc.integer(), guess: fc.anything() }),
    )
    fc.assert(
      fc.property(seed, junk, (s, raw) => {
        const { def, inst } = make(type, level, s)
        const engine = registry[type]
        const st = def.initial(inst)
        expect(() => engine.verify(inst, raw)).not.toThrow()
        expect(() => engine.move(inst, st, raw)).not.toThrow()
        expect(() => engine.isMistake(inst, st, raw)).not.toThrow()
        const parsed = engine.parseState(inst, raw)
        if (parsed !== null) expect(engine.isSolved(inst, parsed)).toBe(engine.verify(inst, raw))
      }),
      { numRuns: 60 },
    )
  })

  it('dicas: nunca pioram o progresso e o "recomeçar" dá um estado válido', () => {
    fc.assert(
      fc.property(seed, fc.nat(6), (s, warmup) => {
        const { def, inst } = make(type, level, s)
        const engine = registry[type]
        // Algumas jogadas do solucionador antes de pedir ajuda.
        let st: unknown = def.initial(inst)
        for (const move of (def.solve(def.view(inst), st) ?? []).slice(0, warmup)) {
          const next = def.apply(inst, st, move)
          if (next === null || def.isSolved(inst, next)) break
          st = next
        }
        const before = engine.progress(inst, st)
        for (const kind of ['reminder', 'reveal', 'almost', 'restart'] as const) {
          const { hint, state } = engine.hint(inst, st, kind)
          expect(hint.kind).toBe(kind)
          expect(engine.progress(inst, state)).toBeGreaterThanOrEqual(before)
          if (kind === 'restart') {
            const restart = (hint.data as { state: unknown }).state
            expect(engine.parseState(inst, json(restart))).not.toBeNull()
          }
        }
      }),
      { numRuns: runs(type) },
    )
  })
})

describe('segredo nunca sai do servidor (Cofre e Palavras)', () => {
  it('Cofre: a parte pública só tem o número de dígitos', () => {
    fc.assert(
      fc.property(seed, fc.constantFrom(...LEVELS), (s, level) => {
        const inst = registry.vault.generate(level, s, PARAMS.vault[level]) as { code: number[] }
        expect(registry.vault.publicView(inst)).toEqual({ digits: inst.code.length })
        expect(registry.vault.kind).toBe('server-secret')
      }),
    )
  })

  it('Palavras: a parte pública são as letras embaralhadas (nunca a palavra)', () => {
    fc.assert(
      fc.property(seed, fc.constantFrom(...LEVELS), (s, level) => {
        const inst = registry.words.generate(level, s, PARAMS.words[level]) as {
          word: string
          letters: string
        }
        const view = registry.words.publicView(inst) as { letters: string }
        expect(Object.keys(view)).toEqual(['letters'])
        expect(view.letters).not.toBe(inst.word)
        expect([...view.letters].sort()).toEqual([...inst.word].sort())
        expect(JSON.stringify(view)).not.toContain(inst.word)
        expect(wordsJson[String(inst.word.length) as '4']).toContain(inst.word)
      }),
    )
  })

  it('Cofre: cada tentativa só diz certo, maior ou menor por posição', () => {
    const inst = { code: [3, 0, 9] }
    const st = registry.vault.move(inst, registry.vault.initial(inst), { guess: [3, 5, 5] })
    expect(st).toEqual({
      attempts: [{ guess: [3, 5, 5], marks: ['ok', 'down', 'up'] }],
      revealed: [null, null, null],
    })
    expect(registry.vault.move(inst, st, { guess: [1, 2] })).toBeNull()
  })

  it('Palavras: só vale tentativa com as mesmas letras', () => {
    const inst = { word: 'BOLO', letters: 'OLOB' }
    const st0 = registry.words.initial(inst)
    expect(registry.words.move(inst, st0, { guess: 'BOLA' })).toBeNull()
    expect(registry.words.move(inst, st0, { guess: 'lobo' })).toEqual({
      attempts: [{ guess: 'LOBO', marks: ['no', 'ok', 'no', 'ok'] }],
      revealed: [null, null, null, null],
    })
  })
})

describe('Sudoku mini', () => {
  it('a grade tem solução única', () => {
    fc.assert(
      fc.property(seed, fc.constantFrom(...LEVELS), (s, level) => {
        const { inst } = make('sudoku', level, s)
        expect(hasUniqueSolution(inst as never)).toBe(true)
      }),
      { numRuns: 30 },
    )
  })
})
