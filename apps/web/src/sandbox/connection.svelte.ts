// Conexões das telas do sandbox: local (mesmo navegador) ou em rede local (canal do Vite).
// As telas só leem `update` (a visão filtrada que o anfitrião mandou) e enviam ações.
import type { Action, RejectReason, SeatId, Viewer } from '@who-made-the-mess/engine'
import { Connection, type Update } from '../game/connection.svelte.ts'
import type { SandboxHost, SandboxOptions } from './host.ts'
import { LAN_EVENT, type LanRequest, type Lobby } from './lan.ts'

/** Tela ligada direto a um anfitrião no mesmo navegador (página do sandbox). */
export class LocalConnection extends Connection {
  private readonly host: SandboxHost
  private readonly viewer: Viewer
  private readonly unsubscribe: () => void

  constructor(host: SandboxHost, viewer: Viewer) {
    super()
    this.host = host
    this.viewer = viewer
    this.unsubscribe = host.subscribe((events) => {
      const u = host.update(viewer, events)
      if (u) this.receive(u)
    })
    const first = host.update(viewer, [])
    if (first) this.receive(first)
  }

  act(action: Action): void {
    if (this.viewer === 'table') return
    const r = this.host.act(this.viewer, action)
    if (!r.ok) this.rejected(r.reason)
  }

  close(): void {
    this.unsubscribe()
  }
}

/** Identificador desta aba (não é segredo; só separa as abas no servidor do sandbox). */
function clientId(): string {
  const key = 'who-made-the-mess:sandbox-client'
  let id = sessionStorage.getItem(key)
  if (!id) {
    id = `c${Math.random().toString(36).slice(2, 10)}`
    sessionStorage.setItem(key, id)
  }
  return id
}

/** Tela em rede local: fala com o servidor do Vite (só em desenvolvimento). */
export class LanConnection extends Connection {
  lobby = $state<Lobby | null>(null)
  private readonly id = clientId()
  private viewer: Viewer | null

  constructor(viewer: Viewer | null) {
    super()
    this.viewer = viewer
    const hot = import.meta.hot
    if (!hot) throw new Error('O modo em rede local só existe com `vite dev`.')
    hot.on(LAN_EVENT.lobby, (lobby: Lobby) => {
      this.lobby = lobby
      this.viewer = lobby.you
    })
    hot.on(LAN_EVENT.update, (update: Update) => this.receive(update))
    hot.on(LAN_EVENT.rejected, (data: { reason: RejectReason }) => this.rejected(data.reason))
    // Ao reconectar (servidor reiniciado ou Wi-Fi), pede o assento de novo.
    hot.on('vite:ws:connect', () => {
      this.online = true
      this.hello()
    })
    hot.on('vite:ws:disconnect', () => (this.online = false))
    this.hello()
  }

  private send(req: LanRequest): void {
    import.meta.hot?.send('who-made-the-mess:request', req)
  }

  hello(viewer: Viewer | null = this.viewer): void {
    this.viewer = viewer
    this.send({ type: 'hello', clientId: this.id, viewer })
  }

  claim(seat: SeatId): void {
    this.hello(seat)
  }

  act(action: Action): void {
    this.send({ type: 'act', clientId: this.id, action })
  }

  start(options: SandboxOptions): void {
    this.send({ type: 'start', clientId: this.id, options })
  }

  setSpeed(speed: number): void {
    this.send({ type: 'speed', clientId: this.id, speed })
  }

  setPaused(paused: boolean): void {
    this.send({ type: 'pause', clientId: this.id, paused })
  }

  setBot(seat: SeatId, on: boolean): void {
    this.send({ type: 'bot', clientId: this.id, seat, on })
  }
}
