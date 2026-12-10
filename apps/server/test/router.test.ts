import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { statusResponse } from '../src/router.ts'
import { ORIGIN, createRoom } from './support/client.ts'

describe('rotas do Worker', () => {
  it('responde ao /health e 404 para rotas desconhecidas', async () => {
    const health = await exports.default.fetch(`${ORIGIN}/health`)
    expect(health.status).toBe(200)
    expect(await health.text()).toBe('ok')
    const missing = await exports.default.fetch(`${ORIGIN}/api/nada`)
    expect(missing.status).toBe(404)
  })

  it('/api/status: funciona ou, se os Durable Objects falham (limite diário), servidor cheio', async () => {
    const ok = await exports.default.fetch(`${ORIGIN}/api/status`)
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ ok: true })
    const full = await statusResponse(() => Promise.reject(new Error('limite diário')))
    expect(full.status).toBe(503)
    expect(await full.json()).toEqual({ ok: false, error: 'server-full' })
  })

  it('cria sala com código de 6 caracteres e token de 43', async () => {
    const room = await createRoom('table')
    expect(room.code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/)
    expect(room.token).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it('recusa pedido inválido, de outro site ou com método errado', async () => {
    const post = (body: string, origin = ORIGIN) =>
      exports.default.fetch(`${ORIGIN}/api/rooms`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin },
        body,
      })
    expect((await post('{')).status).toBe(400)
    expect((await post(JSON.stringify({ mode: 'tv', locale: 'pt-BR' }))).status).toBe(400)
    expect((await post('x'.repeat(5000))).status).toBe(400)
    const other = await post(
      JSON.stringify({ mode: 'table', locale: 'en' }),
      'https://evil.example',
    )
    expect(other.status).toBe(403)
    expect((await exports.default.fetch(`${ORIGIN}/api/rooms`)).status).toBe(405)
  })

  it('WebSocket: só com Upgrade, código válido e sala existente', async () => {
    const ws = (code: string, headers: Record<string, string> = { Upgrade: 'websocket' }) =>
      exports.default.fetch(`${ORIGIN}/api/rooms/${code}/ws`, { headers })
    expect((await ws('K7P4QX', {})).status).toBe(426)
    expect((await ws('k7p4qx')).status).toBe(404)
    expect((await ws('K7P4QO')).status).toBe(404)
    expect((await ws('K7P4QX')).status).toBe(404)
  })
})
