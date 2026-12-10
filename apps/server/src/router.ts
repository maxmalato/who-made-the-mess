// Rotas do Worker (spec, seção 8). O app web é servido como arquivos estáticos (gratuitos e sem
// limite); o Worker só atende /api/* e /health:
//   POST /api/rooms              cria a sala (mesa ou celular do anfitrião) e devolve código e token
//   GET  /api/rooms/:code/ws     abre o WebSocket da sala (o token vai na primeira mensagem)
//   GET  /api/status             o servidor funciona? (o app pergunta quando a conexão falha)
// Tentativas de criar e de entrar têm limite por origem (hash do IP, nunca o IP em si).
import { roomCodeFromBytes } from '@who-made-the-mess/kit'
import {
  isRoomCode,
  parseCreateRoomRequest,
  type CreateRoomResponse,
  type ErrorCode,
  type StatusResponse,
} from '@who-made-the-mess/protocol'
import { USAGE_NAME } from './usage.ts'

const TEXT = { 'content-type': 'text/plain; charset=utf-8' }
const JSON_TYPE = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
const WS_PATH = /^\/api\/rooms\/([^/]+)\/ws$/
const MAX_BODY = 1024
const CODE_TRIES = 5

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  if (request.method === 'GET' && url.pathname === '/health') {
    return new Response('ok', { headers: TEXT })
  }
  if (url.pathname === '/api/rooms') {
    if (request.method !== 'POST') return new Response(null, { status: 405 })
    return createRoom(request, env)
  }
  if (request.method === 'GET' && url.pathname === '/api/status') {
    const usage = env.USAGE.get(env.USAGE.idFromName(USAGE_NAME))
    return statusResponse(() => usage.read(Date.now()))
  }
  const ws = WS_PATH.exec(url.pathname)
  if (ws && request.method === 'GET') return openSocket(request, env, ws[1] as string)
  return new Response('Não encontrado.', { status: 404, headers: TEXT })
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  if (!sameOrigin(request)) return fail('bad-message', 403)
  if (!(await allowed(env.CREATE_LIMIT, request))) return fail('rate-limited', 429)
  const input = parseCreateRoomRequest(parseJson(await readBody(request)))
  if (!input) return fail('bad-message', 400)
  try {
    const usage = env.USAGE.get(env.USAGE.idFromName(USAGE_NAME))
    if (!(await usage.reserve('room', Date.now()))) return fail('server-full', 503)
    for (let i = 0; i < CODE_TRIES; i++) {
      const code = roomCodeFromBytes(crypto.getRandomValues(new Uint8Array(32)))
      if (code === null) continue
      const room = env.ROOM.get(env.ROOM.idFromName(code))
      const created = await room.create({ code, ...input })
      if (created.ok) {
        const ok: CreateRoomResponse = { ok: true, code, token: created.token }
        return Response.json(ok, { headers: JSON_TYPE })
      }
    }
    return fail('server-full', 503)
  } catch {
    // Limite diário da Cloudflare atingido ou falha passageira: para quem joga, "servidor cheio".
    return fail('server-full', 503)
  }
}

async function openSocket(request: Request, env: Env, rawCode: string): Promise<Response> {
  if (request.headers.get('Upgrade') !== 'websocket') return new Response(null, { status: 426 })
  if (!sameOrigin(request)) return new Response(null, { status: 403 })
  if (!isRoomCode(rawCode)) return new Response(null, { status: 404 })
  if (!(await allowed(env.JOIN_LIMIT, request))) return new Response(null, { status: 429 })
  try {
    return await env.ROOM.get(env.ROOM.idFromName(rawCode)).fetch(request)
  } catch {
    return new Response(null, { status: 503 })
  }
}

/**
 * Responde se o servidor funciona: faz uma leitura barata num Durable Object. No plano gratuito,
 * passado um limite diário da Cloudflare (duração, por exemplo), as chamadas aos Durable Objects
 * falham até 00:00 UTC; aí a resposta é "servidor cheio". (Passado o limite de requisições, nem o
 * Worker roda: a Cloudflare responde 429, e o app trata igual.)
 */
export async function statusResponse(probe: () => Promise<unknown>): Promise<Response> {
  let body: StatusResponse
  try {
    await probe()
    body = { ok: true }
  } catch {
    body = { ok: false, error: 'server-full' }
  }
  return Response.json(body, { status: body.ok ? 200 : 503, headers: JSON_TYPE })
}

/** Limite de tentativas por origem. A chave é o hash do IP (o IP não é guardado nem registrado). */
async function allowed(limiter: RateLimit | undefined, request: Request): Promise<boolean> {
  if (!limiter) return true
  const ip = request.headers.get('cf-connecting-ip') ?? 'local'
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip))
  const key = [...new Uint8Array(digest).slice(0, 12)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  const { success } = await limiter.limit({ key })
  return success
}

/**
 * Só aceita pedidos do próprio site (o navegador sempre manda `Origin` em POST e em WebSocket).
 * Sem `Origin` (ferramentas, testes), passa: o limite por origem e o token continuam valendo.
 */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin')
  if (origin === null) return true
  return origin === new URL(request.url).origin
}

function parseJson(text: string | null): unknown {
  if (text === null) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function readBody(request: Request): Promise<string | null> {
  const length = Number(request.headers.get('content-length') ?? '0')
  if (length > MAX_BODY) return null
  const text = await request.text()
  return text.length > MAX_BODY ? null : text
}

function fail(error: ErrorCode, status: number): Response {
  const body: CreateRoomResponse = { ok: false, error }
  return Response.json(body, { status, headers: JSON_TYPE })
}
