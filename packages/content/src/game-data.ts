// Dados do jogo validados (mapa e regras). Mudança de valor é mudança aqui, nos JSON.
import type { GameData } from '@who-made-the-mess/engine'
import mansionJson from './data/mansion.json' with { type: 'json' }
import rulesJson from './data/rules.json' with { type: 'json' }
import { mansionMapSchema, rulesDataSchema } from './schema.ts'

/** Valida dados arbitrários. Lança um erro do Zod com a lista de problemas. */
export function parseGameData(input: { rules: unknown; map: unknown }): GameData {
  return { rules: rulesDataSchema.parse(input.rules), map: mansionMapSchema.parse(input.map) }
}

/** Dados oficiais da v1 (A Mansão), já validados. */
export const gameData: GameData = parseGameData({ rules: rulesJson, map: mansionJson })
