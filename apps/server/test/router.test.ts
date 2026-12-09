import { describe, expect, it } from 'vitest'
import { handleRequest } from '../src/router.ts'

// Testes do Worker no runtime real (@cloudflare/vitest-pool-workers) entram na Etapa 6.
describe('handleRequest', () => {
  it('responde ao /health', async () => {
    const response = handleRequest(new Request('https://example.com/health'))
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('ok')
  })

  it('responde 404 para rotas desconhecidas', () => {
    const response = handleRequest(new Request('https://example.com/nada'))
    expect(response.status).toBe(404)
  })
})
