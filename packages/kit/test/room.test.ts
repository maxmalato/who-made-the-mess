import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  EMPTY_COUNTER,
  RoomCore,
  countMessage,
  hashToken,
  roomCodeFromBytes,
  sameHash,
  tokenFromBytes,
  type DigestCrypto,
} from '../src/index.ts'
import { toyGame, toyNicknames } from './support/toy-game.ts'

const subtle = (globalThis as unknown as { crypto: { subtle: DigestCrypto } }).crypto.subtle
const RULES = { minHumans: 2, botTakeoverMs: 20_000, botThinkMs: 1000 }

function room(mode: 'table' | 'phones' = 'phones') {
  return RoomCore.create(toyGame, RULES, toyNicknames, {
    code: 'K7P4QX',
    mode,
    now: 0,
    seed: 42,
    tableTokenHash: mode === 'table' ? 'table-hash' : null,
  })
}

/** Sala com 2 pessoas e 1 bot, já começada no instante 1000. */
function started() {
  const r = room()
  const a = r.join('hash-a')
  const b = r.join('hash-b')
  if (!a.ok || !b.ok) throw new Error('join')
  r.lobby(a.seat, { type: 'add-bot' }, 0)
  expect(r.lobby(a.seat, { type: 'start' }, 1000)).toEqual({ ok: true })
  r.drain()
  return { r, a: a.seat, b: b.seat }
}

describe('lobby', () => {
  it('o primeiro assento é o anfitrião; apelidos e símbolos não se repetem', () => {
    const r = room()
    const seats = ['h1', 'h2', 'h3', 'h4'].map((h) => r.join(h))
    expect(seats.every((s) => s.ok)).toBe(true)
    const lobby = r.lobbyFor('s2')
    expect(lobby.hostSeat).toBe('s1')
    expect(lobby.seats.map((s) => s.badge)).toEqual([0, 1, 2, 3])
    expect(new Set(lobby.seats.map((s) => s.nickname)).size).toBe(4)
    expect(lobby.you).toBe('s2')
    expect(lobby.tableOnline).toBeNull()
  })

  it('só o anfitrião muda opções, põe bots e começa', () => {
    const r = room()
    r.join('h1')
    r.join('h2')
    expect(r.lobby('s2', { type: 'add-bot' }, 0)).toEqual({ ok: false, reason: 'not-host' })
    expect(r.lobby('table', { type: 'start' }, 0)).toEqual({ ok: false, reason: 'not-seat' })
    expect(r.lobby('s1', { type: 'set-options', options: { durationMs: 5 } }, 0)).toEqual({
      ok: false,
      reason: 'invalid-options',
    })
    expect(r.lobby('s1', { type: 'set-options', options: { durationMs: 30_000 } }, 0).ok).toBe(true)
    expect(r.data.options.durationMs).toBe(30_000)
  })

  it('confere assentos e pessoas antes de começar', () => {
    const r = room()
    r.join('h1')
    r.lobby('s1', { type: 'add-bot' }, 0)
    r.lobby('s1', { type: 'add-bot' }, 0)
    expect(r.lobby('s1', { type: 'start' }, 0)).toEqual({ ok: false, reason: 'not-enough-humans' })
    r.lobby('s1', { type: 'remove-bot', seat: 's2' }, 0)
    r.lobby('s1', { type: 'remove-bot', seat: 's3' }, 0)
    r.join('h2')
    expect(r.startCheck()).toBe('not-enough-seats')
    expect(r.lobby('s1', { type: 'remove-bot', seat: 's1' }, 0)).toEqual({
      ok: false,
      reason: 'not-bot',
    })
  })

  it('aceita até o máximo e só no lobby', () => {
    const r = room()
    for (let i = 0; i < 6; i++) expect(r.join(`h${i}`).ok).toBe(true)
    expect(r.join('h7')).toEqual({ ok: false, error: 'room-full' })
    const s = started()
    expect(s.r.join('late')).toEqual({ ok: false, error: 'game-started' })
  })

  it('quem sai libera o assento e o anfitrião passa para a próxima pessoa', () => {
    const r = room()
    r.join('h1')
    r.lobby('s1', { type: 'add-bot' }, 0)
    r.join('h3')
    r.lobby('s1', { type: 'leave' }, 0)
    expect(r.data.hostSeat).toBe('s3')
    expect(r.resume('h1')).toBeNull()
  })

  it('trocar o apelido sempre muda o texto', () => {
    const r = room()
    r.join('h1')
    for (let i = 0; i < 30; i++) {
      const before = r.data.seats[0]?.nickname
      r.lobby('s1', { type: 'reroll-nickname' }, 0)
      expect(r.data.seats[0]?.nickname).not.toBe(before)
    }
  })

  it('reconhece o token da mesa e o de cada assento pelo hash', () => {
    const r = room('table')
    r.join('hash-a')
    expect(r.resume('table-hash')).toBe('table')
    expect(r.resume('hash-a')).toBe('s1')
    expect(r.resume('outro')).toBeNull()
    expect(r.lobbyFor('table').tableOnline).toBe(false)
    r.connect('table')
    expect(r.lobbyFor('table').tableOnline).toBe(true)
  })
})

describe('partida', () => {
  it('aplica ações, recusa as da mesa e as inválidas, e entrega só os eventos de cada um', () => {
    const { r, a } = started()
    expect(r.act(a, { type: 'inc' }, 1500)).toEqual({ ok: true })
    expect(r.act('table', { type: 'inc' }, 1500)).toEqual({ ok: false, reason: 'not-seat' })
    expect(r.act(a, { type: 'nope' }, 1500)).toEqual({ ok: false, reason: 'invalid-action' })
    expect(r.act(a, { type: 'big' }, 1500)).toEqual({ ok: false, reason: 'not-allowed' })
    expect(r.act('s3', { type: 'inc' }, 1500)).toEqual({ ok: false, reason: 'not-seat' })
    const out = r.drain()
    expect(out.events).toHaveLength(1)
    expect(r.viewFor(a, out.events)?.events).toHaveLength(1)
    expect(r.viewFor('s2', out.events)?.events).toHaveLength(0)
    expect(r.viewFor('table', out.events)?.view).toEqual({
      kind: 'table',
      total: 1,
      finished: false,
    })
  })

  it('bots jogam no tempo e o prazo encerra a partida (evento-chave grava já)', () => {
    const { r } = started()
    expect(r.nextWake()).toBeGreaterThan(1000)
    for (let t = 1000; t <= 62_000; t += 500) r.tick(t)
    expect(r.data.phase).toBe('finished')
    expect((r.data.game?.score.s3 ?? 0) > 20).toBe(true)
    const out = r.drain()
    expect(out.persistNow).toBe(true)
    expect(r.nextWake()).toBeNull()
    expect(r.act('s1', { type: 'inc' }, 63_000)).toEqual({ ok: false, reason: 'wrong-phase' })
  })

  it('prazo vencido é aplicado antes da ação da pessoa', () => {
    const { r, a } = started()
    expect(r.act(a, { type: 'inc' }, 70_000)).toEqual({ ok: false, reason: 'wrong-phase' })
    expect(r.data.phase).toBe('finished')
  })
})

describe('desconexão (spec, seção 10)', () => {
  it('fora do ar → bot assume depois de 20 s → a pessoa volta e retoma', () => {
    const { r, a } = started()
    r.connect(a)
    r.connect('s2')
    r.disconnect(a, 2000)
    expect(r.drain().notices).toEqual([{ kind: 'seat-away', seat: a }])
    expect(r.nextWake()).toBeLessThanOrEqual(22_000)
    r.tick(21_999)
    expect(r.isBotControlled(a)).toBe(false)
    r.tick(22_000)
    expect(r.isBotControlled(a)).toBe(true)
    expect(r.drain().notices).toEqual([{ kind: 'bot-took-over', seat: a }])
    expect(r.act(a, { type: 'inc' }, 22_100)).toEqual({ ok: false, reason: 'bot-controlled' })
    expect(r.status().bots).toContain(a)
    r.connect(a)
    expect(r.drain().notices).toEqual([{ kind: 'player-returned', seat: a }])
    expect(r.act(a, { type: 'inc' }, 23_000)).toEqual({ ok: true })
  })

  it('quem volta antes dos 20 s não perde o assento para o bot', () => {
    const { r, a } = started()
    r.connect(a)
    r.disconnect(a, 2000)
    r.tick(10_000)
    r.connect(a)
    r.tick(30_000)
    expect(r.isBotControlled(a)).toBe(false)
  })

  it('a mesa que cai não pausa a partida; só gera avisos', () => {
    const r = room('table')
    r.connect('table')
    r.join('h1')
    r.join('h2')
    r.lobby('s1', { type: 'add-bot' }, 0)
    r.lobby('s1', { type: 'start' }, 0)
    r.drain()
    r.disconnect('table', 1000)
    r.tick(5000)
    r.connect('table')
    expect(r.drain().notices).toEqual([{ kind: 'table-away' }, { kind: 'table-back' }])
    expect(r.status().tableOnline).toBe(true)
    expect(r.data.phase).toBe('playing')
  })

  it('o estado da sala sobrevive a JSON (gravação) e continua igual', () => {
    const { r, a } = started()
    r.act(a, { type: 'inc' }, 1200)
    r.tick(5000)
    const copy = new RoomCore(toyGame, RULES, toyNicknames, JSON.parse(JSON.stringify(r.data)))
    r.tick(9000)
    copy.tick(9000)
    expect(copy.data).toEqual(r.data)
  })
})

describe('tokens, códigos e limites', () => {
  it('token tem 43 caracteres base64url e o hash é SHA-256 em hex', async () => {
    const token = tokenFromBytes(new Uint8Array(32).fill(255))
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(token).toBe('_'.repeat(42) + '8')
    expect(tokenFromBytes(Uint8Array.from({ length: 32 }, (_, i) => i))).toBe(
      'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8',
    )
    const hash = await hashToken(token, subtle)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hash).not.toContain(token)
    expect(sameHash(hash, await hashToken(token, subtle))).toBe(true)
    expect(sameHash(hash, '0'.repeat(64))).toBe(false)
  })

  it('código sempre com 6 caracteres válidos', () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 32, maxLength: 32 }), (bytes) => {
        const code = roomCodeFromBytes(bytes)
        if (code !== null) expect(code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/)
      }),
    )
    expect(roomCodeFromBytes(new Uint8Array(32).fill(255))).toBeNull()
  })

  it('limite de mensagens por janela', () => {
    const limit = { windowMs: 10_000, max: 3 }
    let counter = EMPTY_COUNTER
    const allowed: boolean[] = []
    for (const t of [100, 200, 300, 400, 10_100]) {
      const r = countMessage(counter, t, limit)
      counter = r.counter
      allowed.push(r.allowed)
    }
    expect(allowed).toEqual([true, true, true, false, true])
  })
})
