import { en } from './en.ts'
import { ptBR } from './pt-BR.ts'

/** Textos do jogo. O PT-BR define as chaves; o inglês precisa ter todas. */
export type Messages = { readonly [K in keyof typeof ptBR]: string }
export type MessageKey = keyof Messages

export const LOCALES = ['pt-BR', 'en'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'pt-BR'

export const messages: Record<Locale, Messages> = { 'pt-BR': ptBR, en }

/** Devolve o texto de uma chave no idioma pedido. */
export function t(locale: Locale, key: MessageKey): string {
  return messages[locale][key]
}

/** Devolve o texto com os marcadores ({name}, {room}...) trocados pelos valores. */
export function tf(locale: Locale, key: MessageKey, vars: Record<string, string | number>): string {
  return t(locale, key).replace(/\{(\w+)\}/g, (mark: string, name: string) =>
    name in vars ? String(vars[name]) : mark,
  )
}

/** Marcadores usados por um texto (para conferir que os idiomas usam os mesmos). */
export function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string).sort()
}

/** Escolhe o idioma a partir das preferências do navegador (ex.: navigator.languages). */
export function pickLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const lower = tag.toLowerCase()
    if (lower.startsWith('pt')) return 'pt-BR'
    if (lower.startsWith('en')) return 'en'
  }
  return DEFAULT_LOCALE
}

export { appName } from './app-name.ts'
