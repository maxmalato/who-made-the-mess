// "Servidor cheio" de verdade: no plano gratuito, passado um limite diário da Cloudflare, a sala
// não abre até 00:00 UTC. O app não vê o motivo de uma conexão que falha; por isso, quando a
// conexão falha, pergunta ao servidor (`GET /api/status`) se ele funciona.
import type { StatusResponse } from '@who-made-the-mess/protocol'

export type ServerStatus = 'ok' | 'full' | 'offline'

/**
 * Lê a resposta. 503 com `server-full` vem do nosso Worker (Durable Objects falhando); 429 sem
 * corpo nosso vem da própria Cloudflare (limite de requisições: o Worker nem roda).
 */
export function statusFrom(status: number, body: unknown): ServerStatus {
  const parsed = body as Partial<StatusResponse> | null
  if (status === 200 && parsed?.ok === true) return 'ok'
  if (status === 429 || status === 503) return 'full'
  return 'offline'
}

/** Pergunta ao servidor se ele funciona. Sem rede (ou resposta estranha): `offline`. */
export async function checkServer(fetchFn: typeof fetch = fetch): Promise<ServerStatus> {
  try {
    const res = await fetchFn('/api/status', { cache: 'no-store' })
    let body: unknown = null
    try {
      body = await res.json()
    } catch {
      body = null
    }
    return statusFrom(res.status, body)
  } catch {
    return 'offline'
  }
}

/** Próximo reinício dos limites diários da Cloudflare: 00:00 UTC (21:00 em Brasília). */
export function nextReset(now: number): number {
  const d = new Date(now)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)
}

/** Hora do reinício no fuso do aparelho ("21:00" em Brasília). */
export function resetTime(locale: string, now: number, timeZone?: string): string {
  const options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }
  if (timeZone !== undefined) options.timeZone = timeZone
  return new Date(nextReset(now)).toLocaleTimeString(locale, options)
}
