// Testes do Worker no runtime real (workerd, via Miniflare): Durable Objects, WebSocket com
// hibernação, alarmes e limites, sem publicar nada.
import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })],
})
