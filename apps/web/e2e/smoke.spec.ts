import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { appName } from '@who-made-the-mess/content'

test('a página inicial abre com o nome do jogo', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(appName)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(appName)
})

test('a página inicial não tem violações de acessibilidade', async ({ page }) => {
  await page.goto('/')
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})

test('"Como jogar" abre as regras, sem violações, e fecha com Esc', async ({ page }) => {
  await page.goto('/')
  const open = page.getByRole('button', { name: /^(Como jogar|How to play)$/ })
  await open.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('heading', { level: 3 }).first()).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(open).toBeVisible()
})

test('o manifesto do PWA está publicado', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest')
  expect(response.ok()).toBe(true)
  const manifest = (await response.json()) as { icons: unknown[] }
  expect(manifest.icons.length).toBeGreaterThan(0)
})

test('o manifesto tem o que a instalação do PWA pede', async ({ request }) => {
  const manifest = (await (await request.get('/manifest.webmanifest')).json()) as {
    id: string
    start_url: string
    display: string
    icons: { sizes: string; purpose?: string }[]
  }
  expect(manifest.id).toBe('/')
  expect(manifest.start_url).toBe('/')
  expect(manifest.display).toBe('standalone')
  const sizes = manifest.icons.map((i) => i.sizes)
  expect(sizes).toContain('192x192')
  expect(sizes).toContain('512x512')
  // Ícone maskable (Android recorta com a máscara do aparelho).
  const maskable = manifest.icons.filter((i) => i.purpose === 'maskable').map((i) => i.sizes)
  expect(maskable).toContain('512x512')
})

// O service worker guarda o app no aparelho: com a rede do local fraca ou fora, a página
// abre do mesmo jeito (a sala, claro, precisa do servidor). A API nunca vem do cache.
test('o app abre sem rede depois da primeira visita', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(appName)
  // Endereço curto de uma sala também abre o app (a entrada mostra "conectando").
  await page.goto('/K7P4QX')
  await expect(page).toHaveURL(/#\/join\/K7P4QX$/)
  await context.setOffline(false)
})
