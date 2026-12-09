// Conteúdo do jogo: textos (i18n), dados do mapa e das regras (validados por schema).
export * from './i18n/index.ts'
export {
  gameData,
  nicknameList,
  parseGameData,
  roomParams,
  simTargets,
  wordList,
} from './game-data.ts'
export { nicknameText, type NicknameId } from './nicknames.ts'
export {
  ROOM_IDS,
  mansionMapSchema,
  nicknameListSchema,
  puzzleParamsSchema,
  roomParamsSchema,
  rulesDataSchema,
  simTargetsSchema,
  wordListSchema,
  type NicknameList,
  type RoomParams,
  type SimTargets,
} from './schema.ts'
