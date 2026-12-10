import { expect, test } from '@playwright/test'
import {
  checkFrames,
  closeAll,
  codeFromUrl,
  expectNoAxe,
  expectStageShown,
  NAMES,
  openDevice,
  pt,
  reopen,
  seeRole,
  type Device,
  typeName,
} from './support.ts'

// Sala com mesa (TV): a mesa cria a sala e mostra código e QR; os celulares entram; o anfitrião
// (primeiro celular) põe bots e começa. Depois: um celular cai, o bot assume em cerca de 20 s, a
// pessoa volta com o mesmo token; a mesa cai e volta sem pausar a partida.

test('mesa + celulares: queda, bot, volta e mesa que cai; nada vaza', async ({ browser }) => {
  test.setTimeout(180_000)
  const table = await openDevice(browser, 'table')
  await table.page.goto('/')
  await table.page.getByRole('button', { name: pt('home.createTable') }).click()
  await expect(table.page).toHaveURL(/#\/table\/[A-Z0-9]{6}$/)
  const code = codeFromUrl(table.page)
  await expect(table.page.locator('.codebox .code')).toHaveText(code)
  await expect(table.page.getByRole('img', { name: new RegExp(code) })).toBeVisible()
  await expectStageShown(table.page)
  await expectNoAxe(table.page)

  const phones: Device[] = []
  for (let i = 0; i < 3; i++) {
    const d = await openDevice(browser, 'phone')
    await d.page.goto(`/#/join/${code}`)
    await typeName(d.page, NAMES[i] as string)
    phones.push(d)
  }
  const [host, b, c] = phones as [Device, Device, Device]
  await expect(table.page.locator('.lobby')).toContainText(pt('lobby.host'))
  await host.page.getByRole('button', { name: pt('lobby.addBot') }).click()
  await host.page.getByRole('button', { name: pt('lobby.addBot') }).click()
  await expect(host.page.getByText(pt('lobby.ready'))).toBeVisible()
  await host.page.getByRole('button', { name: pt('lobby.start') }).click()
  for (const d of phones) await seeRole(d.page)
  await expect(table.page.locator('.roster')).toBeVisible()
  await expectStageShown(table.page)
  await expectNoAxe(table.page)

  // Um celular cai: depois de cerca de 20 s, um bot joga por ele; os outros são avisados.
  const bName = (await b.page.locator('header.top .who .txt').innerText()).split(' · ')[0] as string
  await b.page.close()
  await expect(host.page.getByText(pt('notice.botTookOver').replace('{name}', bName))).toBeVisible({
    timeout: 40_000,
  })
  // A pessoa volta (mesmo aparelho, mesmo token) e retoma o assento; a tela nova mostra o papel
  // de novo (segurar para ver) antes da sala.
  await reopen(b, `/#/join/${code}`)
  await seeRole(b.page)
  await expect(b.page.locator('header.top .who .txt')).toContainText(bName, { timeout: 15_000 })
  await expect(b.page.getByText(pt('ui.botTitle'))).toHaveCount(0)

  // A mesa cai: os celulares avisam e a partida continua; a mesa volta com o próprio token.
  await table.page.close()
  await expect(c.page.getByText(pt('ui.tableOffline'))).toBeVisible({ timeout: 15_000 })
  await reopen(table, `/#/table/${code}`)
  await expect(table.page.locator('.roster')).toBeVisible({ timeout: 15_000 })
  await expect(c.page.getByText(pt('ui.tableOffline'))).toHaveCount(0, { timeout: 15_000 })

  for (const d of [table, ...phones]) {
    expect(checkFrames(d)).toBeGreaterThan(0)
    expect(d.errors).toEqual([])
  }
  await closeAll([table, ...phones])
})

test('12 conexões: a sala enche, recusa a 13ª pessoa e todos entram na partida', async ({
  browser,
}) => {
  test.setTimeout(180_000)
  const host = await openDevice(browser, 'phone')
  await host.page.goto('/')
  await host.page.getByRole('button', { name: pt('home.createPhone') }).click()
  await expect(host.page).toHaveURL(/#\/join\/[A-Z0-9]{6}$/)
  const code = codeFromUrl(host.page)
  await typeName(host.page, NAMES[0] as string)
  const all: Device[] = [host]
  for (let i = 0; i < 11; i++) {
    const d = await openDevice(browser, 'phone')
    await d.page.goto(`/#/join/${code}`)
    await expect(d.page.getByText(pt('lobby.waitHost'))).toBeVisible()
    await typeName(d.page, NAMES[i + 1] as string)
    all.push(d)
  }
  await expect(
    host.page.getByText(pt('lobby.players').replace('{n}', '12').replace('{max}', '12')),
  ).toBeVisible()
  const late = await openDevice(browser, 'phone')
  await late.page.goto(`/#/join/${code}`)
  await expect(late.page.getByText(pt('full.roomTitle'))).toBeVisible()
  await host.page.getByRole('button', { name: pt('lobby.start') }).click()
  for (const d of all)
    await expect(d.page.getByRole('button', { name: pt('role.hold') })).toBeVisible()
  for (const d of all) expect(checkFrames(d)).toBeGreaterThan(0)
  await closeAll([...all, late])
})
