import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOCALE,
  LOCALES,
  ROOM_IDS,
  appName,
  gameData,
  messages,
  pickLocale,
  placeholders,
  t,
  tf,
  type MessageKey,
} from '../src/index.ts'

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

  it('todos os idiomas usam os mesmos marcadores em cada texto', () => {
    for (const key of Object.keys(messages['pt-BR']) as MessageKey[]) {
      const expected = placeholders(messages['pt-BR'][key])
      for (const locale of LOCALES)
        expect(placeholders(messages[locale][key]), key).toEqual(expected)
    }
  })

  it('tf troca os marcadores e mantém os desconhecidos', () => {
    expect(tf('pt-BR', 'ui.goTo', { room: 'Cozinha' })).toBe('Ir para Cozinha')
    expect(tf('en', 'event.scare', { actor: 'Ana', victim: 'Bruno' })).toBe('Ana scared Bruno!')
    expect(tf('pt-BR', 'ui.votes', { cast: 3 })).toBe('3 de {total} votaram')
  })

  it('há texto para cada sala, estação, frase pronta e tipo de puzzle dos dados', () => {
    const keys = new Set(Object.keys(messages['pt-BR']))
    for (const room of ROOM_IDS) {
      expect(keys.has(`room.${room}`), room).toBe(true)
      expect(keys.has(`in.${room}`), room).toBe(true)
    }
    for (const room of gameData.map.rooms)
      for (const station of room.stations)
        expect(keys.has(`station.${station.id}`), station.id).toBe(true)
    for (const phrase of gameData.rules.chat.phrases)
      expect(keys.has(`phrase.${phrase.id}`), phrase.id).toBe(true)
    for (const type of gameData.rules.puzzleTypes)
      expect(keys.has(`puzzle.${type}`), type).toBe(true)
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
