import { defineConfig, devices } from '@playwright/test'

// Chromium já instalado no ambiente (opcional). No CI, o Playwright baixa o próprio navegador.
const executablePath = process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH']
const launch = executablePath ? { launchOptions: { executablePath } } : {}

// Testes do build de produção (e2e/*.spec.ts) e das ferramentas de desenvolvimento
// (e2e/dev/*.spec.ts: sandbox e galeria de telas, que só existem no `vite dev`).
const PREVIEW = 'http://localhost:4173'
const DEV = 'http://localhost:5174'

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: { trace: 'off', ...launch },
  projects: [
    {
      name: 'celular',
      testIgnore: 'dev/**',
      use: { ...devices['Pixel 7'], baseURL: PREVIEW },
    },
    {
      name: 'mesa',
      testIgnore: 'dev/**',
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
  ],
})
