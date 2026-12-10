// Quem Bagunçou? visto pelo kit: liga o motor, os puzzles, os bots e os dados à interface
// `GameDefinition`. Aqui só se confere a FORMA das ações e opções vindas do cliente; a regra é
// sempre do motor. Campos a mais são descartados.
import { DEFAULT_SKILL, EMPTY_MEMORY, botMove, type BotMemory } from '@who-made-the-mess/bots'
import {
  ROOM_IDS,
  blockedWords,
  checkName,
  gameData,
  nicknameList,
  nicknameText,
  roomParams,
  wordList,
} from '@who-made-the-mess/content'
import type { Locale } from '@who-made-the-mess/content'
import {
  advance,
  eventsFor,
  newGame,
  nextDeadline,
  transition,
  viewFor,
  type Action,
  type ChatMode,
  type GameEvent,
  type GameState,
  type PrankType,
  type RoomId,
  type SeatView,
  type TableView,
} from '@who-made-the-mess/engine'
import type { GameDefinition, NicknameSource } from '@who-made-the-mess/kit'
import { createPuzzleRegistry } from '@who-made-the-mess/puzzles'

/** Opções do lobby (regras, seção 12). */
export interface GameOptions {
  partyMs: number
  chatMode: ChatMode
  specialsOn: boolean
  revealRole: boolean
}

export type GameView = SeatView | TableView

export type MansionDefinition = GameDefinition<
  GameState,
  Action,
  GameEvent,
  GameOptions,
  GameView,
  BotMemory
>

const puzzles = createPuzzleRegistry({ words: wordList })
const CHAT_MODES: readonly ChatMode[] = ['free', 'phrasesOnly', 'off']
const PRANKS: readonly PrankType[] = ['blackout', 'doorLock', 'breakdown']
const KEY_EVENTS = new Set<GameEvent['payload']['type']>([
  'meeting-started',
  'meeting-result',
  'meeting-ended',
  'game-finished',
])

/** Identificadores curtos (estação, assento, frase). */
const ID = /^[A-Za-z0-9_-]{1,40}$/

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)
const isRoom = (v: unknown): v is RoomId =>
  typeof v === 'string' && (ROOM_IDS as readonly string[]).includes(v)

/** Confere a forma de uma ação. Devolve uma cópia só com os campos conhecidos, ou `null`. */
export function parseAction(raw: unknown): Action | null {
  if (!isObj(raw)) return null
  switch (raw.type) {
    case 'move':
    case 'secret-passage':
      return isRoom(raw.to) ? { type: raw.type, to: raw.to } : null
    case 'open-station':
    case 'swap-puzzle':
    case 'fake-task':
      return isId(raw.station) ? { type: raw.type, station: raw.station } : null
    case 'leave-station':
      return raw.state === undefined
        ? { type: 'leave-station' }
        : { type: 'leave-station', state: raw.state }
    case 'puzzle-submit':
      return isId(raw.station) && raw.finalState !== undefined
        ? { type: 'puzzle-submit', station: raw.station, finalState: raw.finalState }
        : null
    case 'puzzle-move':
      return isId(raw.station) && raw.move !== undefined
        ? { type: 'puzzle-move', station: raw.station, move: raw.move }
        : null
    case 'ask-hint': {
      if (!isId(raw.station)) return null
      const telemetry = isObj(raw.telemetry) ? raw.telemetry : {}
      // A telemetria é limpa pelo motor (sanitizeTelemetry): no máximo piora a própria ajuda.
      const action: Action = {
        type: 'ask-hint',
        station: raw.station,
        telemetry: telemetry as never,
      }
      return raw.state === undefined ? action : { ...action, state: raw.state }
    }
    case 'scare':
      return isId(raw.target) ? { type: 'scare', target: raw.target } : null
    case 'prank': {
      if (!PRANKS.includes(raw.prank as PrankType)) return null
      const prank = raw.prank as PrankType
      if (raw.door === undefined) return { type: 'prank', prank }
      const door = raw.door
      if (!Array.isArray(door) || door.length !== 2 || !isRoom(door[0]) || !isRoom(door[1]))
        return null
      return { type: 'prank', prank, door: [door[0], door[1]] }
    }
    case 'repair':
      return isId(raw.station) && typeof raw.hold === 'boolean'
        ? { type: 'repair', station: raw.station, hold: raw.hold }
        : null
    case 'use-presence-board':
    case 'ring-bell':
      return { type: raw.type }
    case 'use-ability':
      return raw.ability === 'peek' && isRoom(raw.room)
        ? { type: 'use-ability', ability: 'peek', room: raw.room }
        : null
    case 'report-finding':
      return isId(raw.victim) ? { type: 'report-finding', victim: raw.victim } : null
    case 'chat':
      return typeof raw.text === 'string' && raw.text.length <= 500
        ? { type: 'chat', text: raw.text }
        : null
    case 'quick-phrase': {
      const args = raw.args
      if (!isId(raw.phraseId) || !Array.isArray(args) || args.length > 4) return null
      if (!args.every((a) => typeof a === 'string' && a.length <= 40)) return null
      return { type: 'quick-phrase', phraseId: raw.phraseId, args: args as string[] }
    }
    case 'vote':
      return raw.target === 'skip' || isId(raw.target)
        ? { type: 'vote', target: raw.target as string }
        : null
    case 'mute':
      return isId(raw.seat) ? { type: 'mute', seat: raw.seat } : null
    default:
      return null
  }
}

export function defaultOptions(): GameOptions {
  return {
    partyMs: gameData.rules.partyDurationsMs.default,
    chatMode: 'free',
    specialsOn: false,
    revealRole: true,
  }
}

/** Junta opções parciais às atuais; `null` se algum valor não for aceito. */
export function parseOptions(raw: unknown, current: GameOptions): GameOptions | null {
  if (!isObj(raw)) return null
  const next = { ...current }
  if (raw.partyMs !== undefined) {
    if (!gameData.rules.partyDurationsMs.options.includes(raw.partyMs as number)) return null
    next.partyMs = raw.partyMs as number
  }
  if (raw.chatMode !== undefined) {
    if (!CHAT_MODES.includes(raw.chatMode as ChatMode)) return null
    next.chatMode = raw.chatMode as ChatMode
  }
  for (const key of ['specialsOn', 'revealRole'] as const) {
    if (raw[key] === undefined) continue
    if (typeof raw[key] !== 'boolean') return null
    next[key] = raw[key]
  }
  return next
}

export const mansionGame: MansionDefinition = {
  id: 'who-made-the-mess',
  seats: { min: gameData.rules.players.min, max: gameData.rules.players.max },
  defaultOptions,
  parseOptions,
  parseAction,
  newGame: ({ seats, hostSeat, options, seed, now }) =>
    newGame({ seats, hostSeat, ...options }, gameData, seed, now).state,
  transition: (state, seat, action, now) => transition(state, seat, action, { now, puzzles }),
  advance: (state, now) => advance(state, now),
  nextDeadline,
  isFinished: (state) => state.phase === 'finished',
  viewFor: (state, viewer) => viewFor(state, viewer),
  eventsFor: (events, viewer) => eventsFor(events, viewer),
  isKeyEvent: (event) => KEY_EVENTS.has(event.payload.type),
  bot: {
    initialMemory: () => EMPTY_MEMORY,
    move: (view, memory, now, rolls) =>
      botMove({
        view: view as SeatView,
        map: gameData.map,
        skill: DEFAULT_SKILL,
        memory,
        now,
        rolls: [...rolls],
      }),
  },
}

/** Apelidos dos bots no idioma da sala e a conferência do nome que cada pessoa digita. */
export function nicknamesFor(locale: Locale): NicknameSource {
  return {
    animals: nicknameList.animals.length,
    traits: nicknameList.traits.length,
    text: (id) => nicknameText(nicknameList, locale, id),
    check: (raw, taken) => checkName(raw, taken, roomParams.nameLength, blockedWords),
  }
}

/**
 * O que vai para o armazenamento: o estado sem o chat da reunião, que é efêmero (só em memória,
 * nunca gravado). Se a sala reiniciar no meio de uma reunião, o chat volta vazio.
 */
export function stateToStore(state: GameState): GameState {
  if (!state.meeting || state.meeting.chat.length === 0) return state
  return { ...state, meeting: { ...state.meeting, chat: [] } }
}
