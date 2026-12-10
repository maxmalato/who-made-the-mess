// Operações sobre um rascunho do estado (já copiado). Só `transition` e `advance` as chamam,
// sempre sobre uma cópia: a entrada nunca é mutada.
import type { EventPayload, GameEvent } from './api.ts'
import {
  alivePlayers,
  checkWin,
  hasBlackout,
  seatsInRoom,
  tallyVotes,
  voteWinner,
} from './rules.ts'
import type { GameState, Notice, Player, PrankType, RoomId, SeatId } from './types.ts'

/** Aviso sem os campos que a própria função preenche. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
type NoticeInput = DistributiveOmit<Notice, 'id' | 'at'>

export class Draft {
  readonly events: GameEvent[] = []
  readonly s: GameState
  constructor(s: GameState) {
    this.s = s
  }

  player(seat: SeatId): Player {
    const p = this.s.players[seat]
    if (!p) throw new Error('Assento desconhecido.')
    return p
  }

  toAll(payload: EventPayload): void {
    this.events.push({ at: this.s.now, to: { kind: 'all' }, payload })
  }

  toSeats(seats: SeatId[], payload: EventPayload): void {
    if (seats.length > 0)
      this.events.push({ at: this.s.now, to: { kind: 'seats', seats }, payload })
  }

  /**
   * Evento visto por quem está numa sala. Durante o Apagão, os Moradores recebem a versão
   * sem identidade (`null`); os Traquinas continuam vendo quem foi.
   */
  toRoom(
    room: RoomId,
    exclude: SeatId[],
    actor: SeatId,
    build: (who: SeatId | null) => EventPayload,
  ): void {
    const seats = seatsInRoom(this.s, room).filter((s) => !exclude.includes(s))
    const dark = hasBlackout(this.s)
    const named = seats.filter((s) => !dark || this.player(s).side === 'trickster')
    const anonymous = seats.filter((s) => !named.includes(s))
    this.toSeats(named, build(actor))
    this.toSeats(anonymous, build(null))
  }

  notice(input: NoticeInput): void {
    const notice = { ...input, id: this.s.nextNoticeId, at: this.s.now } as Notice
    this.s.nextNoticeId++
    this.s.notices.push(notice)
    const extra = this.s.notices.length - this.s.rules.maxNotices
    if (extra > 0) this.s.notices.splice(0, extra)
  }

  endPrank(prank: PrankType, repaired: boolean): void {
    // Quem segurava um conserto dessa travessura solta (mesmo que ela já tenha acabado).
    const station = prank === 'blackout' ? 'fuses' : prank === 'breakdown' ? 'valve' : null
    if (station) {
      for (const p of Object.values(this.s.players)) {
        if (p.activity?.kind === 'repair' && this.stationKind(p.activity.station) === station) {
          p.activity = null
        }
      }
    }
    const before = this.s.effects.length
    this.s.effects = this.s.effects.filter((e) => e.kind !== prank)
    if (this.s.effects.length === before) return
    this.notice({ kind: 'prank-ended', prank, repaired })
    this.toAll({ type: 'prank-ended', prank, repaired })
  }

  stationKind(station: string): string | null {
    for (const room of this.s.map.rooms) {
      const found = room.stations.find((st) => st.id === station)
      if (found) return found.kind
    }
    return null
  }

  /** Para tudo o que a pessoa estava fazendo (andar, puzzle, conserto, fachada). */
  stopPlayer(p: Player): void {
    p.movingTo = null
    p.activity = null
    p.peek = null
    for (const effect of this.s.effects) {
      if (effect.kind === 'breakdown') {
        effect.held = Object.fromEntries(
          Object.entries(effect.held).filter(([, hold]) => hold.seat !== p.seat),
        )
      }
    }
  }

  /** Abre uma reunião (regras, seção 8). */
  startMeeting(
    caller: SeatId,
    reason: 'bell' | 'finding',
    victim: SeatId | null,
    room: RoomId | null,
  ): void {
    const { rules } = this.s
    if (rules.meeting.cancelsEffects) {
      for (const prank of ['blackout', 'doorLock', 'breakdown'] as const)
        this.endPrank(prank, false)
    }
    for (const p of Object.values(this.s.players)) this.stopPlayer(p)
    if (victim !== null) {
      this.player(victim).knownEliminated = true
      this.s.findings = this.s.findings.filter((f) => f.victim !== victim)
    }
    this.s.phase = 'meeting'
    this.s.meeting = {
      caller,
      reason,
      findingVictim: victim,
      findingRoom: room,
      startedAt: this.s.now,
      phase: 'opening',
      phaseEndsAt: this.s.now + rules.meeting.openingMs,
      chat: [],
      nextChatId: 1,
      votes: {},
      outcome: null,
    }
    this.notice({ kind: 'meeting-called', reason, caller, room, victim })
    this.toAll({ type: 'meeting-started', reason, caller, room, victim })
    this.toAll({ type: 'meeting-phase', phase: 'opening', endsAt: this.s.meeting.phaseEndsAt })
  }

  /** Assentos que aparecem como "na partida" (podem receber voto). */
  publicCandidates(): SeatId[] {
    return this.s.seatOrder.filter((seat) => !this.player(seat).knownEliminated)
  }

  /** Passa a reunião para a fase seguinte quando o prazo vence. */
  advanceMeeting(): void {
    const m = this.s.meeting
    if (!m) return
    const { rules } = this.s
    if (m.phase === 'opening') {
      m.phase = 'chat'
      m.phaseEndsAt = this.s.now + rules.meeting.chatMs
    } else if (m.phase === 'chat') {
      m.phase = 'vote'
      m.phaseEndsAt = this.s.now + rules.meeting.voteMs
    } else if (m.phase === 'vote') {
      this.resolveVote()
      m.phase = 'result'
      m.phaseEndsAt = this.s.now + rules.meeting.resultMs
    } else {
      this.endMeeting()
      return
    }
    this.toAll({ type: 'meeting-phase', phase: m.phase, endsAt: m.phaseEndsAt })
  }

  private resolveVote(): void {
    const m = this.s.meeting
    if (!m) return
    const voters = alivePlayers(this.s).map((p) => p.seat)
    const tally = tallyVotes(m.votes, this.publicCandidates())
    const absent = voters.filter((seat) => m.votes[seat] === undefined).length
    const eliminated = voteWinner(tally, absent)
    let revealed = null
    if (eliminated !== null) {
      const p = this.player(eliminated)
      p.alive = false
      p.knownEliminated = true
      this.stopPlayer(p)
      // Uma sombra ainda não achada que leva voto deixa a sua marca de achado.
      this.s.findings = this.s.findings.filter((f) => f.victim !== eliminated)
      revealed = this.s.config.revealRole ? p.side : null
    }
    m.outcome = { eliminated, revealed }
    this.notice({ kind: 'voted-out', seat: eliminated, revealed })
    this.toAll({ type: 'meeting-result', eliminated, revealed, tally })
  }

  /** Fecha a reunião: desloca relógios e prazos, todos os vivos no Hall, descanso de susto. */
  private endMeeting(): void {
    const m = this.s.meeting
    if (!m) return
    const shift = this.s.now - m.startedAt
    const { rules } = this.s
    this.s.partyEndsAt += shift
    const bump = (t: number): number => (t > m.startedAt ? t + shift : t)
    for (const p of Object.values(this.s.players)) {
      const c = p.cooldowns
      c.peek = bump(c.peek)
      c.presenceBoard = bump(c.presenceBoard)
      c.secretPassage = bump(c.secretPassage)
      c.prank = {
        blackout: bump(c.prank.blackout),
        doorLock: bump(c.prank.doorLock),
        breakdown: bump(c.prank.breakdown),
      }
      c.scare =
        p.side === 'trickster' ? this.s.now + rules.scare.afterMeetingCooldownMs : bump(c.scare)
      if (p.alive) p.room = this.s.map.startRoom
      // Espera da dica e troca de puzzle também param durante a reunião (spec, seção 5).
      for (const task of p.tasks) {
        const rec = task.puzzle
        if (!rec) continue
        if (rec.swapReadyAt !== null) rec.swapReadyAt = bump(rec.swapReadyAt)
        if (rec.hint && !rec.hint.ready) rec.hint.readyAt = bump(rec.hint.readyAt)
      }
    }
    for (const effect of this.s.effects) {
      if (effect.kind === 'breakdown') effect.deadline += shift
      else effect.expiresAt += shift
    }
    this.s.meeting = null
    this.s.phase = 'playing'
    this.toAll({ type: 'meeting-ended' })
  }

  /** Confere a vitória e encerra a partida, se for o caso. */
  settle(): void {
    const win = checkWin(this.s)
    if (!win) return
    this.s.phase = 'finished'
    this.s.meeting = null
    this.s.result = { ...win, at: this.s.now }
    for (const p of Object.values(this.s.players)) {
      p.movingTo = null
      p.activity = null
      p.peek = null
    }
    this.toAll({ type: 'game-finished', winner: win.winner, reason: win.reason })
  }
}
