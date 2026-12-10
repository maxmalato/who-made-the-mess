// Ajudantes dos testes online (Etapa 6): o app servido pelo `wrangler dev` (mesmo Worker e mesmos
// Durable Objects da produção, rodando localmente). Cada pessoa é um contexto de navegador
// separado (armazenamento próprio, como aparelhos diferentes).
import AxeBuilder from '@axe-core/playwright'
import { devices, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { t, type MessageKey } from '@who-made-the-mess/content'

export const pt = (key: string): string => t('pt-BR', key as MessageKey)

export interface Device {
  context: BrowserContext
  page: Page
  /** Mensagens recebidas pelo WebSocket da sala (texto cru). */
  frames: string[]
  errors: string[]
}

export async function openDevice(browser: Browser, kind: 'phone' | 'table'): Promise<Device> {
  const context = await browser.newContext({
    ...(kind === 'phone' ? devices['Pixel 7'] : devices['Desktop Chrome']),
    ...(kind === 'table' ? { viewport: { width: 1280, height: 720 } } : {}),
    locale: 'pt-BR',
    baseURL: process.env['ONLINE_URL'] ?? 'http://127.0.0.1:8788',
  })
  const page = await context.newPage()
  return attach({ context, page, frames: [], errors: [] })
}

/** Liga a captura de mensagens e de erros numa página (nova ou reaberta). */
export function attach(device: Device): Device {
  device.page.on('websocket', (ws) => {
    ws.on('framereceived', (f) => {
      if (typeof f.payload === 'string' && f.payload !== 'pong') device.frames.push(f.payload)
    })
  })
  device.page.on('pageerror', (e) => device.errors.push(String(e)))
  return device
}

/** Abre uma página nova no mesmo aparelho (mesmo armazenamento, mesmo token). */
export async function reopen(device: Device, url: string): Promise<void> {
  device.page = await device.context.newPage()
  attach(device)
  await device.page.goto(url)
}

/** Nomes fictícios para os aparelhos dos testes (até 12). */
export const NAMES = [
  'Ana',
  'Bruno',
  'Carla',
  'Diego',
  'Elisa',
  'Fábio',
  'Gabi',
  'Hugo',
  'Iara',
  'Joca',
  'Kiko',
  'Lia',
]

/** Digita o nome no lobby e espera ele aparecer como o nome da pessoa. */
export async function typeName(page: Page, name: string): Promise<void> {
  await page.getByLabel(pt('lobby.yourName')).fill(name)
  await page.getByRole('button', { name: pt('lobby.nameSave') }).click()
  await expect(page.locator('.you .nick')).toHaveText(name)
}

export function codeFromUrl(page: Page): string {
  const m = /#\/(?:join|table)\/([A-Z0-9]{6})$/.exec(page.url())
  if (!m) throw new Error(`Sem código na URL: ${page.url()}`)
  return m[1] as string
}

export async function expectNoAxe(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze()
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  )
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])
}

/** Chaves do estado interno que nunca podem chegar a um aparelho. */
const FORBIDDEN = [
  '"rng"',
  '"players"',
  '"seed"',
  '"config"',
  '"inst"',
  '"solution"',
  '"tokenHash"',
]
const SEAT_ONLY = ['me', 'room', 'tasks', 'cooldowns', 'presenceBoard', 'peek', 'puzzle']

interface Frame {
  t: string
  you?: string
  view?: { kind: string; me?: { seat: string } } & Record<string, unknown>
  events?: { to: { kind: string; seats?: string[] } }[]
}

/**
 * Vazamento (spec, seção 12) nas mensagens que o aparelho realmente recebeu: a mesa só recebe a
 * visão pública; cada celular, só a própria; eventos dirigidos só a quem pode ver; nada do
 * estado interno. Devolve quantas visões foram conferidas.
 */
export function checkFrames(device: Device): number {
  let you: string | null = null
  let views = 0
  for (const raw of device.frames) {
    for (const key of FORBIDDEN) expect(raw, `chave ${key}`).not.toContain(key)
    const msg = JSON.parse(raw) as Frame
    if (msg.t === 'welcome') you = msg.you ?? null
    if (msg.t !== 'state' || !msg.view) continue
    views += 1
    expect(you).not.toBeNull()
    if (you === 'table') {
      expect(msg.view.kind).toBe('table')
      for (const key of SEAT_ONLY) expect(Object.keys(msg.view)).not.toContain(key)
    } else {
      expect(msg.view.kind).toBe('seat')
      expect(msg.view.me?.seat).toBe(you)
    }
    for (const e of msg.events ?? []) {
      if (e.to.kind === 'seats') expect(e.to.seats).toContain(you)
    }
  }
  return views
}

/** Segura para ver o papel e confirma (a revelação do papel no celular). */
export async function seeRole(page: Page): Promise<void> {
  await page.getByRole('button', { name: pt('role.hold') }).press('Space')
  await page.getByRole('button', { name: pt('role.ready') }).click()
}

export async function closeAll(devices: Device[]): Promise<void> {
  for (const d of devices) await d.context.close()
}

/**
 * O palco da mesa aparece de verdade: ocupa a altura da janela e o conteúdo escalado fica dentro
 * dela. (Um texto cortado por `overflow: hidden` ainda passa em `toBeVisible`; isto não passa.)
 */
export async function expectStageShown(page: Page): Promise<void> {
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('Sem viewport')
  const stage = await page.locator('.stage').boundingBox()
  expect(stage?.height ?? 0).toBeGreaterThan(viewport.height * 0.9)
  const canvas = await page.locator('.stage .canvas').boundingBox()
  expect(canvas).not.toBeNull()
  const c = canvas as { x: number; y: number; width: number; height: number }
  expect(c.y).toBeGreaterThanOrEqual(-1)
  expect(c.y + c.height).toBeLessThanOrEqual(viewport.height + 1)
  expect(c.height).toBeGreaterThan(viewport.height * 0.5)
}
