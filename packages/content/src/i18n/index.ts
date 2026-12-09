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
