// Modo em rede local do protótipo de sensação (só desenvolvimento).
// O servidor do Vite roda UM SandboxHost; cada celular na mesma Wi-Fi escolhe um assento e
// recebe SÓ a própria visão (viewFor) e os próprios eventos (eventsFor). A mesa recebe só o
// público. Não há senha: use apenas em rede de confiança (veja docs/feel-prototype.md).
import type { Action, GameData, RejectReason, SeatId, Viewer } from '@who-made-the-mess/engine'
import {
  SANDBOX_NAMES,
  SandboxHost,
  type SandboxOptions,
  type Timers,
  type Update,
} from './host.ts'

export const LAN_EVENT = {
  request: 'who-made-the-mess:request',
  lobby: 'who-made-the-mess:lobby',
  update: 'who-made-the-mess:update',
  rejected: 'who-made-the-mess:rejected',
} as const

export type LanRequest =
  | { type: 'hello'; clientId: string; viewer: Viewer | null }
  | { type: 'act'; clientId: string; action: Action }
  | { type: 'start'; clientId: string; options: SandboxOptions }
  | { type: 'speed'; clientId: string; speed: number }
  | { type: 'pause'; clientId: string; paused: boolean }
  | { type: 'bot'; clientId: string; seat: SeatId; on: boolean }

export interface LobbySeat {
  seat: SeatId
  nickname: string
  claimed: boolean
  bot: boolean
}

export interface Lobby {
  started: boolean
  options: SandboxOptions
  seats: LobbySeat[]
  /** Assento que este cliente ocupa (ou a mesa). */
  you: Viewer | null
}

/** Quem recebe as mensagens (o cliente WebSocket do Vite). */
export interface LanClient {
  send(event: string, payload: unknown): void
}

interface Conn {
  client: LanClient
  viewer: Viewer | null
  connected: boolean
}

/** Tempo sem conexão até um bot assumir o assento (regras, seção 2: cerca de 20 s). */
export const BOT_TAKEOVER_MS = 20_000

export function createLanServer(data: GameData, timers?: Timers) {
  const host = new SandboxHost(data, timers)
  const conns = new Map<string, Conn>()
  const takeovers = new Map<SeatId, ReturnType<typeof setTimeout>>()
  let started = false

  const seatIds = (): SeatId[] => Array.from({ length: host.options.seats }, (_, i) => `s${i + 1}`)
  const ownerOf = (seat: SeatId): string | null => {
    for (const [id, c] of conns) if (c.viewer === seat) return id
    return null
  }

  function lobbyFor(viewer: Viewer | null): Lobby {
    return {
      started,
      options: host.options,
      seats: seatIds().map((seat, i) => ({
        seat,
        nickname: SANDBOX_NAMES[i] ?? seat,
        claimed: ownerOf(seat) !== null,
        bot: started && host.isBot(seat),
      })),
      you: viewer,
    }
  }

  function sendLobby(): void {
    for (const c of conns.values()) c.client.send(LAN_EVENT.lobby, lobbyFor(c.viewer))
  }

  function sendUpdate(c: Conn, update: Update | null): void {
    if (update) c.client.send(LAN_EVENT.update, update)
  }

  host.subscribe((events) => {
    for (const c of conns.values()) {
      if (c.viewer !== null && c.connected) sendUpdate(c, host.update(c.viewer, events))
    }
  })

  function claim(id: string, client: LanClient, viewer: Viewer | null): void {
    const prev = conns.get(id)
    let granted: Viewer | null = viewer
    if (viewer !== null && viewer !== 'table') {
      const owner = ownerOf(viewer)
      const valid = seatIds().includes(viewer)
      if (!valid || (owner !== null && owner !== id)) granted = prev?.viewer ?? null
    }
    // Trocou de assento: o anterior fica livre (e vira bot se a partida já começou).
    if (prev?.viewer && prev.viewer !== 'table' && prev.viewer !== granted && started)
      host.setBot(prev.viewer, true)
    conns.set(id, { client, viewer: granted, connected: true })
    if (granted && granted !== 'table') {
      const pending = takeovers.get(granted)
      if (pending) clearTimeout(pending)
      takeovers.delete(granted)
      if (started) host.setBot(granted, false)
    }
    sendLobby()
    const c = conns.get(id) as Conn
    if (c.viewer) sendUpdate(c, host.update(c.viewer, []))
  }

  return {
    host,
    handle(req: LanRequest, client: LanClient): void {
      if (req.type === 'hello') return claim(req.clientId, client, req.viewer)
      const c = conns.get(req.clientId)
      if (!c) return
      c.client = client
      switch (req.type) {
        case 'act': {
          if (!c.viewer || c.viewer === 'table') return
          const r = host.act(c.viewer, req.action)
          if (!r.ok) client.send(LAN_EVENT.rejected, { reason: r.reason satisfies RejectReason })
          return
        }
        case 'start': {
          const claimed = new Set(
            [...conns.values()].map((x) => x.viewer).filter((v) => v && v !== 'table'),
          )
          started = true
          host.start(
            req.options,
            Array.from({ length: req.options.seats }, (_, i) => i).filter(
              (i) => !claimed.has(`s${i + 1}`),
            ),
          )
          // Quem ficou com assento além do novo total perde o assento.
          for (const x of conns.values())
            if (x.viewer && x.viewer !== 'table' && !seatIds().includes(x.viewer)) x.viewer = null
          sendLobby()
          return
        }
        case 'speed':
          return host.setSpeed(req.speed)
        case 'pause':
          return host.setPaused(req.paused)
        case 'bot':
          host.setBot(req.seat, req.on)
          return sendLobby()
      }
    },
    /** O celular caiu: depois de BOT_TAKEOVER_MS, um bot assume o assento. */
    disconnect(client: LanClient): void {
      for (const [id, c] of conns) {
        if (c.client !== client) continue
        c.connected = false
        const seat = c.viewer
        if (seat && seat !== 'table' && started) {
          takeovers.set(
            seat,
            setTimeout(() => {
              takeovers.delete(seat)
              if (conns.get(id)?.connected === false) host.setBot(seat, true)
            }, BOT_TAKEOVER_MS),
          )
        }
      }
    },
  }
}

export type LanServer = ReturnType<typeof createLanServer>
