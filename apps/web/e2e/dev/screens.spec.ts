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

// Mesa legível a 3 m (spec, seção 11): nenhum texto das telas da mesa abaixo de 18 px no
// palco de 1280 × 720 (o palco escala inteiro para a TV; o tamanho calculado é o do palco).
test('telas da mesa: nenhum texto menor que 18 px', async ({ page }) => {
  const ids = (await screenIds(page)).filter((id) => id.startsWith('table'))
  expect(ids.length).toBeGreaterThan(5)
  const small: string[] = []
  for (const id of ids) {
    await page.goto(`/#/screens/${id}/pt-BR/phone`)
    const canvas = page.locator(`main.view[data-screen="${id}"] .canvas`)
    await expect(canvas).toBeVisible()
    const found = await canvas.evaluate((root) => {
      const out: string[] = []
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.textContent?.trim() ?? ''
        const el = n.parentElement
        if (!text || !el || el.getBoundingClientRect().width === 0) continue
        const size = parseFloat(getComputedStyle(el).fontSize)
        if (size < 18) out.push(`${size}px "${text.slice(0, 30)}"`)
      }
      return out
    })
    for (const f of found) small.push(`${id}: ${f}`)
  }
  expect(small).toEqual([])
})

// Avisos da casa na mesa (pedido do dono do projeto, 10/12/2026): no máximo 5, e só os que
// cabem inteiros no cartão. Nenhum aviso visível pode passar da borda de baixo.
test('mesa: avisos da casa sem aviso cortado', async ({ page }) => {
  const ids = (await screenIds(page)).filter((id) => id.startsWith('table'))
  const cut: string[] = []
  for (const id of ids) {
    for (const locale of ['pt-BR', 'en']) {
      await page.goto(`/#/screens/${id}/${locale}/phone`)
      const canvas = page.locator(`main.view[data-screen="${id}"] .canvas`)
      await expect(canvas).toBeVisible()
      const feed = canvas.locator('.feed.big')
      if ((await feed.count()) === 0) continue
      const found = await feed.evaluate((el) => {
        // O palco da galeria é escalado: a borda interna também.
        const box = el.getBoundingClientRect()
        const scale = box.height / (el as HTMLElement).offsetHeight
        const limit = box.bottom - parseFloat(getComputedStyle(el).paddingBottom) * scale
        const items = Array.prototype.slice.call(el.querySelectorAll('li')) as HTMLElement[]
        const shown = items.filter((li) => !li.hidden)
        return {
          count: shown.length,
          cut: shown.filter((li) => li.getBoundingClientRect().bottom > limit + 0.5).length,
        }
      })
      if (found.count > 5 || found.cut > 0) cut.push(`${id}/${locale}: ${JSON.stringify(found)}`)
    }
  }
  expect(cut).toEqual([])
})

// Alvos de toque do celular (CLAUDE.md, Qualidade e acessibilidade): pelo menos 44 × 44 px.
// Rádio e caixa de seleção contam pelo rótulo que os envolve (o toque no rótulo marca o campo).
test('telas do celular: alvos de toque com pelo menos 44 px', async ({ page }) => {
  test.setTimeout(120_000)
  const ids = (await screenIds(page)).filter((id) => !id.startsWith('table'))
  const small: string[] = []
  for (const id of ids) {
    await page.goto(`/#/screens/${id}/pt-BR/phone`)
    const frame = page.locator(`main.view[data-screen="${id}"] .frame`)
    await expect(frame).toBeVisible()
    const found = await frame.evaluate((root) => {
      // O quadro do celular na galeria é escalado: mede no tamanho real.
      const scale = root.getBoundingClientRect().width / (root as HTMLElement).offsetWidth
      const out: string[] = []
      const targets = root.querySelectorAll(
        'button, a[href], input, select, textarea, [role="radio"], [role="switch"], [tabindex="0"]',
      )
      for (const el of Array.prototype.slice.call(targets) as HTMLElement[]) {
        let box = el.getBoundingClientRect()
        if (box.width === 0) continue
        const label = el.closest('label')
        if (label && el.matches('input[type="radio"], input[type="checkbox"]'))
          box = label.getBoundingClientRect()
        const w = box.width / scale
        const h = box.height / scale
        if (w < 44 || h < 44) {
          const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 25)
          out.push(`${el.tagName.toLowerCase()} "${name}" ${Math.round(w)}x${Math.round(h)}`)
        }
      }
      return out
    })
    for (const f of found) small.push(`${id}: ${f}`)
  }
  expect(small).toEqual([])
})
