// Dados que as telas de lobby desenham. Quem preenche é o `kit` no servidor (Etapa 6);
// nesta etapa, o sandbox e a galeria de telas.
import type { ChatMode } from '@who-made-the-mess/engine'

export interface LobbySeatInfo {
  nickname: string
  badge: number
  bot: boolean
  connected: boolean
  host: boolean
  you: boolean
}

export interface LobbyOptions {
  partyMs: number
  chatMode: ChatMode
  specialsOn: boolean
  revealRole: boolean
}

export interface LobbyInfo {
  /** Código da sala: sempre 6 caracteres. */
  code: string
  /** Endereço para entrar (vai no QR). */
  joinUrl: string
  seats: LobbySeatInfo[]
  options: LobbyOptions
  minPlayers: number
  maxPlayers: number
  /** Mínimo de pessoas de verdade (o servidor confere; ausente na galeria). */
  minHumans?: number
  /** O servidor já aceita começar (assentos e pessoas suficientes). */
  canStart?: boolean
}
