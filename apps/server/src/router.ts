// Rotas HTTP do Worker, sem dependências da Cloudflare para poder ser testado no Node.

const TEXT = { 'content-type': 'text/plain; charset=utf-8' }

export function handleRequest(request: Request): Response {
  const url = new URL(request.url)
  if (request.method === 'GET' && url.pathname === '/health') {
    return new Response('ok', { headers: TEXT })
  }
  return new Response('Não encontrado.', { status: 404, headers: TEXT })
}
