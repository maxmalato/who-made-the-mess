// Apelido montado por listas (regras, seção 12): um par (animal, adjetivo) que vale nos dois
// idiomas. Em PT-BR o adjetivo concorda com o gênero do animal ("Raposa Atenta", "Lobo Atento").
import type { Locale } from './i18n/index.ts'
import type { NicknameList } from './schema.ts'

export interface NicknameId {
  animal: number
  trait: number
}

export function nicknameText(list: NicknameList, locale: Locale, id: NicknameId): string {
  const animal = list.animals[id.animal]
  const trait = list.traits[id.trait]
  if (!animal || !trait) throw new RangeError('Apelido fora das listas.')
  if (locale === 'en') return `${trait.en} ${animal.en}`
  return `${animal.pt} ${animal.ptGender === 'f' ? trait.ptF : trait.ptM}`
}
