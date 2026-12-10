import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  PROTOCOL_VERSION,
  ROOM_CODE_ALPHABET,
  isRoomCode,
  isToken,
  normalizeRoomCode,
  parseClientMessage,
  parseCreateRoomRequest,
} from '../src/index.ts'

const TOKEN = 'A'.repeat(43)
const parse = (value: unknown) => parseClientMessage(JSON.stringify(value), 4096)

describe('código da sala', () => {
  it('tem 6 caracteres e nenhum ambíguo (0, O, 1, I, L)', () => {
    expect(ROOM_CODE_ALPHABET).not.toMatch(/[01OIL]/)
    expect(isRoomCode('K7P4QX')).toBe(true)
    expect(isRoomCode('K7P4Q')).toBe(false)
    expect(isRoomCode('K7P4QO')).toBe(false)
    expect(isRoomCode('k7p4qx')).toBe(false)
    expect(normalizeRoomCode(' k7p-4qx ')).toBe('K7P4QX')
  })
})

describe('mensagens do cliente', () => {
  it('aceita as formas válidas', () => {
    expect(parse({ t: 'hello', v: PROTOCOL_VERSION, token: null })).toEqual({
      t: 'hello',
      v: 1,
      token: null,
    })
    expect(parse({ t: 'hello', v: 1, token: TOKEN })?.t).toBe('hello')
    expect(parse({ t: 'lobby', cmd: { type: 'start', extra: 1 } })).toEqual({
      t: 'lobby',
      cmd: { type: 'start' },
    })
    expect(parse({ t: 'lobby', cmd: { type: 'remove-bot', seat: 's3' } })).toEqual({
      t: 'lobby',
      cmd: { type: 'remove-bot', seat: 's3' },
    })
    expect(parse({ t: 'lobby', cmd: { type: 'set-name', name: 'Ana' } })).toEqual({
      t: 'lobby',
      cmd: { type: 'set-name', name: 'Ana' },
    })
    expect(parse({ t: 'lobby', cmd: { type: 'play-again' } })).toEqual({
      t: 'lobby',
      cmd: { type: 'play-again' },
    })
    expect(parse({ t: 'action', action: { type: 'ring-bell' } })?.t).toBe('action')
    expect(parse({ t: 'resync' })).toEqual({ t: 'resync' })
  })

  it('recusa formas erradas, JSON inválido e mensagens grandes demais', () => {
    expect(parseClientMessage('{', 4096)).toBeNull()
    expect(parseClientMessage(42, 4096)).toBeNull()
    expect(parse({ t: 'hello', v: 1, token: 'curto' })).toBeNull()
    expect(parse({ t: 'hello', v: '1', token: null })).toBeNull()
    expect(parse({ t: 'lobby', cmd: { type: 'remove-bot', seat: '<b>' } })).toBeNull()
    expect(parse({ t: 'lobby', cmd: { type: 'kick' } })).toBeNull()
    expect(parse({ t: 'lobby', cmd: { type: 'reroll-nickname' } })).toBeNull()
    expect(parse({ t: 'lobby', cmd: { type: 'set-name', name: 42 } })).toBeNull()
    expect(parse({ t: 'lobby', cmd: { type: 'set-name', name: 'x'.repeat(41) } })).toBeNull()
    expect(parse({ t: 'action', action: 'ring-bell' })).toBeNull()
    expect(parse([1, 2])).toBeNull()
    const big = JSON.stringify({ t: 'action', action: { type: 'chat', text: 'x'.repeat(5000) } })
    expect(parseClientMessage(big, 4096)).toBeNull()
  })

  it('nunca lança erro, com qualquer texto', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json()), (text) => {
        parseClientMessage(text, 4096)
      }),
    )
  })

  it('confere o pedido de criação de sala e o formato do token', () => {
    expect(parseCreateRoomRequest({ mode: 'table', locale: 'en' })).toEqual({
      mode: 'table',
      locale: 'en',
    })
    expect(parseCreateRoomRequest({ mode: 'tv', locale: 'en' })).toBeNull()
    expect(parseCreateRoomRequest(null)).toBeNull()
    expect(isToken(TOKEN)).toBe(true)
    expect(isToken(`${TOKEN}=`)).toBe(false)
  })
})
