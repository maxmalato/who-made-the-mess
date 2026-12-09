// Motor de regras puro: sem I/O, sem relógio real e sem Math.random (spec, seções 3 a 5).
export * from './api.ts'
export * from './puzzle.ts'
export * from './types.ts'
export { advance, nextDeadline } from './advance.ts'
export { door, doorNeighbors, neighbors, roomDef, secretPassageFrom, stationDef } from './map.ts'
export { chooseHintKind, sanitizeTelemetry } from './hints.ts'
export { deriveSeed, nextInt, nextUint32, seedRng, shuffle } from './rng.ts'
export {
  alivePlayers,
  allRealTasksDone,
  canScare,
  checkWin,
  occupants,
  pointsFor,
  tallyVotes,
  voteWinner,
} from './rules.ts'
export {
  LEVELS,
  SetupError,
  assignRoles,
  assignSpecials,
  assignTasks,
  drawStationPuzzleTypes,
  newGame,
  totalPoints,
  tricksterCountFor,
  type GameData,
} from './setup.ts'
export { sanitizeChatText, transition } from './transition.ts'
export { eventsFor, viewFor, visiblePeople } from './view.ts'

/** Identificador da definição de jogo, usado pelo `kit`. */
export const GAME_ID = 'who-made-the-mess'
