// Mensagens entre cliente e servidor (spec, seção 8). Genérico no jogo: a visão, os eventos e as
// opções do lobby entram como parâmetros de tipo; a forma de cada ação é validada pelo jogo.
// O cliente nunca é confiável: toda mensagem que chega passa por `parseClientMessage`.

/** Versão do protocolo; muda quando uma mensagem deixa de ser compatível. */
export const PROTOCOL_VERSION = 1

/** Código da sala: sempre 6 caracteres, sem os ambíguos 0/O e 1/I/L (regras, seção 12). */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const ROOM_CODE_LENGTH = 6
const ROOM_CODE = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`)

export function isRoomCode(value: unknown): value is string {
  return typeof value === 'string' && ROOM_CODE.test(value)
}

/** Limpa o que a pessoa digitou: maiúsculas, sem espaços nem hífens. Não corrige letras. */
export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '')
}

/** Token de assento ou de mesa: 32 bytes aleatórios em base64url (43 caracteres). */
const TOKEN = /^[A-Za-z0-9_-]{43}$/
export function isToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN.test(value)
}

/** Batimento do cliente. O servidor responde sem acordar a sala (resposta automática). */
export const PING = 'ping'
export const PONG = 'pong'

export type RoomMode = 'table' | 'phones'
export type RoomLocale = 'pt-BR' | 'en'
export type SeatId = string
/** Quem está do outro lado: um assento ou a mesa. */
export type Viewer = SeatId | 'table'

// ---------- HTTP ----------

export interface CreateRoomRequest {
  mode: RoomMode
  locale: RoomLocale
}

export type ErrorCode =
  | 'bad-message'
  | 'version'
  | 'room-not-found'
  | 'room-full'
  | 'game-started'
  | 'bad-token'
  | 'rate-limited'
  | 'server-full'
  | 'room-closed'
  | 'replaced'

export type CreateRoomResponse =
  { ok: true; code: string; token: string } | { ok: false; error: ErrorCode }

/**
 * `GET /api/status`: o servidor está funcionando? O app pergunta só quando a conexão falha, para
 * distinguir "limite diário da Cloudflare atingido" (servidor cheio) de "sala não existe" ou de
 * rede fora do ar.
 */
export type StatusResponse = { ok: true } | { ok: false; error: 'server-full' }

export function parseCreateRoomRequest(raw: unknown): CreateRoomRequest | null {
  if (!isObject(raw)) return null
  if (raw.mode !== 'table' && raw.mode !== 'phones') return null
  if (raw.locale !== 'pt-BR' && raw.locale !== 'en') return null
  return { mode: raw.mode, locale: raw.locale }
}

// ---------- WebSocket: cliente → servidor ----------

export type LobbyCommand =
  | { type: 'set-options'; options: unknown }
  | { type: 'add-bot' }
  | { type: 'remove-bot'; seat: SeatId }
  /** Nome digitado pela pessoa. A forma vem aqui; o conteúdo, o servidor confere. */
  | { type: 'set-name'; name: string }
  | { type: 'start' }
  /**
   * Sair da sala no lobby ou depois do fim (libera o assento). Durante a partida, o assento
   * nunca é removido.
   */
  | { type: 'leave' }
  /** Depois do fim: o anfitrião leva todos de volta ao lobby, com os mesmos assentos. */
  | { type: 'play-again' }

export type ClientMessage =
  /** Primeira mensagem. `token: null` = entrar como pessoa nova (só no lobby). */
  | { t: 'hello'; v: number; token: string | null }
  | { t: 'lobby'; cmd: LobbyCommand }
  /** Ação do jogo; a forma é conferida pelo jogo, e a regra, pelo motor. */
  | { t: 'action'; action: unknown }
  /** Pede a visão completa de novo (depois de voltar do segundo plano, por exemplo). */
  | { t: 'resync' }

const SEAT_ID = /^[a-z0-9]{1,8}$/
/** Tamanho máximo do nome que chega (antes de limpar); o limite do jogo é menor e está nos dados. */
export const NAME_INPUT_MAX = 40

/** Lê uma mensagem do cliente. Devolve `null` se não for JSON válido ou tiver forma errada. */
export function parseClientMessage(text: unknown, maxBytes: number): ClientMessage | null {
  if (typeof text !== 'string' || text.length > maxBytes) return null
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(raw)) return null
  switch (raw.t) {
    case 'hello':
      if (typeof raw.v !== 'number' || !Number.isInteger(raw.v)) return null
      if (raw.token !== null && !isToken(raw.token)) return null
      return { t: 'hello', v: raw.v, token: raw.token }
    case 'lobby': {
      const cmd = parseLobbyCommand(raw.cmd)
      return cmd ? { t: 'lobby', cmd } : null
    }
    case 'action':
      return isObject(raw.action) ? { t: 'action', action: raw.action } : null
    case 'resync':
      return { t: 'resync' }
    default:
      return null
  }
}

function parseLobbyCommand(raw: unknown): LobbyCommand | null {
  if (!isObject(raw)) return null
  switch (raw.type) {
    case 'set-options':
      return isObject(raw.options) ? { type: 'set-options', options: raw.options } : null
    case 'remove-bot':
      return typeof raw.seat === 'string' && SEAT_ID.test(raw.seat)
        ? { type: 'remove-bot', seat: raw.seat }
        : null
    case 'set-name':
      return typeof raw.name === 'string' && raw.name.length <= NAME_INPUT_MAX
        ? { type: 'set-name', name: raw.name }
        : null
    case 'add-bot':
    case 'start':
    case 'leave':
    case 'play-again':
      return { type: raw.type }
    default:
      return null
  }
}

// ---------- WebSocket: servidor → cliente ----------

export interface LobbySeat {
  seat: SeatId
  /** Vazio enquanto a pessoa ainda não digitou o nome. */
  nickname: string
  badge: number
  bot: boolean
  connected: boolean
  host: boolean
}

export interface LobbyState<Options> {
  code: string
  mode: RoomMode
  phase: 'lobby' | 'playing' | 'finished'
  seats: LobbySeat[]
  you: Viewer
  hostSeat: SeatId | null
  options: Options
  minSeats: number
  maxSeats: number
  minHumans: number
  /** O anfitrião já pode começar (assentos e pessoas suficientes). */
  canStart: boolean
  /** Mesa ligada (só no modo mesa; `null` no modo só celulares). */
  tableOnline: boolean | null
}

/** Avisos da sala (públicos): quem caiu, quando um bot assumiu, quem voltou, a mesa. */
export type RoomNotice =
  | { kind: 'seat-away' | 'bot-took-over' | 'player-returned'; seat: SeatId }
  | { kind: 'table-away' | 'table-back' }

/** Situação pública da sala durante a partida. */
export interface RoomStatus {
  mode: RoomMode
  hostSeat: SeatId | null
  tableOnline: boolean | null
  /** Assentos jogados por bots agora (desde o início ou porque a pessoa caiu). */
  bots: SeatId[]
}

export type ServerMessage<View, Event, Options> =
  /** Resposta ao `hello`. `token` só vem quando um assento novo foi criado. */
  | { t: 'welcome'; v: number; you: Viewer; token: string | null; serverNow: number }
  | { t: 'lobby'; lobby: LobbyState<Options>; serverNow: number }
  /** A própria visão (`viewFor`) e os eventos que esta tela pode ver. */
  | {
      t: 'state'
      view: View
      events: Event[]
      notices: RoomNotice[]
      room: RoomStatus
      /** Um bot está jogando o seu assento agora. */
      bot: boolean
      serverNow: number
    }
  | { t: 'rejected'; reason: string }
  /** Erro final: o servidor fecha a conexão logo depois. */
  | { t: 'error'; code: ErrorCode }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
