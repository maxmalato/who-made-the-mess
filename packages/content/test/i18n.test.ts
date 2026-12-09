import { describe, expect, it } from 'vitest'
import { DEFAULT_LOCALE, LOCALES, appName, messages, pickLocale, t } from '../src/index.ts'

describe('i18n', () => {
  it('todos os idiomas têm as mesmas chaves', () => {
    const keys = Object.keys(messages['pt-BR']).sort()
    for (const locale of LOCALES) {
      expect(Object.keys(messages[locale]).sort()).toEqual(keys)
    }
  })

  it('nenhum texto está vazio', () => {
    for (const locale of LOCALES) {
      for (const value of Object.values(messages[locale])) {
        expect(value.trim()).not.toBe('')
      }
    }
  })

  it('o nome do jogo vem da constante única appName', () => {
    for (const locale of LOCALES) {
      expect(t(locale, 'appName')).toBe(appName)
    }
  })

  it('escolhe o idioma pelas preferências do navegador', () => {
    expect(pickLocale(['en-US', 'pt-BR'])).toBe('en')
    expect(pickLocale(['pt-PT'])).toBe('pt-BR')
    expect(pickLocale(['fr-FR'])).toBe(DEFAULT_LOCALE)
    expect(pickLocale([])).toBe(DEFAULT_LOCALE)
  })
})
