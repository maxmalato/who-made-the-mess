import { expect, test, type Page } from '@playwright/test'
import {
  checkFrames,
  closeAll,
  codeFromUrl,
  expectNoAxe,
  NAMES,
  openDevice,
  pt,
  seeRole,
  type Device,
  typeName,
} from './support.ts'

// Partida inteira só com celulares, no servidor (wrangler dev): o anfitrião cria a sala, mais 4
// pessoas entram pelo código, todos veem o papel; depois do início protegido alguém toca o sino,
// a reunião vai até a votação, os Moradores votam no Traquinas e a partida acaba.

/** Tenta tocar o sino até o início protegido acabar (cerca de 45 s). */
async function ringBell(page: Page): Promise<void> {
  const bell = page.getByRole('button', {
    name: new RegExp(pt('bell.ring').split(' (')[0] as string),
  })
  await expect(async () => {
    await bell.click()
    // Título exato da tela da reunião (o texto do sino também fala em "reunião").
    await expect(page.getByRole('heading', { name: pt('ui.meeting'), exact: true })).toBeVisible({
      timeout: 2000,
    })
  }).toPass({ timeout: 70_000, intervals: [3000] })
}

test('só celulares: criar, entrar, lobby, jogar até o fim, de novo; nada vaza', async ({
  browser,
}) => {
  test.setTimeout(300_000)
  const host = await openDevice(browser, 'phone')
  // Conta as notas tocadas (som da reunião; só eventos públicos tocam som).
  await host.context.addInitScript(() => {
    const w = window as unknown as { __notes: number }
    w.__notes = 0
    const make = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function (this: AudioContext) {
      w.__notes += 1
      return make.call(this)
    }
  })
  await host.page.goto('/')
  await expectNoAxe(host.page)
  // Celular (tela pequena): não há opção de mesa.
  await expect(host.page.getByRole('button', { name: pt('home.createTable') })).toHaveCount(0)
  await host.page.getByRole('button', { name: pt('home.createPhone') }).click()
  await expect(host.page).toHaveURL(/#\/join\/[A-Z0-9]{6}$/)
  const code = codeFromUrl(host.page)
  // O nome é digitado; palavrão e nome curto são recusados antes de enviar.
  await host.page.getByLabel(pt('lobby.yourName')).fill('P0rr4')
  await host.page.getByRole('button', { name: pt('lobby.nameSave') }).click()
  await expect(host.page.getByText(pt('name.blocked'))).toBeVisible()
  await host.page.getByLabel(pt('lobby.yourName')).fill('Lu')
  await expect(host.page.getByText(pt('name.short').replace('{min}', '3'))).toBeVisible()
  await expectNoAxe(host.page)
  await typeName(host.page, 'Ana')
  await expect(host.page.getByText(pt('lobby.host'))).toBeVisible()

  // Quem entra digita o código (uma pessoa) ou abre o link do QR (as outras).
  const guests: Device[] = []
  const typed = await openDevice(browser, 'phone')
  await typed.page.goto('/#/join')
  await expectNoAxe(typed.page)
  await typed.page.getByLabel(pt('lobby.enterCode')).fill(code.toLowerCase())
  await typed.page.getByRole('button', { name: pt('lobby.join') }).click()
  await expect(typed.page.getByText(pt('lobby.waitHost'))).toBeVisible()
  // Nome repetido (sem diferença de maiúscula) é recusado.
  await typed.page.getByLabel(pt('lobby.yourName')).fill('ANA')
  await typed.page.getByRole('button', { name: pt('lobby.nameSave') }).click()
  await expect(typed.page.getByText(pt('name.taken'))).toBeVisible()
  await typeName(typed.page, 'Bruno')
  guests.push(typed)
  for (let i = 0; i < 3; i++) {
    const d = await openDevice(browser, 'phone')
    await d.page.goto(`/#/join/${code}`)
    await expect(d.page.getByText(pt('lobby.waitHost'))).toBeVisible()
    await typeName(d.page, NAMES[i + 2] as string)
    guests.push(d)
  }
  const all = [host, ...guests]
  await expect(host.page.getByText(pt('lobby.ready'))).toBeVisible()
  await expectNoAxe(host.page)

  // O anfitrião muda uma opção; todos veem.
  await host.page.getByRole('radio', { name: pt('lobby.chat.free') }).check()
  await expect((guests[0] as Device).page.getByText(pt('lobby.chat.free'))).toBeVisible()
  await host.page.getByRole('radio', { name: pt('lobby.chat.phrasesOnly') }).check()
  await expect((guests[0] as Device).page.getByText(pt('lobby.chat.phrasesOnly'))).toBeVisible()

  await host.page.getByRole('button', { name: pt('lobby.start') }).click()
  for (const d of all) await seeRole(d.page)

  // Quem é quem: o selo do próprio celular diz o lado.
  let trickster: Device | null = null
  let tricksterName = ''
  const residents: Device[] = []
  for (const d of all) {
    const who = await d.page.locator('header.top .who .txt').innerText()
    if (who.includes(pt('side.trickster'))) {
      trickster = d
      tricksterName = who.split(' · ')[0] as string
    } else residents.push(d)
  }
  expect(trickster).not.toBeNull()
  expect(residents).toHaveLength(4)

  const notesBefore = await host.page.evaluate(
    () => (window as unknown as { __notes: number }).__notes,
  )
  await ringBell((residents[0] as Device).page)
  // Só celulares: o celular toca o sino da reunião (som ligado por padrão).
  await expect
    .poll(() => host.page.evaluate(() => (window as unknown as { __notes: number }).__notes))
    .toBeGreaterThan(notesBefore)
  // Votação (depois da conversa): os Moradores votam no Traquinas; ele pula.
  for (const d of residents) {
    await expect(d.page.getByRole('radiogroup')).toBeVisible({ timeout: 120_000 })
    await d.page.getByRole('radio', { name: new RegExp(tricksterName) }).click()
    await d.page.locator('.foot button.btn-primary').click()
  }
  const t0 = (trickster as Device).page
  await t0.getByRole('radio', { name: pt('meeting.skipLong') }).click()
  await t0.locator('.foot button.btn-primary').click()

  for (const d of all) {
    await expect(d.page.getByText(pt('winner.resident'))).toBeVisible({ timeout: 30_000 })
  }

  // Fim: um convidado sai; o anfitrião leva os outros de volta ao lobby (mesmos nomes) e a
  // revanche começa com um bot no lugar de quem saiu.
  const leaving = guests[3] as Device
  const staying = all.filter((d) => d !== leaving)
  await expect(leaving.page.getByText(pt('end.waitHost'))).toBeVisible()
  await expectNoAxe(host.page)
  await leaving.page.getByRole('button', { name: pt('lobby.leave') }).click()
  await expect(leaving.page.getByRole('button', { name: pt('home.createPhone') })).toBeVisible()
  await host.page.getByRole('button', { name: pt('end.playAgain') }).click()
  const inRoom = pt('lobby.players').replace('{n}', '4').replace('{max}', '12')
  for (const d of staying) await expect(d.page.getByText(inRoom)).toBeVisible()
  await expect(host.page.locator('.you .nick')).toHaveText('Ana')
  await expect((guests[0] as Device).page.locator('.you .nick')).toHaveText('Bruno')
  await host.page.getByRole('button', { name: pt('lobby.addBot') }).click()
  await host.page.getByRole('button', { name: pt('lobby.start') }).click()
  for (const d of staying) await seeRole(d.page)

  for (const d of all) {
    expect(checkFrames(d)).toBeGreaterThan(3)
    expect(d.errors).toEqual([])
  }
  await closeAll(all)
})
