// Tempo de conserto (regras, seção 7): fusíveis seguros por uma pessoa; válvulas seguras ao
// mesmo tempo, uma em cada sala. Usado pelos prazos (`advance`) e pela visão de quem segura,
// para a tela nunca refazer a conta.
import { allStations } from './map.ts'
import type { Effect, GameState, Player, StationId } from './types.ts'

type Breakdown = Extract<Effect, { kind: 'breakdown' }>

/** Zeladora entre quem segura: o tempo de segurar cai pelo fator dos dados. */
function repairFactor(state: GameState, players: Player[]): number {
  return players.some((p) => p.special === 'caretaker')
    ? state.rules.abilities.quickHands.repairFactor
    : 1
}

export function stationKindOf(s: GameState, station: StationId): string | null {
  return allStations(s.map).find((st) => st.id === station)?.kind ?? null
}

/** Quando os fusíveis seguros por `p` desde `since` ficam consertados. */
export function fusesDoneAt(s: GameState, p: Player, since: number): number {
  return since + s.rules.repair.fusesHoldMs * repairFactor(s, [p])
}

/**
 * Pane: se todas as válvulas estão seguras, desde quando (a última a ser segurada) e quando o
 * conserto termina; `null` enquanto falta alguém numa válvula.
 */
export function valvesTiming(
  s: GameState,
  effect: Breakdown,
): { since: number; at: number } | null {
  const valves = allStations(s.map).filter((st) => st.kind === 'valve')
  const holds = valves.map((v) => effect.held[v.id])
  if (valves.length === 0 || holds.some((h) => h === undefined)) return null
  const holders = holds.map((h) => s.players[h?.seat ?? ''] as Player)
  const since = Math.max(...holds.map((h) => h?.since ?? 0))
  return { since, at: since + s.rules.repair.valveHoldMs * repairFactor(s, holders) }
}
