// Prazos do tempo real (spec, seção 5): `advance` aplica, em ordem e um de cada vez, tudo
// o que venceu até `now`; `nextDeadline` diz quando o servidor deve acordar.
import type { GameEvent } from './api.ts'
import { allStations } from './map.ts'
import { Draft } from './ops.ts'
import type { GameState, Player, PuzzleRecord } from './types.ts'
import { cloneState } from './util.ts'

interface Due {
  at: number
  /** Ordem entre prazos do mesmo ms (decidida em 09/12/2026: a Pane antes do relógio). */
  rank: number
  apply: (d: Draft) => void
}

function repairFactor(state: GameState, players: Player[]): number {
  return players.some((p) => p.special === 'caretaker')
    ? state.rules.abilities.quickHands.repairFactor
    : 1
}

function dueItems(s: GameState): Due[] {
  if (s.phase === 'finished') return []
  const items: Due[] = []
  if (s.phase === 'meeting') {
    if (s.meeting)
      items.push({ at: s.meeting.phaseEndsAt, rank: 7, apply: (d) => d.advanceMeeting() })
    return items
  }
  for (const seat of s.seatOrder) {
    const p = s.players[seat] as Player
    const moving = p.movingTo
    if (moving) {
      items.push({
        at: moving.arriveAt,
        rank: 0,
        apply: (d) => {
          const me = d.player(seat)
          me.room = moving.room
          me.movingTo = null
          if (me.alive) {
            d.toRoom(moving.room, [seat], seat, (who) => ({
              type: 'person-arrived',
              seat: who,
              room: moving.room,
              viaPassage: moving.viaPassage,
            }))
          }
        },
      })
    }
    const act = p.activity
    if (act?.kind === 'decoy') {
      items.push({
        at: act.until,
        rank: 1,
        apply: (d) => {
          const me = d.player(seat)
          const task = me.tasks.find((t) => t.station === act.station && t.decoy)
          if (task) task.done = true
          me.activity = null
        },
      })
    } else if (act?.kind === 'presenceBoard') {
      items.push({ at: act.until, rank: 1, apply: (d) => (d.player(seat).activity = null) })
    } else if (act?.kind === 'repair' && stationKindOf(s, act.station) === 'fuses') {
      const hold = s.rules.repair.fusesHoldMs * repairFactor(s, [p])
      items.push({ at: act.since + hold, rank: 3, apply: (d) => d.endPrank('blackout', true) })
    }
    if (p.peek)
      items.push({ at: p.peek.until, rank: 2, apply: (d) => (d.player(seat).peek = null) })
    // Puzzle parado: troca de puzzle e espera da dica (regras, 6.3 e 6.4).
    for (const task of p.tasks) {
      const rec = task.puzzle
      if (rec?.swapReadyAt != null) {
        items.push({
          at: rec.swapReadyAt,
          rank: 1,
          apply: (d) => (puzzleOf(d, seat, task.station).swapReadyAt = null),
        })
      }
      if (rec?.hint && !rec.hint.ready) {
        items.push({
          at: rec.hint.readyAt,
          rank: 1,
          apply: (d) => {
            const r = puzzleOf(d, seat, task.station)
            if (!r.hint) return
            r.hint.ready = true
            r.state = r.hint.nextState
            d.toSeats([seat], { type: 'hint-ready', station: task.station })
          },
        })
      }
    }
  }
  const valves = allStations(s.map).filter((st) => st.kind === 'valve')
  for (const effect of s.effects) {
    if (effect.kind === 'breakdown') {
      const holds = valves.map((v) => effect.held[v.id])
      if (valves.length > 0 && holds.every((h) => h !== undefined)) {
        const holders = holds.map((h) => s.players[h?.seat ?? ''] as Player)
        const since = Math.max(...holds.map((h) => h?.since ?? 0))
        const at = since + s.rules.repair.valveHoldMs * repairFactor(s, holders)
        items.push({ at, rank: 3, apply: (d) => d.endPrank('breakdown', true) })
      }
      // A falha da Pane só encerra a partida (checkWin confere o prazo).
      items.push({ at: effect.deadline, rank: 5, apply: () => undefined })
    } else {
      const kind = effect.kind
      items.push({ at: effect.expiresAt, rank: 4, apply: (d) => d.endPrank(kind, false) })
    }
  }
  items.push({ at: s.partyEndsAt, rank: 6, apply: () => undefined })
  return items
}

function puzzleOf(d: Draft, seat: string, station: string): PuzzleRecord {
  const rec = d.player(seat).tasks.find((t) => t.station === station && !t.decoy)?.puzzle
  if (!rec) throw new Error('Puzzle sumiu antes do prazo.')
  return rec
}

function stationKindOf(s: GameState, station: string): string | null {
  return allStations(s.map).find((st) => st.id === station)?.kind ?? null
}

function earliest(items: Due[]): Due | null {
  let best: Due | null = null
  for (const item of items) {
    if (!best || item.at < best.at || (item.at === best.at && item.rank < best.rank)) best = item
  }
  return best
}

/** Menor prazo pendente, ou `null` se não há nada a esperar (partida encerrada). */
export function nextDeadline(state: GameState): number | null {
  return earliest(dueItems(state))?.at ?? null
}

/** Aplica sobre o rascunho os prazos vencidos até `now`, um de cada vez. */
export function runDue(d: Draft, now: number): void {
  if (now < d.s.now) return
  // Cada prazo aplicado remove a própria origem; o limite só protege contra erro de dados.
  for (let guard = 0; guard < 100_000; guard++) {
    const item = earliest(dueItems(d.s))
    if (!item || item.at > now) break
    d.s.now = Math.max(d.s.now, item.at)
    item.apply(d)
    d.settle()
  }
  d.s.now = now
}

/**
 * Aplica tudo o que venceu até `now`, sem mutar a entrada. Sem prazo vencido, não copia o
 * estado inteiro: só anda o relógio (cópia rasa) ou devolve a própria entrada.
 */
export function advance(
  state: GameState,
  now: number,
): { ok: true; state: GameState; events: GameEvent[] } {
  const deadline = nextDeadline(state)
  if (deadline === null || deadline > now) {
    return { ok: true, state: now > state.now ? { ...state, now } : state, events: [] }
  }
  const d = new Draft(cloneState(state))
  runDue(d, now)
  return { ok: true, state: d.s, events: d.events }
}
