// Tela acesa durante a partida (Screen Wake Lock API), com degradação elegante: onde a API não
// existe (navegadores antigos, página sem HTTPS), nada acontece e a tela mostra uma dica.
// O navegador solta o bloqueio quando a página some (aba trocada, tela apagada); ao voltar,
// pede de novo.

interface Sentinel {
  release(): Promise<void>
  addEventListener(type: 'release', listener: () => void): void
}

export interface WakeLockHost {
  navigator: { wakeLock?: { request(type: 'screen'): Promise<Sentinel> } }
  document: {
    visibilityState: string
    addEventListener(type: 'visibilitychange', listener: () => void): void
    removeEventListener(type: 'visibilitychange', listener: () => void): void
  }
}

/** O aparelho deixa pedir a tela acesa? (Precisa de HTTPS ou localhost.) */
export function wakeLockSupported(host: Pick<WakeLockHost, 'navigator'>): boolean {
  return typeof host.navigator.wakeLock?.request === 'function'
}

/** Mantém a tela acesa até `stop()`. Erros (bateria fraca, permissão) são ignorados. */
export function keepScreenOn(host: WakeLockHost): () => void {
  const api = host.navigator.wakeLock
  if (!api || typeof api.request !== 'function') return () => undefined
  let sentinel: Sentinel | null = null
  let pending = false
  let stopped = false

  const acquire = (): void => {
    if (stopped || sentinel || pending || host.document.visibilityState !== 'visible') return
    pending = true
    api.request('screen').then(
      (s) => {
        pending = false
        if (stopped) {
          void s.release().catch(() => undefined)
          return
        }
        sentinel = s
        s.addEventListener('release', () => {
          if (sentinel === s) sentinel = null
        })
      },
      () => {
        pending = false
      },
    )
  }
  const onVisibility = (): void => acquire()

  host.document.addEventListener('visibilitychange', onVisibility)
  acquire()
  return () => {
    stopped = true
    host.document.removeEventListener('visibilitychange', onVisibility)
    const s = sentinel
    sentinel = null
    if (s) void s.release().catch(() => undefined)
  }
}
