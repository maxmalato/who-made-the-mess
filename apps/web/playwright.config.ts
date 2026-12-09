import { defineConfig, devices } from '@playwright/test'

// Chromium já instalado no ambiente (opcional). No CI, o Playwright baixa o próprio navegador.
const executablePath = process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH']
const launch = executablePath ? { launchOptions: { executablePath } } : {}

// Testes do build de produção (e2e/*.spec.ts), das ferramentas de desenvolvimento
// (e2e/dev/*.spec.ts: sandbox e galeria de telas, que só existem no `vite dev`) e do jogo online
// (e2e/online/*.spec.ts: o Worker e as salas rodando no `wrangler dev`).
const PREVIEW = 'http://localhost:4173'
const DEV = 'http://localhost:5174'
// Servidor da Cloudflare rodando localmente (wrangler dev) com o build de produção.
const ONLINE = 'http://127.0.0.1:8788'
process.env['ONLINE_URL'] = ONLINE

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: { trace: 'off', ...launch },
  projects: [
    {
      name: 'celular',
      testIgnore: ['dev/**', 'online/**'],
      use: { ...devices['Pixel 7'], baseURL: PREVIEW },
    },
    {
      name: 'mesa',
      testIgnore: ['dev/**', 'online/**'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        baseURL: PREVIEW,
      },
    },
    {
      name: 'sandbox',
      testMatch: 'dev/**/*.spec.ts',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1400, height: 900 },
        locale: 'pt-BR',
        baseURL: DEV,
      },
    },
    {
      // Cada teste abre os próprios aparelhos (contextos) com o tamanho de celular ou de mesa.
      name: 'online',
      testMatch: 'online/**/*.spec.ts',
      use: { baseURL: ONLINE },
    },
  ],
  webServer: [
    {
      command: 'pnpm build && pnpm preview --port 4173 --strictPort',
      url: PREVIEW,
      reuseExistingServer: !process.env['CI'],
    },
    {
      command: 'pnpm exec vite --port 5174 --strictPort',
      url: DEV,
      reuseExistingServer: !process.env['CI'],
    },
    {
      // Espera o build do primeiro servidor (preview) e sobe o Worker servindo esse build.
      command:
        'node e2e/online/wait-url.mjs http://localhost:4173 && pnpm --filter @who-made-the-mess/server exec wrangler dev --port 8788 --ip 127.0.0.1',
      url: `${ONLINE}/health`,
      reuseExistingServer: !process.env['CI'],
      timeout: 240_000,
    },
  ],
})
