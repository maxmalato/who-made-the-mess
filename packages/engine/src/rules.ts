// Regras como funções puras (spec, seção 5).
import type { VoteTally } from './api.ts'
import type { GameResult, GameState, Player, RoomId, RulesData, SeatId, Task } from './types.ts'

/** Pontos de uma tarefa: base do nível menos o desconto de dica, com mínimo (regras, 6.4). */
export function pointsFor(task: Task, rules: RulesData): number {
  const paid = Math.max(0, task.hintsUsed - rules.hints.freeCount)
  return Math.max(rules.hints.minPoints, task.basePoints - paid * rules.hints.pointPenalty)
}

export function alivePlayers(state: GameState): Player[] {
  return state.seatOrder.map((s) => state.players[s] as Player).filter((p) => p.alive)
}

/** Pessoas vivas paradas numa sala (quem está andando não está em sala nenhuma). */
export function occupants(state: GameState, room: RoomId): Player[] {
  return alivePlayers(state).filter((p) => p.room === room && p.movingTo === null)
}

/** Todos os assentos que estão numa sala (vivos e sombras), para endereçar eventos. */
export function seatsInRoom(state: GameState, room: RoomId): SeatId[] {
  return state.seatOrder.filter((s) => {
    const p = state.players[s] as Player
    return p.room === room && p.movingTo === null
  })
}

export function hasBlackout(state: GameState): boolean {
  return state.effects.some((e) => e.kind === 'blackout')
}

export function hasBreakdown(state: GameState): boolean {
  return state.effects.some((e) => e.kind === 'breakdown')
}

/** Um Traquinas vivo pode dar susto num Morador vivo da mesma sala (regras, 5.3). */
export function canScare(state: GameState, actor: SeatId, target: SeatId): boolean {
  const a = state.players[actor]
  const t = state.players[target]
  if (!a || !t || actor === target) return false
  return (
    state.phase === 'playing' &&
    a.alive &&
    a.side === 'trickster' &&
    t.alive &&
    t.side === 'resident' &&
    a.movingTo === null &&
    t.movingTo === null &&
    a.room === t.room &&
    state.now >= state.protectedUntil &&
    state.now >= a.cooldowns.scare
  )
}

/** Totais: Pular conta como candidato (decisão de 09/12/2026). */
export function tallyVotes(
  votes: Record<SeatId, SeatId | 'skip'>,
  candidates: readonly SeatId[],
): VoteTally {
  const bySeat: Record<SeatId, number> = {}
  for (const seat of candidates) bySeat[seat] = 0
  let skip = 0
  for (const target of Object.values(votes)) {
    if (target === 'skip') skip++
    else bySeat[target] = (bySeat[target] ?? 0) + 1
  }
  return { bySeat, skip }
}

/** Mais votado; Pular mais votado ou empate no topo = ninguém. Voto ausente conta como Pular. */
export function voteWinner(tally: VoteTally, absent: number): SeatId | null {
  const skip = tally.skip + absent
  let best: SeatId | null = null
  let bestCount = -1
  let tied = false
  for (const [seat, count] of Object.entries(tally.bySeat)) {
    if (count > bestCount) {
      best = seat
      bestCount = count
      tied = false
    } else if (count === bestCount) {
      tied = true
    }
  }
  if (best === null || bestCount <= 0 || tied || skip >= bestCount) return null
  return best
}

export function allRealTasksDone(state: GameState): boolean {
  return Object.values(state.players).every((p) => p.tasks.every((t) => t.decoy || t.done))
}

/**
 * Confere a vitória na ordem decidida em 09/12/2026 (regras, seção 10): todos os Traquinas
 * eliminados, casa 100%, igualdade, Pane, relógio. Durante a reunião o relógio e a Pane
 * estão parados.
 */
export function checkWin(state: GameState): Omit<GameResult, 'at'> | null {
  if (state.phase === 'finished') return null
  const alive = alivePlayers(state)
  const tricksters = alive.filter((p) => p.side === 'trickster').length
  const residents = alive.filter((p) => p.side === 'resident').length
  if (tricksters === 0) return { winner: 'resident', reason: 'allTricksters' }
  // Casa 100%: todas as tarefas reais feitas (ver pontos em aberto sobre o desconto de dica).
  if (allRealTasksDone(state)) return { winner: 'resident', reason: 'tasks' }
  if (tricksters >= residents) return { winner: 'trickster', reason: 'parity' }
  if (state.phase === 'playing') {
    if (state.effects.some((e) => e.kind === 'breakdown' && e.deadline <= state.now)) {
      return { winner: 'trickster', reason: 'breakdown' }
    }
    if (state.now >= state.partyEndsAt) return { winner: 'trickster', reason: 'clock' }
  }
  return null
}
