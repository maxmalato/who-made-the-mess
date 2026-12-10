// Salas, assentos, reconexão, limites e modo mesa, agnóstico de jogo (spec, seções 3, 8 a 10).
export { ROOM_CODE_LENGTH } from '@who-made-the-mess/protocol'
export { roomCodeFromBytes } from './codes.ts'
export type {
  BotDecision,
  GameDefinition,
  KitSeat,
  NewGameInput,
  Step,
  TransitionResult,
} from './game.ts'
export { EMPTY_COUNTER, countMessage, type WindowCounter } from './limits.ts'
export { nextKitInt, nextKitUint32, seedKitRng, type KitRng } from './rng.ts'
export {
  RoomCore,
  type ActError,
  type BotSlot,
  type CreateRoomInput,
  type JoinResult,
  type LobbyError,
  type NameError,
  type NicknameId,
  type NicknameSource,
  type Outbox,
  type Presence,
  type RoomData,
  type RoomRules,
  type SeatRecord,
} from './room.ts'
export { TOKEN_BYTES, hashToken, sameHash, tokenFromBytes, type DigestCrypto } from './tokens.ts'
