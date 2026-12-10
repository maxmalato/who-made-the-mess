// Partida de 12 assentos num endereço publicado, para medir a CPU na Cloudflare (Etapa 9).
// Uso: node scripts/cloud-game.mjs <endereço> [minutos]
// Três celulares (o mínimo de pessoas) entram com nomes fictícios, o anfitrião põe 9 bots e
// começa. Os bots abrem estações (o servidor gera os puzzles, inclusive os difíceis), andam,
// dão sustos e chamam reuniões. O roteiro espera o fim da partida ou o tempo máximo.
// Não imprime nada da partida (papéis, salas, código): só o andamento e o resultado.
import { chromium, devices } from '@playwright/test'

const base = (process.argv[2] ?? '').replace(/\/$/, '')
const minutes = Number(process.argv[3] ?? 15)
if (!/^https?:\/\//.test(base)) {
  console.error('Uso: node scripts/cloud-game.mjs <endereço> [minutos]')
  process.exit(2)
}

// Textos da interface em PT-BR (packages/content/src/i18n/pt-BR.ts).
const T = {
  createPhone: 'Criar sala',
  yourName: 'Seu nome ou apelido',
  nameSave: 'Pronto',
  addBot: 'Adicionar bot',
  start: 'Começar a partida',
  roleHold: 'Segure para ver seu papel',
  roleReady: 'Entendi, vamos jogar',
  playAgain: 'Jogar de novo',
  shortest: '10 min',
}

async function openPhone(browser) {
  const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'pt-BR' })
  const page = await context.newPage()
  page.on('pageerror', (e) => console.error(`Erro na página: ${e.name}`))
  return { context, page }
}

async function typeName(page, name) {
  await page.getByLabel(T.yourName).fill(name)
  await page.getByRole('button', { name: T.nameSave }).click()
  await page.locator('.you .nick').filter({ hasText: name }).waitFor()
}

async function seeRole(page) {
  await page.getByRole('button', { name: T.roleHold }).press('Space')
  await page.getByRole('button', { name: T.roleReady }).click()
}

// Chromium já instalado no ambiente (opcional, como no playwright.config.ts).
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
const browser = await chromium.launch(executablePath ? { executablePath } : {})
const phones = []
try {
  const host = await openPhone(browser)
  phones.push(host)
  await host.page.goto(`${base}/`)
  await host.page.getByRole('button', { name: T.createPhone }).click()
  await host.page.waitForURL(/#\/join\/[A-Z0-9]{6}$/)
  const code = /([A-Z0-9]{6})$/.exec(host.page.url())[1]
  await typeName(host.page, 'Ana')
  for (const name of ['Bruno', 'Carla']) {
    const guest = await openPhone(browser)
    phones.push(guest)
    await guest.page.goto(`${base}/#/join/${code}`)
    await typeName(guest.page, name)
  }
  // Festa mais curta, para a medição caber no tempo do job.
  await host.page.getByRole('radio', { name: T.shortest }).check()
  for (let i = 0; i < 9; i++) {
    await host.page.getByRole('button', { name: T.addBot }).click()
    await host.page.waitForTimeout(400)
  }
  await host.page.getByRole('button', { name: T.start }).click()
  for (const p of phones) await seeRole(p.page)
  console.log('Partida começou: 3 pessoas e 9 bots.')

  const until = Date.now() + minutes * 60_000
  let ended = false
  while (Date.now() < until) {
    if (await host.page.getByRole('button', { name: T.playAgain }).isVisible()) {
      ended = true
      break
    }
    await host.page.waitForTimeout(5000)
  }
  console.log(ended ? 'Partida terminou.' : `Tempo máximo (${minutes} min) sem fim de partida.`)
} finally {
  for (const p of phones) await p.context.close()
  await browser.close()
}
