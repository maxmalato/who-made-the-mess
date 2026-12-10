// Cliente de teste: abre o WebSocket da sala pelo Worker e guarda as mensagens recebidas.
import { exports } from 'cloudflare:workers'
import { PROTOCOL_VERSION, type ClientMessage } from '@who-made-the-mess/protocol'
import type { Outgoing } from '../../src/room.ts'

export const ORIGIN = 'https://example.com'

/** Cada pedido vem de um endereço diferente (documentação, 192.0.2.0/24): não esbarra no limite. */
let nextIp = 1
export const testIp = (): string => `192.0.2.${(nextIp++ % 250) + 1}`

export async function createRoom(
  mode: 'table' | 'phones',
  init: RequestInit = {},
): Promise<{ code: string; token: string }> {
  const res = await exports.default.fetch(`${ORIGIN}/api/rooms`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, 'cf-connecting-ip': testIp() },
    body: JSON.stringify({ mode, locale: 'pt-BR' }),
    ...init,
  })
  const body = (await res.json()) as { ok: boolean; code: string; token: string }
  if (!body.ok) throw new Error(`createRoom: ${res.status}`)
  return body
}

export class TestClient {
  readonly received: Outgoing[] = []
  /** Até onde `next` já leu: cada mensagem é consumida uma vez, em ordem. */
  private cursor = 0
  closed: { code: number; reason: string } | null = null
  private waiters: (() => void)[] = []
  private readonly ws: WebSocket

  private constructor(ws: WebSocket) {
    this.ws = ws
    ws.addEventListener('message', (e) => {
      this.received.push(JSON.parse(e.data as string) as Outgoing)
      this.wake()
    })
    ws.addEventListener('close', (e) => {
      this.closed = { code: e.code, reason: e.reason }
      this.wake()
    })
  }

  static async open(code: string): Promise<TestClient> {
    const res = await exports.default.fetch(`${ORIGIN}/api/rooms/${code}/ws`, {
      headers: { Upgrade: 'websocket', origin: ORIGIN, 'cf-connecting-ip': testIp() },
    })
    const ws = res.webSocket
    if (!ws) throw new Error(`Sem WebSocket: ${res.status}`)
    ws.accept()
    return new TestClient(ws)
  }

  /** Abre e manda o `hello` (token `null` = assento novo). Espera o `welcome`. */
  static async join(code: string, token: string | null): Promise<TestClient> {
    const c = await TestClient.open(code)
    c.send({ t: 'hello', v: PROTOCOL_VERSION, token })
    await c.next('welcome')
    return c
  }

  /** Pessoa nova que já digita o nome (como no lobby de verdade). */
  static async player(code: string, token: string | null, name: string): Promise<TestClient> {
    const c = await TestClient.join(code, token)
    await c.setName(name)
    return c
  }

  /** Digita o nome e espera o lobby com ele. */
  async setName(name: string): Promise<void> {
    this.send({ t: 'lobby', cmd: { type: 'set-name', name } })
    const you = this.welcome.you
    await this.next('lobby', (m) =>
      m.lobby.seats.some((s) => s.seat === you && s.nickname === name),
    )
  }

  send(msg: ClientMessage | Record<string, unknown>): void {
    this.ws.send(JSON.stringify(msg))
  }

  sendRaw(text: string): void {
    this.ws.send(text)
  }

  close(): void {
    this.ws.close(1000, 'bye')
  }

  get welcome(): Extract<Outgoing, { t: 'welcome' }> {
    return this.all('welcome')[0] as Extract<Outgoing, { t: 'welcome' }>
  }

  all<T extends Outgoing['t']>(t: T): Extract<Outgoing, { t: T }>[] {
    return this.received.filter((m): m is Extract<Outgoing, { t: T }> => m.t === t)
  }

  last<T extends Outgoing['t']>(t: T): Extract<Outgoing, { t: T }> | undefined {
    return this.all(t).at(-1)
  }

  /** Espera a próxima mensagem ainda não lida deste tipo (que satisfaça `pred`, se dado). */
  async next<T extends Outgoing['t']>(
    t: T,
    pred: (m: Extract<Outgoing, { t: T }>) => boolean = () => true,
    timeoutMs = 3000,
  ): Promise<Extract<Outgoing, { t: T }>> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      for (let i = this.cursor; i < this.received.length; i++) {
        const m = this.received[i] as Outgoing
        if (m.t === t && pred(m as Extract<Outgoing, { t: T }>)) {
          this.cursor = i + 1
          return m as Extract<Outgoing, { t: T }>
        }
      }
      if (this.closed && t !== 'error') throw new Error(`Fechado: ${this.closed.reason}`)
      const left = deadline - Date.now()
      if (left <= 0) throw new Error(`Esperando ${t}: tempo esgotado`)
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, left)
        this.waiters.push(() => {
          clearTimeout(timer)
          resolve()
        })
      })
    }
  }

  /** Espera a conexão fechar. */
  async waitClosed(timeoutMs = 3000): Promise<{ code: number; reason: string }> {
    const deadline = Date.now() + timeoutMs
    while (!this.closed) {
      const left = deadline - Date.now()
      if (left <= 0) throw new Error('A conexão não fechou')
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, left)
        this.waiters.push(() => {
          clearTimeout(timer)
          resolve()
        })
      })
    }
    return this.closed
  }

  private wake(): void {
    const waiters = this.waiters
    this.waiters = []
    for (const w of waiters) w()
  }
}
