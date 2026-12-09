// Conteúdo do jogo: textos (i18n), dados do mapa e das regras (validados por schema).
export * from './i18n/index.ts'
export { gameData, parseGameData, wordList } from './game-data.ts'
export {
  ROOM_IDS,
  mansionMapSchema,
  puzzleParamsSchema,
  rulesDataSchema,
  wordListSchema,
} from './schema.ts'
