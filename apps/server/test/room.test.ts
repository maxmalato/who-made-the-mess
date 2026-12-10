// Sala de ponta a ponta no runtime da Cloudflare (workerd): criar, entrar, lobby, partida,
// recusas, desconexão com bot e volta, mesa que cai e volta, limites, expiração e o teste de
// vazamento sobre as mensagens realmente enviadas, nos dois modos (spec, seção 12).
import { env } from 'cloudflare:workers'
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'
import type { GameState, SeatView, TableView, Viewer } from '@who-made-the-mess/engine'
import { gameData, roomParams } from '@who-made-the-mess/content'
import { assertNoLeak } from '../../../packages/engine/test/support/leak.ts'
import type { Room } from '../src/room.ts'
import { USAGE_NAME, Usage, utcDay } from '../src/usage.ts'
import { TestClient, createRoom } from './support/client.ts'

/** Acesso aos campos internos da sala (só nos testes). */
interface RoomInternals {
  core: {
    data: { game: GameState | null; phase: string; seats: { id: string }[] }
    tick(now: number): void
  } | null
  activeAt: number
  wakeTimer: ReturnType<typeof setTimeout> | null
  scheduleWake(): void
  afterChange(): Promise<void>
  persist(): Promise<void>
}

const stub = (code: string) => env.ROOM.get(env.ROOM.idFromName(code))

async function internals<T>(code: string, fn: (room: RoomInternals) => T | Promise<T>): Promise<T> {
  return runInDurableObject(stub(code), (instance: Room) =>
    fn(instance as unknown as RoomInternals),
  )
}

/** Chaves do estado interno que nunca podem aparecer em mensagem nenhuma. */
const FORBIDDEN = [
  '"rng"',
  '"players"',
  '"seed"',
  '"config"',
  '"inst"',
  '"solution"',
  '"tokenHash"',
]

/**
 * Vazamento (spec, seção 12) sobre as mensagens realmente enviadas: toda mensagem recebida passa
 * pelas checagens sem estado (chaves internas, visão certa, eventos só para quem pode ver); depois
 * a sala é congelada (sem bots nem prazos) e a visão atual é conferida contra o estado completo.
 */
async function checkNoLeak(code: string, viewers: [Viewer, TestClient][]): Promise<void> {
  const game = await internals(code, (r) => {
    // Congela a sala: sem temporizador, nem bots nem prazos mudam o estado.
    if (r.wakeTimer !== null) clearTimeout(r.wakeTimer)
    r.wakeTimer = null
    r.scheduleWake = () => undefined
    return r.core?.data.game ?? null
  })
  expect(game).not.toBeNull()
  const state = game as GameState
  for (const [viewer, client] of viewers) {
    const before = client.received.length
    client.send({ t: 'resync' })
    const fresh = await client.next('state', (m) => client.received.indexOf(m) >= before)
    assertNoLeak(state, viewer, fresh.view as SeatView | TableView)
    const states = client.all('state')
    for (const msg of states) {
      const view = msg.view as SeatView | TableView
      if (viewer === 'table') expect(view.kind).toBe('table')
      else expect((view as SeatView).me.seat).toBe(viewer)
      for (const event of msg.events) {
        if (event.to.kind === 'seats') expect(event.to.seats).toContain(viewer)
      }
    }
    for (const msg of client.received) {
      const json = JSON.stringify(msg)
      for (const key of FORBIDDEN) expect(json).not.toContain(key)
      for (const n of state.rng) if (n >= 100_000_000) expect(json).not.toContain(String(n))
    }
  }
}

/** Sala só com celulares: anfitrião + 2 pessoas + 2 bots, já começada. */
async function startedPhones() {
  const { code, token } = await createRoom('phones')
  const host = await TestClient.player(code, token, 'Ana')
  const b = await TestClient.player(code, null, 'Bruno')
  const c = await TestClient.player(code, null, 'Carla')
  host.send({ t: 'lobby', cmd: { type: 'add-bot' } })
  host.send({ t: 'lobby', cmd: { type: 'add-bot' } })
  await host.next('lobby', (m) => m.lobby.seats.length === 5)
  host.send({ t: 'lobby', cmd: { type: 'start' } })
  for (const p of [host, b, c]) await p.next('state')
  return { code, host, b, c }
}

describe('sala só com celulares', () => {
  it('quem cria é o anfitrião; quem entra recebe assento e token e digita o nome', async () => {
    const { code, token } = await createRoom('phones')
    const host = await TestClient.join(code, token)
    expect(host.welcome.you).toBe('s1')
    expect(host.welcome.token).toBeNull()
    const lobby = (await host.next('lobby')).lobby
    expect(lobby.hostSeat).toBe('s1')
    expect(lobby.tableOnline).toBeNull()
    expect(lobby.seats[0]?.nickname).toBe('')
    host.send({ t: 'lobby', cmd: { type: 'set-name', name: 'Porra' } })
    expect((await host.next('rejected')).reason).toBe('name-blocked')
    host.send({ t: 'lobby', cmd: { type: 'set-name', name: 'Lu' } })
    expect((await host.next('rejected')).reason).toBe('name-short')
    await host.setName('Ana')

    const guest = await TestClient.join(code, null)
    expect(guest.welcome.you).toBe('s2')
    expect(guest.welcome.token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const seen = await host.next('lobby', (m) => m.lobby.seats.length === 2)
    expect(seen.lobby.seats.map((s) => s.connected)).toEqual([true, true])
    expect(seen.lobby.canStart).toBe(false)
  })

  it('só o anfitrião configura; opções inválidas e início cedo são recusados', async () => {
    const { code, token } = await createRoom('phones')
    const host = await TestClient.join(code, token)
    const guest = await TestClient.join(code, null)
    guest.send({ t: 'lobby', cmd: { type: 'add-bot' } })
    expect((await guest.next('rejected')).reason).toBe('not-host')
    host.send({ t: 'lobby', cmd: { type: 'set-options', options: { partyMs: 1 } } })
    expect((await host.next('rejected')).reason).toBe('invalid-options')
    host.send({ t: 'lobby', cmd: { type: 'set-options', options: { partyMs: 600_000 } } })
    expect(
      (await guest.next('lobby', (m) => m.lobby.options.partyMs === 600_000)).lobby,
    ).toBeTruthy()
    host.send({ t: 'lobby', cmd: { type: 'start' } })
    expect((await host.next('rejected')).reason).toBe('not-enough-seats')
  })

  it('partida: cada um recebe só a própria visão; nada vaza', async () => {
    const { code, host, b, c } = await startedPhones()
    const view = (await host.next('state')).view as SeatView
    const to = view.room.doors.find((d) => !d.locked)?.to
    host.send({ t: 'action', action: { type: 'move', to } })
    await host.next('state', (m) => (m.view as SeatView).me.movingTo !== null)
    host.send({ t: 'action', action: { type: 'move', to: 'roof' } })
    expect((await host.next('rejected')).reason).toBe('invalid-action')
    // Deixa os bots jogarem um pouco antes de conferir.
    await new Promise((r) => setTimeout(r, 1500))
    await checkNoLeak(code, [
      ['s1', host],
      ['s2', b],
      ['s3', c],
    ])
  })

  it('ninguém entra depois do início; token errado e versão errada fecham a conexão', async () => {
    const { code } = await startedPhones()
    const late = await TestClient.open(code)
    late.send({ t: 'hello', v: 1, token: null })
    expect((await late.next('error')).code).toBe('game-started')
    const wrong = await TestClient.open(code)
    wrong.send({ t: 'hello', v: 1, token: 'A'.repeat(43) })
    expect((await wrong.next('error')).code).toBe('bad-token')
    const old = await TestClient.open(code)
    old.send({ t: 'hello', v: 99, token: null })
    expect((await old.next('error')).code).toBe('version')
    const junk = await TestClient.open(code)
    junk.sendRaw('{"t":"action"')
    expect((await junk.next('error')).code).toBe('bad-message')
  })

  it('cai → aviso → bot assume → a pessoa volta com o token e retoma', async () => {
    const { code, host, b } = await startedPhones()
    const bToken = b.welcome.token as string
    b.close()
    const away = await host.next('state', (m) => m.notices.some((n) => n.kind === 'seat-away'))
    expect(away.notices).toContainEqual({ kind: 'seat-away', seat: 's2' })
    await internals(code, async (r) => {
      r.core?.tick(Date.now() + roomParams.botTakeoverMs + 10)
      await r.afterChange()
    })
    const took = await host.next('state', (m) => m.notices.some((n) => n.kind === 'bot-took-over'))
    expect(took.room.bots).toContain('s2')

    const back = await TestClient.join(code, bToken)
    expect(back.welcome.you).toBe('s2')
    const mine = await back.next('state')
    expect(mine.bot).toBe(false)
    const returned = await host.next('state', (m) =>
      m.notices.some((n) => n.kind === 'player-returned'),
    )
    expect(returned.room.bots).not.toContain('s2')
  })

  it('a conexão nova do mesmo assento substitui a antiga', async () => {
    const { code, token } = await createRoom('phones')
    const first = await TestClient.join(code, token)
    const second = await TestClient.join(code, token)
    expect((await first.next('error')).code).toBe('replaced')
    expect(second.welcome.you).toBe('s1')
  })

  it('quem sai no lobby libera o assento e passa o anfitrião', async () => {
    const { code, token } = await createRoom('phones')
    const host = await TestClient.join(code, token)
    const guest = await TestClient.join(code, null)
    host.send({ t: 'lobby', cmd: { type: 'leave' } })
    const after = await guest.next('lobby', (m) => m.lobby.seats.length === 1)
    expect(after.lobby.hostSeat).toBe('s2')
    await host.waitClosed()
  })

  it('depois do fim: o anfitrião leva todos de volta ao lobby e quem quiser sai', async () => {
    const { code, host, b, c } = await startedPhones()
    // Faz o relógio da festa zerar (o motor aplica o prazo vencido).
    await internals(code, async (r) => {
      r.core?.tick(Date.now() + 20 * 60_000)
      await r.afterChange()
    })
    for (const p of [host, b, c]) await p.next('lobby', (m) => m.lobby.phase === 'finished')
    const over = await host.next('state', (m) => (m.view as SeatView).result !== null)
    expect((over.view as SeatView).result?.reason).toBe('clock')
    b.send({ t: 'lobby', cmd: { type: 'play-again' } })
    expect((await b.next('rejected')).reason).toBe('not-host')
    c.send({ t: 'lobby', cmd: { type: 'leave' } })
    await c.waitClosed()
    host.send({ t: 'lobby', cmd: { type: 'play-again' } })
    const back = await b.next('lobby', (m) => m.lobby.phase === 'lobby')
    expect(back.lobby.seats.map((s) => s.nickname).slice(0, 2)).toEqual(['Ana', 'Bruno'])
    expect(back.lobby.seats).toHaveLength(4)
    // Uma pessoa nova pode entrar de novo, e a revanche começa com novos papéis.
    await TestClient.player(code, null, 'Diego')
    await host.next('lobby', (m) => m.lobby.canStart)
    host.send({ t: 'lobby', cmd: { type: 'start' } })
    const again = await b.next('state', (m) => (m.view as SeatView).result === null)
    expect((again.view as SeatView).me.seat).toBe('s2')
  })

  it('conexões sem identificação têm teto e não contam como alguém na sala', async () => {
    const { code } = await createRoom('phones')
    const max = gameData.rules.players.max + 1 + 4
    const open: TestClient[] = []
    for (let i = 0; i < max; i++) open.push(await TestClient.open(code))
    await expect(TestClient.open(code)).rejects.toThrow('503')
    const identified = await internals(code, (r) =>
      (r as unknown as { identifiedSockets(): number }).identifiedSockets(),
    )
    expect(identified).toBe(0)
    for (const c of open) c.close()
  })

  it('limite de mensagens: avisa e depois fecha', async () => {
    const { code, token } = await createRoom('phones')
    const host = await TestClient.join(code, token)
    for (let i = 0; i < roomParams.messages.max * 2 + 5; i++) host.send({ t: 'resync' })
    expect((await host.next('rejected', (m) => m.reason === 'rate-limited')).reason).toBe(
      'rate-limited',
    )
    expect((await host.next('error')).code).toBe('rate-limited')
  })
})

describe('sala com mesa', () => {
  it('a mesa entra com o próprio token, não joga e não comanda o lobby; nada vaza', async () => {
    const { code, token } = await createRoom('table')
    const table = await TestClient.join(code, token)
    expect(table.welcome.you).toBe('table')
    const phones = [
      await TestClient.player(code, null, 'Ana'),
      await TestClient.player(code, null, 'Bruno'),
      await TestClient.player(code, null, 'Carla'),
    ]
    const lobby = await table.next('lobby', (m) => m.lobby.seats.length === 3)
    expect(lobby.lobby.hostSeat).toBe('s1')
    expect(lobby.lobby.tableOnline).toBe(true)
    table.send({ t: 'lobby', cmd: { type: 'start' } })
    expect((await table.next('rejected')).reason).toBe('not-seat')
    const host = phones[0] as TestClient
    host.send({ t: 'lobby', cmd: { type: 'add-bot' } })
    host.send({ t: 'lobby', cmd: { type: 'add-bot' } })
    await host.next('lobby', (m) => m.lobby.canStart)
    host.send({ t: 'lobby', cmd: { type: 'start' } })
    await table.next('state')
    table.send({ t: 'action', action: { type: 'ring-bell' } })
    expect((await table.next('rejected')).reason).toBe('not-seat')
    await new Promise((r) => setTimeout(r, 1500))
    await checkNoLeak(code, [
      ['table', table],
      ...phones.map((p, i): [Viewer, TestClient] => [`s${i + 1}`, p]),
    ])
  })

  it('a mesa que cai não pausa a partida; os celulares recebem o aviso e a volta', async () => {
    const { code, token } = await createRoom('table')
    const table = await TestClient.join(code, token)
    const host = await TestClient.player(code, null, 'Ana')
    await TestClient.player(code, null, 'Bruno')
    await TestClient.player(code, null, 'Carla')
    host.send({ t: 'lobby', cmd: { type: 'add-bot' } })
    host.send({ t: 'lobby', cmd: { type: 'add-bot' } })
    await host.next('lobby', (m) => m.lobby.canStart)
    host.send({ t: 'lobby', cmd: { type: 'start' } })
    await host.next('state')
    table.close()
    const away = await host.next('state', (m) => m.notices.some((n) => n.kind === 'table-away'))
    expect(away.room.tableOnline).toBe(false)
    expect(await internals(code, (r) => r.core?.data.phase)).toBe('playing')
    const back = await TestClient.join(code, token)
    expect(back.welcome.you).toBe('table')
    const seen = await host.next('state', (m) => m.notices.some((n) => n.kind === 'table-back'))
    expect(seen.room.tableOnline).toBe(true)
  })
})

describe('tempo, expiração e uso', () => {
  it('o lobby parado expira no alarme: avisa, fecha e apaga tudo', async () => {
    const { code, token } = await createRoom('phones')
    const host = await TestClient.join(code, token)
    await internals(code, (r) => {
      r.activeAt = 0
    })
    expect(await runDurableObjectAlarm(stub(code))).toBe(true)
    expect((await host.next('error')).code).toBe('room-closed')
    const empty = await runInDurableObject(stub(code), (_i, state) => state.storage.get('room'))
    expect(empty).toBeUndefined()
  })

  it('a sala grava e se recupera: o estado gravado volta igual', async () => {
    const { code } = await startedPhones()
    const before = await internals(code, (r) => JSON.stringify(r.core?.data.seats))
    const stored = await runInDurableObject(stub(code), (_i, state) =>
      state.storage.get<{ data: { seats: unknown } }>('room'),
    )
    expect(JSON.stringify(stored?.data.seats)).toBe(before)
  })

  it('o chat da reunião nunca é gravado (só fica em memória)', async () => {
    const { code } = await startedPhones()
    const SECRET = 'texto-do-chat-de-teste'
    await internals(code, async (r) => {
      const core = r.core
      const game = core?.data.game
      if (!core || !game) throw new Error('sem partida')
      core.data.game = {
        ...game,
        meeting: {
          caller: 's1',
          reason: 'bell',
          findingVictim: null,
          findingRoom: null,
          startedAt: game.now,
          phase: 'chat',
          phaseEndsAt: game.now + 60_000,
          chat: [{ id: 1, from: 's1', at: game.now, kind: 'text', text: SECRET }],
          nextChatId: 2,
          votes: {},
          outcome: null,
        },
      } as GameState
      await r.persist()
      expect(core.data.game?.meeting?.chat).toHaveLength(1)
    })
    const stored = await runInDurableObject(stub(code), (_i, state) => state.storage.get('room'))
    expect(JSON.stringify(stored)).not.toContain(SECRET)
    expect((stored as { data: { game: GameState } }).data.game.meeting?.chat).toEqual([])
  })

  it('servidor cheio: passou do teto do dia, a criação responde 503', async () => {
    const usage = env.USAGE.get(env.USAGE.idFromName(USAGE_NAME))
    await runInDurableObject(usage, async (_i: Usage, state) => {
      await state.storage.put('count', {
        day: utcDay(Date.now()),
        rooms: roomParams.usage.maxRoomsPerDay,
        games: 0,
      })
    })
    await expect(createRoom('phones')).rejects.toThrow('503')
    await runInDurableObject(usage, (_i: Usage, state) => state.storage.deleteAll())
  })
})
