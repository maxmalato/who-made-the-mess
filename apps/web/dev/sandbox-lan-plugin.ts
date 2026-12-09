// Plugin do Vite que liga o modo em rede local do protótipo de sensação (só `vite dev`).
// Usa o canal WebSocket do próprio Vite: nenhuma dependência nova e nada vai para o build.
import { isRunnableDevEnvironment, type Plugin } from 'vite'
import type { LanRequest, LanServer } from '../src/sandbox/lan.ts'

const REQUEST = 'who-made-the-mess:request'

export function sandboxLan(): Plugin {
  return {
    name: 'who-made-the-mess:sandbox-lan',
    apply: 'serve',
    configureServer(server) {
      let lan: Promise<LanServer> | null = null
      const load = (): Promise<LanServer> =>
        (lan ??= (async () => {
          const env = server.environments.ssr
          if (!env || !isRunnableDevEnvironment(env))
            throw new Error('Ambiente SSR do Vite indisponível para o sandbox.')
          const lanModule = (await env.runner.import(
            '/src/sandbox/lan.ts',
          )) as typeof import('../src/sandbox/lan.ts')
          const content = (await env.runner.import(
            '@who-made-the-mess/content',
          )) as typeof import('@who-made-the-mess/content')
          return lanModule.createLanServer(content.gameData)
        })())

      server.ws.on(REQUEST, (data: LanRequest, client) => {
        load()
          .then((l) => l.handle(data, client))
          .catch((error: unknown) => server.config.logger.error(String(error)))
      })
      server.ws.on('vite:client:disconnect', (_data: unknown, client) => {
        if (lan) void lan.then((l) => l.disconnect(client))
      })
    },
  }
}
