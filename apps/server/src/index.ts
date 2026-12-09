// Worker de entrada: rotas da API e os Durable Objects (uma sala por objeto e o contador de uso).
import { handleRequest } from './router.ts'

export { Room } from './room.ts'
export { Usage } from './usage.ts'

export default {
  fetch: (request, env) => handleRequest(request, env),
} satisfies ExportedHandler<Env>
