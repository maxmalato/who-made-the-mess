import { describe, expect, it } from 'vitest'
import { keepScreenOn, wakeLockSupported, type WakeLockHost } from '../src/lib/wake-lock.ts'

// Aparelho de mentira: conta os pedidos e deixa simular a tela apagando e voltando.
function fakeHost(opts: { fail?: boolean } = {}) {
  const listeners = new Set<() => void>()
  const sentinels: { released: boolean; onRelease: (() => void) | null }[] = []
  const host = {
    navigator: {
      wakeLock: {
        request: async () => {
          if (opts.fail) throw new Error('NotAllowedError')
          const s = { released: false, onRelease: null as (() => void) | null }
          sentinels.push(s)
          return {
            release: async () => {
              s.released = true
            },
            addEventListener: (_: 'release', fn: () => void) => {
              s.onRelease = fn
            },
          }
        },
      },
    },
    document: {
      visibilityState: 'visible',
      addEventListener: (_: 'visibilitychange', fn: () => void) => listeners.add(fn),
      removeEventListener: (_: 'visibilitychange', fn: () => void) => listeners.delete(fn),
    },
  }
  const setVisible = (visible: boolean): void => {
    host.document.visibilityState = visible ? 'visible' : 'hidden'
    if (!visible) for (const s of sentinels) s.onRelease?.() // o navegador solta sozinho
    for (const fn of listeners) fn()
  }
  return { host: host as WakeLockHost, sentinels, listeners, setVisible }
}

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

describe('tela acesa (Wake Lock)', () => {
  it('pede a tela acesa, pede de novo ao voltar e solta no fim', async () => {
    const f = fakeHost()
    expect(wakeLockSupported(f.host)).toBe(true)
    const stop = keepScreenOn(f.host)
    await tick()
    expect(f.sentinels).toHaveLength(1)
    f.setVisible(false)
    await tick()
    expect(f.sentinels).toHaveLength(1) // escondida: não pede
    f.setVisible(true)
    await tick()
    expect(f.sentinels).toHaveLength(2)
    stop()
    await tick()
    expect(f.sentinels[1]?.released).toBe(true)
    expect(f.listeners.size).toBe(0)
  })

  it('sem a API, não faz nada e não quebra', () => {
    const host = {
      navigator: {},
      document: {
        visibilityState: 'visible',
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    } satisfies WakeLockHost
    expect(wakeLockSupported(host)).toBe(false)
    expect(() => keepScreenOn(host)()).not.toThrow()
  })

  it('se o pedido for recusado, segue sem erro', async () => {
    const f = fakeHost({ fail: true })
    const stop = keepScreenOn(f.host)
    await tick()
    expect(f.sentinels).toHaveLength(0)
    stop()
  })

  it('se parar antes de o pedido voltar, solta logo', async () => {
    const f = fakeHost()
    const stop = keepScreenOn(f.host)
    stop()
    await tick()
    expect(f.sentinels[0]?.released).toBe(true)
  })
})
