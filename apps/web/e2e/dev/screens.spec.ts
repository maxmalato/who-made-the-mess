import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Acessibilidade de todas as telas do jogo, pela galeria (#/screens), em PT-BR e em inglês.
// Cada tela é montada com um estado real do motor. Falha com qualquer violação grave
// (serious ou critical) e lista as demais no relatório.

async function screenIds(page: Page): Promise<string[]> {
  await page.goto('/#/screens')
  await expect(page.locator('nav.side li a').first()).toBeVisible()
  return page
    .locator('nav.side li a')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')?.split('/')[2] ?? ''))
}

for (const locale of ['pt-BR', 'en'] as const) {
  test(`todas as telas sem violações graves de acessibilidade (${locale})`, async ({ page }) => {
    test.setTimeout(240_000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    const ids = await screenIds(page)
    expect(ids.length).toBeGreaterThan(40)

    const serious: string[] = []
    const minor: string[] = []
    for (const id of ids) {
      for (const device of id.startsWith('table') ? ['phone'] : ['phone', 'tablet']) {
        await page.goto(`/#/screens/${id}/${locale}/${device}`)
        const view = page.locator(`main.view[data-screen="${id}"]`)
        await expect(view).toBeVisible()
        await expect(view.locator('.error')).toHaveCount(0)
        const { violations } = await new AxeBuilder({ page }).include('main.view').analyze()
        for (const v of violations) {
          const line = `${id}/${device}: ${v.id} (${v.impact}) ${v.nodes.length}x`
          if (v.impact === 'serious' || v.impact === 'critical') serious.push(line)
          else minor.push(line)
        }
      }
    }
    if (minor.length)
      test.info().annotations.push({ type: 'axe-minor', description: minor.join('\n') })
    expect(serious).toEqual([])
    expect(errors).toEqual([])
  })
}
