import { expect, test } from '@playwright/test'
import { closeAll, codeFromUrl, expectNoAxe, openDevice, pt } from './support.ts'

// Endereço curto (`site/CODIGO`, o do QR e o que a mesa mostra) e a mesa aberta num celular.
test('endereço curto leva ao lobby; mesa num celular vira jogador com aviso', async ({
  browser,
}) => {
  const table = await openDevice(browser, 'table')
  await table.page.goto('/')
  await table.page.getByRole('button', { name: pt('home.createTable') }).click()
  await expect(table.page).toHaveURL(/#\/table\/[A-Z0-9]{6}$/)
  const code = codeFromUrl(table.page)
  const origin = new URL(table.page.url()).host
  await expect(table.page.locator('.address')).toHaveText(`${origin}/${code}`)

  // Quem digita o endereço curto (até em minúsculas) cai direto no lobby da sala.
  const typed = await openDevice(browser, 'phone')
  await typed.page.goto(`/${code.toLowerCase()}`)
  await expect(typed.page).toHaveURL(new RegExp(`/#/join/${code}$`))
  await expect(typed.page.getByLabel(pt('lobby.yourName'))).toBeVisible()

  // Um celular que abre o link da mesa entra como jogador e vê o aviso.
  const small = await openDevice(browser, 'phone')
  await small.page.goto(`/#/table/${code}`)
  await expect(small.page).toHaveURL(new RegExp(`#/join/${code}$`))
  await expect(
    small.page.getByRole('status').filter({ hasText: pt('room.tableTooSmall') }),
  ).toBeVisible()
  await expect(small.page.getByLabel(pt('lobby.yourName'))).toBeVisible()
  await expectNoAxe(small.page)
  await small.page.getByRole('button', { name: pt('room.noticeOk') }).click()
  await expect(small.page.getByText(pt('room.tableTooSmall'))).toHaveCount(0)
  await expect(table.page.locator('.lobby .grid li')).toHaveCount(2)
  await closeAll([table, typed, small])
})
