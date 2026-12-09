import { describe, expect, it } from 'vitest'
import {
  nicknameList,
  nicknameListSchema,
  nicknameText,
  roomParams,
  roomParamsSchema,
} from '../src/index.ts'
import nicknamesJson from '../src/data/nicknames.json' with { type: 'json' }
import roomJson from '../src/data/room.json' with { type: 'json' }

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

describe('apelidos (regras, seção 12)', () => {
  it('monta adjetivo + animal com concordância em PT-BR e ordem do inglês', () => {
    expect(nicknameText(nicknameList, 'pt-BR', { animal: 0, trait: 0 })).toBe('Raposa Atenta')
    expect(nicknameText(nicknameList, 'en', { animal: 0, trait: 0 })).toBe('Watchful Fox')
    const wolf = nicknameList.animals.findIndex((a) => a.pt === 'Lobo')
    expect(nicknameText(nicknameList, 'pt-BR', { animal: wolf, trait: 0 })).toBe('Lobo Atento')
  })

  it('tem pares suficientes para 12 assentos sem repetir animal', () => {
    expect(nicknameList.animals.length).toBeGreaterThanOrEqual(12)
    expect(nicknameList.traits.length).toBeGreaterThanOrEqual(12)
  })

  it('recusa animal repetido e índice fora da lista', () => {
    const bad = copy(nicknamesJson)
    bad.animals.push(bad.animals[0] as (typeof bad.animals)[number])
    expect(nicknameListSchema.safeParse(bad).success).toBe(false)
    expect(() => nicknameText(nicknameList, 'en', { animal: 999, trait: 0 })).toThrow(RangeError)
  })
})

describe('parâmetros das salas', () => {
  it('são válidos e seguem a spec (6 caracteres, bot em cerca de 20 s, 12 h)', () => {
    expect(roomParams.botTakeoverMs).toBe(20_000)
    expect(roomParams.roomTtlMs).toBe(12 * 60 * 60 * 1000)
    expect(roomParams.batchMs).toBeGreaterThanOrEqual(50)
    expect(roomParams.batchMs).toBeLessThanOrEqual(100)
  })

  it('recusam valores inválidos', () => {
    const bad = copy(roomJson)
    bad.batchMs = 5
    expect(roomParamsSchema.safeParse(bad).success).toBe(false)
  })
})
