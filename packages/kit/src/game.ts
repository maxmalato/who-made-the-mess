// Interface que o kit usa para conhecer um jogo (spec, seção 3). Em tempo real: relógio injetado,
// prazos (`nextDeadline`) e `advance`. O kit nunca olha dentro do estado do jogo.
import type { SeatId, Viewer } from '@who-made-the-mess/protocol'

export interface KitSeat {
  id: SeatId
  kind: 'human' | 'bot'
  nickname: string
  badge: number
}

export interface NewGameInput<Options> {
  seats: KitSeat[]
  hostSeat: SeatId
  options: Options
  seed: number
  now: number
}

export type Step<State, Event> = { state: State; events: Event[] }

export type TransitionResult<State, Event> =
  { ok: true; state: State; events: Event[] } | { ok: false; reason: string }

export interface BotDecision<Action, Memory> {
  action: Action | null
  memory: Memory
}

export interface GameDefinition<State, Action, Event, Options, View, Memory> {
  id: string
  /** Assentos (pessoas e bots) aceitos numa partida. */
  seats: { min: number; max: number }
  defaultOptions(): Options
  /** Junta as opções novas (parciais e não confiáveis) às atuais; `null` se inválidas. */
  parseOptions(raw: unknown, current: Options): Options | null
  /** Confere a forma de uma ação vinda do cliente; `null` se inválida. A regra é do motor. */
  parseAction(raw: unknown): Action | null
  newGame(input: NewGameInput<Options>): State
  transition(
    state: State,
    seat: SeatId,
    action: Action,
    now: number,
  ): TransitionResult<State, Event>
  /** Aplica, em ordem, tudo o que venceu até `now`. */
  advance(state: State, now: number): Step<State, Event>
  nextDeadline(state: State): number | null
  isFinished(state: State): boolean
  viewFor(state: State, viewer: Viewer): View
  eventsFor(events: readonly Event[], viewer: Viewer): Event[]
  /** Eventos-chave: pedem gravação imediata (início de reunião, fim de partida...). */
  isKeyEvent(event: Event): boolean
  bot: {
    initialMemory(): Memory
    /** Decide com a visão do próprio assento. `rolls`: números em [0, 1) do PRNG da sala. */
    move(
      view: View,
      memory: Memory,
      now: number,
      rolls: readonly number[],
    ): BotDecision<Action, Memory>
  }
}
