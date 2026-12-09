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

test('o manifesto do PWA está publicado', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest')
  expect(response.ok()).toBe(true)
  const manifest = (await response.json()) as { icons: unknown[] }
  expect(manifest.icons.length).toBeGreaterThan(0)
})
