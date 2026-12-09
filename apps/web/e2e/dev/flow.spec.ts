import { expect, test, type Locator, type Page } from '@playwright/test'
import { gameData, t, type MessageKey } from '@who-made-the-mess/content'

// Fluxo básico de uma partida no sandbox (#/sandbox), com 5 pessoas jogadas à mão:
// Pane consertada nas duas válvulas, tarefa com dica, susto, achado da sombra, reunião,
// frase pronta, votação e fim. O sandbox mostra todos os celulares de uma vez (ferramenta
// de desenvolvimento), então o teste encontra o Traquinas pelo selo do próprio celular.

const pt = (key: string): string => t('pt-BR', key as MessageKey)
const roomName = (id: string): string => pt(`room.${id}`)

/** Caminho mais curto entre duas salas, só por portas (sem passagem secreta). */
function route(from: string, to: string): string[] {
  const prev = new Map<string, string>([[from, from]])
  const queue = [from]
  while (queue.length) {
    const room = queue.shift() as string
    if (room === to) break
    for (const [a, b] of gameData.map.doors) {
      const next = a === room ? b : b === room ? a : null
      if (next && !prev.has(next)) {
        prev.set(next, room)
        queue.push(next)
      }
    }
  }
  const path: string[] = []
  for (let r = to; r !== from; r = prev.get(r) as string) path.unshift(r)
  return path
}

async function clock(page: Page): Promise<number> {
  const text = await page.locator('.controls .clock').innerText()
  return Number(/(\d+)/.exec(text)?.[1] ?? 0)
}

async function setSpeed(page: Page, speed: number): Promise<void> {
  await page.getByLabel('Velocidade').selectOption(String(speed))
}

/** Acelera o relógio até o tempo de jogo chegar a `seconds`. */
async function fastForward(page: Page, seconds: number): Promise<void> {
  await setSpeed(page, 8)
  await expect.poll(() => clock(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(seconds)
  await setSpeed(page, 1)
}

/** Anda de sala em sala até `to`, esperando cada chegada. */
async function walk(phone: Locator, from: string, to: string): Promise<void> {
  for (const room of route(from, to)) {
    await phone.getByRole('button', { name: new RegExp(`^Ir para ${roomName(room)}`) }).click()
    await expect(phone.locator('h2.room')).toHaveText(roomName(room), { timeout: 10_000 })
  }
}

test('partida no sandbox: Pane, dica, susto, achado, reunião e voto', async ({ page }) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })

  await page.goto('/#/sandbox')
  await page.getByLabel('Assentos').fill('5')
  await page.getByRole('button', { name: 'Começar partida' }).click()

  const slots = page.locator('section.slot')
  await expect(slots).toHaveCount(5)
  // Todos jogados à mão: desliga os bots.
  for (const box of await page.locator('.botswitch input').all()) {
    if (await box.isChecked()) await box.uncheck()
  }
  // Cada pessoa segura para ver o papel e confirma.
  for (const slot of await slots.all()) {
    await slot.getByRole('button', { name: pt('role.hold') }).press('Space')
    await slot.getByRole('button', { name: pt('role.ready') }).click()
  }

  // Quem é quem (o selo do próprio celular diz o lado).
  const residents: Locator[] = []
  let trickster: Locator | null = null
  for (const slot of await slots.all()) {
    const badge = await slot.locator('header.top .who .txt').innerText()
    if (badge.includes(pt('side.trickster'))) trickster = slot
    else residents.push(slot)
  }
  expect(trickster).not.toBeNull()
  expect(residents).toHaveLength(4)
  const t0 = trickster as Locator
  const [r0, r1, r2, r3] = residents as [Locator, Locator, Locator, Locator]
  const table = page.locator('.tv')
  // Apelidos lidos agora: na reunião, o celular não mostra o cabeçalho.
  const nameOf = async (slot: Locator): Promise<string> =>
    (await slot.locator('header.top .who .txt').innerText()).split('·')[0]?.trim() ?? ''
  const tName = await nameOf(t0)
  const victim = await nameOf(r3)

  // Passa o início protegido.
  await fastForward(page, Math.ceil(gameData.rules.startProtectionMs / 1000) + 1)

  // ---------- Pane: duas válvulas ao mesmo tempo ----------
  await t0.getByRole('button', { name: new RegExp(pt('prank.breakdown')) }).click()
  await expect(table.locator('.alarms .alarm')).toContainText(pt('prank.breakdown'))
  await walk(r0, 'hall', 'attic')
  await walk(r1, 'hall', 'garage')
  const valveA = r0.getByRole('button', { name: pt('repair.hold') })
  const valveB = r1.getByRole('button', { name: pt('repair.hold') })
  // Dois dedos ao mesmo tempo, em dois celulares.
  await valveA.dispatchEvent('pointerdown', { pointerId: 11, isPrimary: true })
  await valveB.dispatchEvent('pointerdown', { pointerId: 12, isPrimary: true })
  await expect(table.locator('.alarms .alarm')).toHaveCount(0, { timeout: 15_000 })
  // Consertada, a válvula some da tela: não há botão para soltar.

  // ---------- Tarefa com dica ----------
  await r2.getByRole('button', { name: pt('ui.tabTasks') }).click()
  const where = await r2.locator('li.task .where').first().innerText()
  const taskRoom = gameData.map.rooms.find((r) => where.startsWith(roomName(r.id)))?.id ?? 'hall'
  await r2.getByRole('button', { name: pt('ui.tabRoom') }).click()
  await walk(r2, 'hall', taskRoom)
  await r2.locator('button.station.mine').first().click()
  await r2.getByRole('button', { name: new RegExp(pt('ui.hint')) }).click()
  await expect(r2.locator('.box')).toContainText(':')
  await r2.getByRole('button', { name: pt('ui.leave') }).click()

  // ---------- Susto ----------
  const scare = t0.getByRole('button', {
    name: new RegExp(`${pt('scare.button').split('{')[0]}${victim}`),
  })
  await setSpeed(page, 8)
  await expect(scare).toBeVisible({ timeout: 30_000 })
  await setSpeed(page, 1)
  await scare.click()
  await expect(r3.getByRole('heading', { name: pt('shade.title') })).toBeVisible()

  // ---------- Achado: alguém entra no Hall e vê a sombra ----------
  await walk(r1, 'garage', 'hall')
  await r1.getByRole('button', { name: pt('ui.reportFinding') }).click()

  // ---------- Reunião ----------
  await expect(table.getByText(pt('ui.meeting')).first()).toBeVisible()
  const phrase = r1.getByRole('button', { name: t('pt-BR', 'phrase.saw-nothing') })
  await expect(phrase).toBeVisible({ timeout: 10_000 })
  await phrase.click()
  await expect(table).toContainText(t('pt-BR', 'phrase.saw-nothing'))

  // Votação: os três Moradores votam no Traquinas; ele pula.
  await setSpeed(page, 8)
  await expect(r0.getByRole('radiogroup')).toBeVisible({ timeout: 30_000 })
  await setSpeed(page, 1)
  for (const voter of [r0, r1, r2]) {
    await voter.getByRole('radio', { name: new RegExp(tName) }).click()
    await voter.locator('.foot button.btn-primary').click()
  }
  await t0.getByRole('radio', { name: pt('meeting.skipLong') }).click()
  await t0.locator('.foot button.btn-primary').click()

  // Resultado e fim: o único Traquinas saiu, os Moradores vencem.
  await setSpeed(page, 8)
  await expect(r0.getByText(pt('winner.resident'))).toBeVisible({ timeout: 30_000 })
  await expect(table.getByText(pt('winner.resident'))).toBeVisible()
  expect(errors).toEqual([])
})

// Partida inteira só com bots, no menor e no maior número de assentos: a mesa e todos os
// celulares desenham a partida até o fim sem erro no console.
for (const seats of [gameData.rules.players.min, gameData.rules.players.max]) {
  test(`partida só com bots até o fim (${seats} assentos)`, async ({ page }) => {
    test.setTimeout(240_000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto('/#/sandbox')
    await page.getByLabel('Assentos').fill(String(seats))
    const shortest = Math.min(...gameData.rules.partyDurationsMs.options)
    await page.getByLabel('Festa').selectOption(String(shortest))
    await page.getByRole('button', { name: 'Começar partida' }).click()
    await expect(page.locator('section.slot')).toHaveCount(seats)
    for (const box of await page.locator('.botswitch input').all()) {
      if (!(await box.isChecked())) await box.check()
    }
    await setSpeed(page, 8)
    const over = page
      .locator('.tv')
      .getByText(new RegExp(`${pt('winner.resident')}|${pt('winner.trickster')}`))
    await expect(over).toBeVisible({ timeout: 200_000 })
    expect(errors).toEqual([])
  })
}
