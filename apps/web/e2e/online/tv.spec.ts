import { expect, test } from '@playwright/test'
import {
  checkFrames,
  closeAll,
  codeFromUrl,
  expectStageShown,
  openDevice,
  pt,
  seeRole,
} from './support.ts'

// Mesa num "navegador de Smart TV antigo": antes de o app carregar, apagam-se as APIs que o
// Chromium 69 (alvo mínimo; spec, seção 2) não tem. O app precisa abrir, criar a sala, mostrar
// o lobby e a partida sem erro, graças aos polyfills de src/lib/legacy.ts. (O CSS é conferido
// no build por scripts/check-legacy.mjs.)
const REMOVE_MODERN_APIS = `
  delete String.prototype.replaceAll
  delete String.prototype.at
  delete String.prototype.matchAll
  delete Array.prototype.at
  delete Array.prototype.findLast
  delete Array.prototype.findLastIndex
  delete Array.prototype.toSorted
  delete Object.fromEntries
  delete Object.hasOwn
  delete Promise.allSettled
  delete Promise.any
  delete window.queueMicrotask
  delete window.structuredClone
  delete window.WeakRef
  delete window.FinalizationRegistry
  delete Navigator.prototype.wakeLock
  delete Element.prototype.replaceChildren
  delete globalThis.globalThis
`

interface Fake {
  __wake: { requests: number }
}
const FAKE_WAKE_LOCK = `
  window.__wake = { requests: 0 }
  Object.defineProperty(Navigator.prototype, 'wakeLock', {
    configurable: true,
    get: () => ({
      request: async () => {
        window.__wake.requests += 1
        return { release: async () => undefined, addEventListener: () => undefined }
      },
    }),
  })
`

test('mesa em TV antiga (sem APIs depois do Chromium 69): lobby e partida', async ({ browser }) => {
  test.setTimeout(120_000)
  const tv = await openDevice(browser, 'table')
  await tv.context.addInitScript(REMOVE_MODERN_APIS)
  await tv.page.goto('/')
  // As APIs sumiram mesmo antes do app (o teste não é vazio).
  expect(await tv.page.evaluate(() => typeof Object.hasOwn)).toBe('undefined')
  await tv.page.getByRole('button', { name: pt('home.createTable') }).click()
  await expect(tv.page).toHaveURL(/#\/table\/[A-Z0-9]{6}$/)
  const code = codeFromUrl(tv.page)
  await expect(tv.page.locator('.codebox .code')).toHaveText(code)
  // Sem Wake Lock, a mesa avisa como evitar que a TV apague.
  await expect(tv.page.getByText(pt('room.screenTipTable'))).toBeVisible()

  const phones = []
  for (let i = 0; i < 3; i++) {
    const d = await openDevice(browser, 'phone')
    // O primeiro celular tem Wake Lock (de mentira, para contar os pedidos).
    if (i === 0) await d.context.addInitScript(FAKE_WAKE_LOCK)
    await d.page.goto(`/#/join/${code}`)
    await expect(d.page.getByText(pt('lobby.yourNick'))).toBeVisible()
    phones.push(d)
  }
  const host = phones[0] as (typeof phones)[number]
  await expect(host.page.getByText(pt('room.screenTip'))).toHaveCount(0)
  expect(await host.page.evaluate(() => (window as unknown as Fake).__wake.requests)).toBe(0)
  await expect(tv.page.locator('.lobby .grid li')).toHaveCount(3)
  await host.page.getByRole('button', { name: pt('lobby.addBot') }).click()
  await host.page.getByRole('button', { name: pt('lobby.addBot') }).click()
  await host.page.getByRole('button', { name: pt('lobby.start') }).click()
  for (const d of phones) await seeRole(d.page)
  await expect(tv.page.locator('.roster')).toBeVisible()
  await expectStageShown(tv.page)
  // A partida começou: o celular pediu a tela acesa.
  await expect
    .poll(() => host.page.evaluate(() => (window as unknown as Fake).__wake.requests))
    .toBeGreaterThan(0)
  expect(checkFrames(tv)).toBeGreaterThan(0)
  expect(tv.errors).toEqual([])
  await closeAll([tv, ...phones])
})
