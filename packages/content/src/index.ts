// Conteúdo do jogo: textos (i18n), dados do mapa e das regras (validados por schema).
export * from './i18n/index.ts'
export {
  blockedWords,
  gameData,
  nicknameList,
  parseGameData,
  roomParams,
  simTargets,
  wordList,
} from './game-data.ts'
export { nicknameText, type NicknameId } from './nicknames.ts'
export {
  checkName,
  cleanName,
  filterKey,
  hasBlockedWord,
  sameNameKey,
  type NameCheck,
  type NameError,
} from './names.ts'
export {
  ROOM_IDS,
  blockedWordsSchema,
  mansionMapSchema,
  nicknameListSchema,
  puzzleParamsSchema,
  roomParamsSchema,
  rulesDataSchema,
  simTargetsSchema,
  wordListSchema,
  type BlockedWords,
  type NameLength,
  type NicknameList,
  type RoomParams,
  type SimTargets,
} from './schema.ts'
