// Dados do jogo validados (mapa e regras). Mudança de valor é mudança aqui, nos JSON.
import type { GameData } from '@who-made-the-mess/engine'
import blockedWordsJson from './data/blocked-words.json' with { type: 'json' }
import mansionJson from './data/mansion.json' with { type: 'json' }
import nicknamesJson from './data/nicknames.json' with { type: 'json' }
import roomJson from './data/room.json' with { type: 'json' }
import rulesJson from './data/rules.json' with { type: 'json' }
import simTargetsJson from './data/sim-targets.json' with { type: 'json' }
import wordsJson from './data/words.json' with { type: 'json' }
import {
  blockedWordsSchema,
  mansionMapSchema,
  nicknameListSchema,
  roomParamsSchema,
  rulesDataSchema,
  simTargetsSchema,
  wordListSchema,
  type BlockedWords,
  type NicknameList,
  type RoomParams,
  type SimTargets,
} from './schema.ts'

/** Valida dados arbitrários. Lança um erro do Zod com a lista de problemas. */
export function parseGameData(input: { rules: unknown; map: unknown }): GameData {
  return { rules: rulesDataSchema.parse(input.rules), map: mansionMapSchema.parse(input.map) }
}

/** Dados oficiais da v1 (A Mansão), já validados. */
export const gameData: GameData = parseGameData({ rules: rulesJson, map: mansionJson })

/** Palavras do puzzle Palavras, por número de letras (lista curada, validada). */
export const wordList: Readonly<Record<string, readonly string[]>> = wordListSchema.parse(wordsJson)

/** Metas da simulação (regras, seção 13), validadas. Usadas pelo pacote `sim`. */
export const simTargets: SimTargets = simTargetsSchema.parse(simTargetsJson)

/** Listas de apelidos (adjetivo + animal), validadas. */
export const nicknameList: NicknameList = nicknameListSchema.parse(nicknamesJson)

/** Parâmetros das salas (kit e servidor), validados. */
export const roomParams: RoomParams = roomParamsSchema.parse(roomJson)

/** Palavras bloqueadas em nomes (melhor esforço), validadas. */
export const blockedWords: BlockedWords = blockedWordsSchema.parse(blockedWordsJson)
