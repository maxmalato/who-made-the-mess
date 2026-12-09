// Worker de entrada. As salas (Durable Objects), o protocolo e o lobby chegam na Etapa 6.
import { DurableObject } from 'cloudflare:workers'

import { handleRequest } from './router.ts'

/** Uma sala por objeto. Por enquanto, sem lógica: responde 501. */
export class Room extends DurableObject<Env> {
  override async fetch(): Promise<Response> {
    return new Response('Não implementado.', { status: 501 })
  }
}

export default {
  fetch: (request) => handleRequest(request),
} satisfies ExportedHandler<Env>
