import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  blockedWords,
  blockedWordsSchema,
  checkName,
  cleanName,
  filterKey,
  roomParams,
} from '../src/index.ts'

const check = (raw: string, taken: string[] = []) =>
  checkName(raw, taken, roomParams.nameLength, blockedWords)

// Nomes comuns (fictícios) que nunca podem ser barrados pelo filtro.
const COMMON = [
  'Ana',
  'Bruno',
  'Carla',
  'Diego',
  'Elisa',
  'Fábio',
  'Gabi',
  'Hugo',
  'João',
  'Ângela',
  'Maria Luz',
  'Lu 2',
  'Paulo',
  'Paula',
  'Picasso',
  'Cuca',
  'Rolando',
  'Pintor',
  'Bob',
  'Nigel',
  'Nazira',
  'Cássio',
  'Pedro',
  'Sexta',
  'Grape',
  'Assis',
  'Mesário',
  'Botafogo',
  'Vitória',
  'Raposa',
]

describe('nome digitado no lobby', () => {
  it('aceita nomes comuns e devolve o nome limpo', () => {
    for (const name of COMMON) expect(check(name), name).toEqual({ ok: true, name })
    expect(check('  Ana   Lu ')).toEqual({ ok: true, name: 'Ana Lu' })
  })

  it('confere o tamanho (3 a 10, inicial)', () => {
    expect(roomParams.nameLength).toEqual({ min: 3, max: 10 })
    expect(check('')).toEqual({ ok: false, reason: 'name-short' })
    expect(check('   ')).toEqual({ ok: false, reason: 'name-short' })
    expect(check('Lu')).toEqual({ ok: false, reason: 'name-short' })
    expect(check('Lua').ok).toBe(true)
    expect(check('Abcdefghij').ok).toBe(true)
    expect(check('Abcdefghijk')).toEqual({ ok: false, reason: 'name-long' })
  })

  it('só aceita letras latinas, números e espaço, com pelo menos uma letra', () => {
    for (const bad of ['Ana!', '<b>Ana', 'Ana😀', 'Аna', 'Ana_Lu', '1234', 'a.b.c'])
      expect(check(bad), bad).toEqual({ ok: false, reason: 'name-chars' })
  })

  it('barra palavrões e palavras nojentas, mesmo disfarçados', () => {
    const bad = [
      'porra',
      'P0rr4',
      'MERRRDA',
      'Pu Ta',
      'Cúúú',
      'cu cu',
      'Ana Cu',
      'xixi',
      'Fuck',
      'bot',
      'Mesa',
    ]
    for (const name of bad) expect(check(name), name).toEqual({ ok: false, reason: 'name-blocked' })
  })

  it('não repete nome na sala (sem diferença de maiúscula ou acento)', () => {
    expect(check('ana', ['Ana'])).toEqual({ ok: false, reason: 'name-taken' })
    expect(check('Aná', ['Ana'])).toEqual({ ok: false, reason: 'name-taken' })
    expect(check('Ana', ['Bruno']).ok).toBe(true)
  })

  it('qualquer palavra da lista "contains" é barrada dentro de outras letras', () => {
    const contains = fc.constantFrom(...blockedWords.contains)
    const pad = fc.stringMatching(/^[a-z]{0,2}$/)
    fc.assert(
      fc.property(pad, contains, pad, (a, w, b) => {
        const name = `${a}${w}${b}`
        fc.pre(name.length <= roomParams.nameLength.max && name.length >= 3)
        expect(check(name)).toEqual({ ok: false, reason: 'name-blocked' })
      }),
    )
  })

  it('limpar duas vezes dá o mesmo resultado; a chave do filtro só tem a-z', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        expect(cleanName(cleanName(s))).toBe(cleanName(s))
        expect(filterKey(s)).toMatch(/^[a-z]*$/)
      }),
    )
  })

  it('a lista é validada (minúsculas, sem acento)', () => {
    expect(blockedWordsSchema.safeParse({ contains: ['Porra'], words: ['cu'] }).success).toBe(false)
    expect(blockedWordsSchema.safeParse({ contains: ['porra'], words: ['cu'] }).success).toBe(true)
  })
})
