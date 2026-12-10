import { describe, expect, it } from 'vitest'
import { checkServer, nextReset, resetTime, statusFrom } from '../src/net/server-status.ts'

const reply = (status: number, body: string): typeof fetch =>
  (() => Promise.resolve(new Response(body, { status }))) as typeof fetch

describe('estado do servidor', () => {
  it('lê a resposta do /api/status', () => {
    expect(statusFrom(200, { ok: true })).toBe('ok')
    expect(statusFrom(503, { ok: false, error: 'server-full' })).toBe('full')
    // A Cloudflare responde 429 quando acabam as requisições do dia (página sem o nosso JSON).
    expect(statusFrom(429, null)).toBe('full')
    expect(statusFrom(500, null)).toBe('offline')
    expect(statusFrom(200, null)).toBe('offline')
  })

  it('pergunta ao servidor e trata falha de rede', async () => {
    expect(await checkServer(reply(200, '{"ok":true}'))).toBe('ok')
    expect(await checkServer(reply(503, '{"ok":false,"error":"server-full"}'))).toBe('full')
    expect(await checkServer(reply(429, '<html>error 1027</html>'))).toBe('full')
    const down = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch
    expect(await checkServer(down)).toBe('offline')
  })

  it('o limite volta às 00:00 UTC, 21:00 em Brasília', () => {
    const now = Date.UTC(2026, 11, 10, 15, 30)
    expect(nextReset(now)).toBe(Date.UTC(2026, 11, 11))
    expect(nextReset(Date.UTC(2026, 11, 31, 23, 59))).toBe(Date.UTC(2027, 0, 1))
    expect(resetTime('pt-BR', now, 'America/Sao_Paulo')).toBe('21:00')
    expect(resetTime('en', now, 'UTC')).toMatch(/12:00\s?AM|00:00/)
  })
})
