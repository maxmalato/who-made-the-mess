import { gameData } from '@who-made-the-mess/content'
import type { SeatView } from '@who-made-the-mess/engine'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SandboxHost, defaultOptions, type Timers, type Update } from '../src/sandbox/host.ts'
import { BOT_TAKEOVER_MS, LAN_EVENT, createLanServer, type Lobby } from '../src/sandbox/lan.ts'

/** Relógio real falso: o teste avança o tempo e dispara os temporizadores vencidos. */
function fakeTimers() {
  let real = 0
  let next = 1
  const pending = new Map<number, { at: number; fn: () => void }>()
  const timers: Timers = {
    realNow: () => real,
    setTimeout: (fn, ms) => {
      const id = next++
      pending.set(id, { at: real + ms, fn })
      return id
    },
    clearTimeout: (id) => pending.delete(id as number),
  }
  function runFor(ms: number): void {
    const end = real + ms
    for (;;) {
      const due = [...pending.entries()].sort((a, b) => a[1].at - b[1].at)[0]
      if (!due || due[1].at > end) break
      pending.delete(due[0])
      real = Math.max(real, due[1].at)
      due[1].fn()
    }
    real = end
  }
  return { timers, runFor }
}

/** Cliente falso do canal do Vite: guarda o que recebeu. */
function fakeClient() {
  const got: { event: string; payload: unknown }[] = []
  return {
    got,
    send: (event: string, payload: unknown) => got.push({ event, payload }),
    last<T>(event: string): T | undefined {
      return got.filter((g) => g.event === event).at(-1)?.payload as T | undefined
    },
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('anfitrião do sandbox', () => {
  it('uma partida só com bots, em velocidade 8×, chega ao fim', () => {
    const { timers, runFor } = fakeTimers()
    const host = new SandboxHost(gameData, timers)
    host.start({ ...defaultOptions(gameData), seats: 8, seed: 3 }, 'all')
    host.setSpeed(8)
    for (let i = 0; i < 400 && host.state?.phase !== 'finished'; i++) runFor(5000)
    expect(host.state?.phase).toBe('finished')
    expect(host.state?.result).not.toBeNull()
  })

  it('pausado, o relógio não anda e nenhuma ação vale', () => {
    const { timers, runFor } = fakeTimers()
    const host = new SandboxHost(gameData, timers)
    host.start(defaultOptions(gameData))
    runFor(1000)
    host.setPaused(true)
    const t0 = host.clock.now()
    runFor(10_000)
    expect(host.clock.now()).toBe(t0)
    expect(host.act('s1', { type: 'move', to: 'kitchen' })).toEqual({
      ok: false,
      reason: 'wrong-phase',
    })
    host.setPaused(false)
    expect(host.act('s1', { type: 'move', to: 'kitchen' })).toEqual({ ok: true })
  })

  it('a velocidade multiplica o tempo de jogo', () => {
    const { timers, runFor } = fakeTimers()
    const host = new SandboxHost(gameData, timers)
    host.start(defaultOptions(gameData))
    host.setSpeed(4)
    runFor(1000)
    expect(host.clock.now()).toBe(4000)
  })

  it('cada visão é a do próprio assento; a mesa recebe a visão pública', () => {
    const host = new SandboxHost(gameData, fakeTimers().timers)
    host.start(defaultOptions(gameData))
    const seat = host.update('s2', []) as Update
    expect(seat.view.kind).toBe('seat')
    expect((seat.view as SeatView).me.seat).toBe('s2')
    const table = host.update('table', []) as Update
    expect(table.view.kind).toBe('table')
    expect(JSON.stringify(table.view)).not.toMatch(/"side"|"room":"|"tasks"/)
  })
})

describe('servidor do sandbox em rede local', () => {
  it('um assento só tem um dono, e cada cliente recebe só a própria visão', () => {
    const lan = createLanServer(gameData, fakeTimers().timers)
    const ana = fakeClient()
    const intruder = fakeClient()
    const table = fakeClient()
    lan.handle({ type: 'hello', clientId: 'a', viewer: 's1' }, ana)
    lan.handle({ type: 'hello', clientId: 'x', viewer: 's1' }, intruder)
    lan.handle({ type: 'hello', clientId: 't', viewer: 'table' }, table)
    expect(ana.last<Lobby>(LAN_EVENT.lobby)?.you).toBe('s1')
    expect(intruder.last<Lobby>(LAN_EVENT.lobby)?.you).toBeNull()

    lan.handle({ type: 'start', clientId: 't', options: defaultOptions(gameData) }, table)
    expect(lan.host.isBot('s1')).toBe(false)
    expect(lan.host.isBot('s2')).toBe(true)

    lan.handle({ type: 'act', clientId: 'a', action: { type: 'move', to: 'kitchen' } }, ana)
    const mine = ana.got.filter((g) => g.event === LAN_EVENT.update).map((g) => g.payload as Update)
    expect(mine.length).toBeGreaterThan(0)
    for (const u of mine) expect((u.view as SeatView).me.seat).toBe('s1')
    expect(intruder.got.some((g) => g.event === LAN_EVENT.update)).toBe(false)
    for (const g of table.got.filter((x) => x.event === LAN_EVENT.update))
      expect((g.payload as Update).view.kind).toBe('table')

    // Ação de quem não tem assento é ignorada; recusa do motor volta só para quem pediu.
    const before = lan.host.state
    lan.handle({ type: 'act', clientId: 'x', action: { type: 'move', to: 'hall' } }, intruder)
    expect(lan.host.state).toBe(before)
    lan.handle({ type: 'act', clientId: 'a', action: { type: 'move', to: 'attic' } }, ana)
    expect(ana.last<{ reason: string }>(LAN_EVENT.rejected)).toBeDefined()
  })

  it('quem cai por mais de BOT_TAKEOVER_MS é trocado por um bot e volta ao reconectar', () => {
    vi.useFakeTimers()
    const lan = createLanServer(gameData, fakeTimers().timers)
    const ana = fakeClient()
    lan.handle({ type: 'hello', clientId: 'a', viewer: 's1' }, ana)
    lan.handle({ type: 'start', clientId: 'a', options: defaultOptions(gameData) }, ana)
    lan.disconnect(ana)
    vi.advanceTimersByTime(BOT_TAKEOVER_MS - 1)
    expect(lan.host.isBot('s1')).toBe(false)
    vi.advanceTimersByTime(1)
    expect(lan.host.isBot('s1')).toBe(true)
    const back = fakeClient()
    lan.handle({ type: 'hello', clientId: 'a', viewer: 's1' }, back)
    expect(lan.host.isBot('s1')).toBe(false)
  })
})
