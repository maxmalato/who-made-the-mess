// `transition`: aplica a ação de um assento (spec, seção 5). Pura: nunca muta a entrada.
// Antes da ação, aplica os prazos vencidos até `ctx.now` (prazo antes de ação no mesmo ms).
import { runDue } from './advance.ts'
import type { Action, Ctx, RejectReason, Result } from './api.ts'
import { chooseHintKind, sanitizeTelemetry } from './hints.ts'
import {
  door,
  hasDoor,
  isDoorLocked,
  roomDef,
  sameDoor,
  secretPassageFrom,
  stationDef,
} from './map.ts'
import { Draft } from './ops.ts'
import type { PuzzleEngine } from './puzzle.ts'
import { deriveSeed } from './rng.ts'
import { canScare, hasBreakdown, pointsFor } from './rules.ts'
import type {
  GameState,
  Player,
  PuzzleRecord,
  RoomId,
  SeatId,
  StationDef,
  StationKind,
  Task,
} from './types.ts'
import { cloneState } from './util.ts'

const ROOM_IDS: readonly RoomId[] = [
  'attic',
  'library',
  'guestRoom',
  'kitchen',
  'hall',
  'diningRoom',
  'basement',
  'conservatory',
  'garage',
]

/** Falha de validação: interrompe a ação com um motivo (nunca com dado privado). */
class Reject {
  readonly reason: RejectReason
  constructor(reason: RejectReason) {
    this.reason = reason
  }
}

function need(condition: unknown, reason: RejectReason): asserts condition {
  if (!condition) throw new Reject(reason)
}

/** Caracteres de controle e de direção de texto são removidos do chat. */
// eslint-disable-next-line no-control-regex -- remover caracteres de controle é o objetivo
const UNSAFE_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g

export function sanitizeChatText(text: string): string {
  return text.replace(UNSAFE_CHARS, ' ').replace(/\s+/g, ' ').trim()
}

export function transition(state: GameState, seat: SeatId, action: Action, ctx: Ctx): Result {
  if (ctx.now < state.now) return { ok: false, reason: 'clock-backwards' }
  if (!state.players[seat]) return { ok: false, reason: 'unknown-seat' }
  const d = new Draft(cloneState(state))
  runDue(d, ctx.now)
  try {
    need(d.s.phase !== 'finished', 'game-finished')
    apply(d, d.player(seat), action, ctx)
  } catch (error) {
    if (error instanceof Reject) return { ok: false, reason: error.reason }
    throw error
  }
  d.settle()
  return { ok: true, state: d.s, events: d.events }
}

function apply(d: Draft, me: Player, action: Action, ctx: Ctx): void {
  switch (action.type) {
    case 'chat':
    case 'quick-phrase':
    case 'vote':
    case 'mute':
      return applyMeetingAction(d, me, action)
    default:
      need(d.s.phase === 'playing', 'wrong-phase')
      return applyPlayAction(d, me, action, ctx)
  }
}

/** Estação da sala atual da pessoa, do tipo pedido. */
function stationHere(d: Draft, me: Player, id: string, kinds: StationKind[]): StationDef {
  const station = stationDef(d.s.map, id)
  need(station && station.room === me.room && kinds.includes(station.kind), 'station-not-here')
  return station
}

function notMoving(me: Player): void {
  need(me.movingTo === null, 'already-moving')
}

function notFrozen(me: Player): void {
  need(me.activity?.kind !== 'presenceBoard', 'busy')
}

/** Larga o que estava fazendo (puzzle fica guardado; conserto e fachada param). */
function dropActivity(d: Draft, me: Player): void {
  me.activity = null
  for (const effect of d.s.effects) {
    if (effect.kind === 'breakdown') {
      effect.held = Object.fromEntries(
        Object.entries(effect.held).filter(([, hold]) => hold.seat !== me.seat),
      )
    }
  }
}

function applyPlayAction(d: Draft, me: Player, action: Action, ctx: Ctx): void {
  const s = d.s
  const now = s.now
  switch (action.type) {
    case 'move': {
      notMoving(me)
      notFrozen(me)
      need(ROOM_IDS.includes(action.to) && hasDoor(s.map, me.room, action.to), 'no-door')
      need(!isDoorLocked(s.effects, me.room, action.to), 'door-locked')
      startWalk(d, me, action.to, s.rules.walkMs, false)
      return
    }
    case 'secret-passage': {
      need(me.alive, 'not-alive')
      need(me.side === 'trickster', 'not-trickster')
      notMoving(me)
      notFrozen(me)
      need(secretPassageFrom(s.map, me.room) === action.to, 'no-door')
      need(now >= me.cooldowns.secretPassage, 'cooldown')
      if (me.special !== 'sneaky') {
        me.cooldowns.secretPassage = now + s.rules.pranks.secretPassage.cooldownMs
      }
      startWalk(d, me, action.to, s.rules.secretPassageMs, true)
      return
    }
    case 'open-station': {
      need(me.side === 'resident', 'not-resident')
      notMoving(me)
      notFrozen(me)
      stationHere(d, me, action.station, ['puzzle'])
      const task = me.tasks.find((t) => t.station === action.station && !t.decoy)
      need(task, 'no-task-here')
      need(!task.done, 'task-done')
      dropActivity(d, me)
      task.puzzle ??= newPuzzle(s, ctx, me, task, 0)
      me.activity = { kind: 'puzzle', station: action.station }
      return
    }
    case 'leave-station': {
      need(me.activity?.kind === 'puzzle', 'not-at-station')
      const station = me.activity.station
      const task = me.tasks.find((t) => t.station === station && !t.decoy)
      const rec = task?.puzzle
      // Guarda o progresso de um puzzle jogado no cliente (estado inválido é ignorado).
      if (task && rec && rec.kind === 'client-verifiable' && action.state !== undefined) {
        if (!isPaused(rec)) {
          const parsed = engineOf(ctx, task).parseState(rec.inst, action.state)
          if (parsed !== null) rec.state = parsed
        }
      }
      me.activity = null
      return
    }
    case 'puzzle-submit': {
      const { task, rec, engine } = openPuzzle(ctx, me, action.station)
      need(rec.kind === 'client-verifiable', 'puzzle-invalid')
      need(engine.verify(rec.inst, action.finalState), 'puzzle-invalid')
      completeTask(d, me, task)
      return
    }
    case 'puzzle-move': {
      const { task, rec, engine } = openPuzzle(ctx, me, action.station)
      need(rec.kind === 'server-secret', 'puzzle-invalid')
      const next = engine.move(rec.inst, rec.state, action.move)
      need(next !== null, 'puzzle-invalid')
      rec.mistakes = engine.isMistake(rec.inst, rec.state, action.move) ? rec.mistakes + 1 : 0
      rec.state = next
      if (engine.isSolved(rec.inst, next)) completeTask(d, me, task)
      return
    }
    case 'ask-hint': {
      const { task, rec, engine } = openPuzzle(ctx, me, action.station, true)
      need(rec.hint === null || rec.hint.ready, 'hint-pending')
      if (rec.kind === 'client-verifiable' && action.state !== undefined) {
        const parsed = engine.parseState(rec.inst, action.state)
        if (parsed !== null) rec.state = parsed
      }
      const telemetry = sanitizeTelemetry(action.telemetry)
      // Nos puzzles com segredo, os erros são os contados aqui (o servidor sabe).
      if (rec.kind === 'server-secret') telemetry.mistakes = rec.mistakes
      const kind = chooseHintKind(telemetry, engine.progress(rec.inst, rec.state), s.rules)
      const { hint, state } = engine.hint(rec.inst, rec.state, kind)
      task.hintsUsed += 1
      const free = task.hintsUsed <= s.rules.hints.freeCount
      rec.hint = {
        kind,
        data: hint.data,
        readyAt: free ? now : now + s.rules.hints.waitMs,
        ready: free,
        nextState: state,
      }
      if (free) {
        rec.state = state
        d.toSeats([me.seat], { type: 'hint-ready', station: task.station })
      }
      return
    }
    case 'swap-puzzle': {
      const { task, rec } = openPuzzle(ctx, me, action.station)
      const next = newPuzzle(s, ctx, me, task, rec.generation + 1)
      next.swapReadyAt = now + s.rules.swapPuzzleWaitMs
      task.puzzle = next
      // Regras, 6.3: as dicas usadas voltam a zero.
      task.hintsUsed = 0
      return
    }
    case 'fake-task': {
      need(me.side === 'trickster', 'not-trickster')
      notMoving(me)
      notFrozen(me)
      stationHere(d, me, action.station, ['puzzle'])
      const task = me.tasks.find((t) => t.station === action.station && t.decoy)
      need(task, 'no-task-here')
      dropActivity(d, me)
      me.activity = { kind: 'decoy', station: action.station, until: now + s.rules.tasks.decoyMs }
      return
    }
    case 'scare': {
      need(me.alive, 'not-alive')
      need(me.side === 'trickster', 'not-trickster')
      need(now >= s.protectedUntil, 'protected-start')
      need(now >= me.cooldowns.scare, 'cooldown')
      need(canScare(s, me.seat, action.target), 'not-in-same-room')
      const victim = d.player(action.target)
      const room = me.room
      // Testemunhas: quem está na sala no instante do susto (inclusive a vítima).
      d.toRoom(room, [me.seat], me.seat, (who) => ({
        type: 'scare-witnessed',
        actor: who,
        victim: victim.seat,
        room,
      }))
      d.toSeats([me.seat], { type: 'scare-witnessed', actor: me.seat, victim: victim.seat, room })
      victim.alive = false
      d.stopPlayer(victim)
      s.findings.push({ room, victim: victim.seat })
      dropActivity(d, me)
      me.cooldowns.scare = now + s.rules.scare.cooldownMs
      return
    }
    case 'prank': {
      need(me.alive, 'not-alive')
      need(me.side === 'trickster', 'not-trickster')
      const prank = action.prank
      need(now >= me.cooldowns.prank[prank], 'cooldown')
      need(!s.effects.some((e) => e.kind === prank), 'prank-active')
      const cfg = s.rules.pranks
      if (prank === 'blackout') {
        s.effects.push({ kind: 'blackout', expiresAt: now + cfg.blackout.durationMs })
        me.cooldowns.prank.blackout = now + cfg.blackout.cooldownMs
      } else if (prank === 'doorLock') {
        const target = action.door
        need(
          target && s.map.doors.some((x) => sameDoor(x, door(target[0], target[1]))),
          'invalid-target',
        )
        s.effects.push({
          kind: 'doorLock',
          door: door(target[0], target[1]),
          expiresAt: now + cfg.doorLock.durationMs,
        })
        me.cooldowns.prank.doorLock = now + cfg.doorLock.cooldownMs
      } else {
        need(now >= s.protectedUntil, 'protected-start')
        need(s.breakdownsUsed < cfg.breakdown.maxPerMatch, 'prank-limit')
        need(s.partyEndsAt - now > cfg.breakdown.blockedLastMs, 'prank-blocked')
        s.effects.push({ kind: 'breakdown', deadline: now + cfg.breakdown.deadlineMs, held: {} })
        s.breakdownsUsed++
        me.cooldowns.prank.breakdown = now + cfg.breakdown.cooldownMs
      }
      d.notice({ kind: 'prank-started', prank })
      d.toAll({ type: 'prank-started', prank })
      return
    }
    case 'repair': {
      need(me.alive, 'not-alive')
      notMoving(me)
      const station = stationHere(d, me, action.station, ['fuses', 'valve'])
      if (!action.hold) {
        need(me.activity?.kind === 'repair' && me.activity.station === station.id, 'not-at-station')
        dropActivity(d, me)
        return
      }
      notFrozen(me)
      const effect = s.effects.find(
        (e) => e.kind === (station.kind === 'fuses' ? 'blackout' : 'breakdown'),
      )
      need(effect, 'no-effect')
      dropActivity(d, me)
      if (effect.kind === 'breakdown') {
        need(effect.held[station.id] === undefined, 'busy')
        effect.held[station.id] = { seat: me.seat, since: now }
      }
      me.activity = { kind: 'repair', station: station.id, since: now }
      return
    }
    case 'use-presence-board': {
      need(me.alive, 'not-alive')
      notMoving(me)
      need(
        roomDef(s.map, me.room).stations.some((st) => st.kind === 'presenceBoard'),
        'station-not-here',
      )
      need(now >= me.cooldowns.presenceBoard, 'cooldown')
      dropActivity(d, me)
      me.activity = { kind: 'presenceBoard', until: now + s.rules.presenceBoard.viewMs }
      me.cooldowns.presenceBoard = now + s.rules.presenceBoard.cooldownMs
      return
    }
    case 'use-ability': {
      need(me.alive, 'not-alive')
      need(me.special === 'watcher', 'not-special')
      need(ROOM_IDS.includes(action.room), 'invalid-target')
      need(now >= me.cooldowns.peek, 'cooldown')
      me.peek = { room: action.room, until: now + s.rules.abilities.peek.viewMs }
      me.cooldowns.peek = now + s.rules.abilities.peek.cooldownMs
      return
    }
    case 'ring-bell': {
      need(me.alive, 'not-alive')
      notMoving(me)
      need(
        roomDef(s.map, me.room).stations.some((st) => st.kind === 'bell'),
        'station-not-here',
      )
      need(now >= s.protectedUntil, 'protected-start')
      need(me.bellUses < s.rules.bell.usesPerSeat, 'bell-used')
      need(!hasBreakdown(s), 'bell-disabled')
      me.bellUses++
      d.startMeeting(me.seat, 'bell', null, null)
      return
    }
    case 'report-finding': {
      need(me.alive, 'not-alive')
      notMoving(me)
      const finding = s.findings.find((f) => f.victim === action.victim && f.room === me.room)
      need(finding, 'no-finding')
      d.startMeeting(me.seat, 'finding', finding.victim, finding.room)
      return
    }
    default:
      throw new Reject('wrong-phase')
  }
}

function startWalk(d: Draft, me: Player, to: RoomId, ms: number, viaPassage: boolean): void {
  const from = me.room
  dropActivity(d, me)
  me.movingTo = { room: to, arriveAt: d.s.now + ms, viaPassage }
  // Quem está na sala vê a pessoa sair. Sombras ninguém vê.
  if (me.alive) {
    d.toRoom(from, [me.seat], me.seat, (who) => ({
      type: 'person-left',
      seat: who,
      room: from,
      viaPassage,
    }))
  }
}

function applyMeetingAction(d: Draft, me: Player, action: Action): void {
  const s = d.s
  const m = s.meeting
  if (action.type === 'mute') {
    need(me.seat === s.config.hostSeat, 'not-host')
    need(s.players[action.seat] && action.seat !== me.seat, 'invalid-target')
    d.player(action.seat).muted = true
    return
  }
  need(s.phase === 'meeting' && m, 'wrong-phase')
  need(me.alive, 'not-alive')
  if (action.type === 'vote') {
    need(m.phase === 'vote', 'wrong-phase')
    need(m.votes[me.seat] === undefined, 'already-voted')
    const target = action.target
    need(target === 'skip' || d.publicCandidates().includes(target), 'invalid-target')
    // Ninguém vota em si mesmo (decidido em 10/12/2026).
    need(target !== me.seat, 'invalid-target')
    m.votes[me.seat] = target
    const votesCast = Object.keys(m.votes).length
    const voters = d.publicCandidates().length
    d.toAll({ type: 'vote-cast', votesCast, voters })
    // Encerra cedo só quando todos que aparecem "na partida" votaram. Uma sombra ainda não
    // achada não vota, então com ela na partida a votação vai até o fim do prazo: encerrar
    // com "7 de 8" revelaria que alguém já foi eliminado.
    if (s.rules.meeting.endVoteWhenAllVoted && votesCast >= voters) d.advanceMeeting()
    return
  }
  need(m.phase === 'chat', 'wrong-phase')
  need(s.config.chatMode !== 'off', 'chat-off')
  need(!me.muted, 'muted')
  need(
    me.lastChatAt === null || s.now - me.lastChatAt >= s.rules.chat.minIntervalMs,
    'rate-limited',
  )
  if (action.type === 'chat') {
    need(s.config.chatMode === 'free', 'phrases-only')
    const text = sanitizeChatText(action.text)
    need(text.length > 0 && [...text].length <= s.rules.chat.maxLength, 'text-invalid')
    m.chat.push({ id: m.nextChatId++, from: me.seat, at: s.now, kind: 'text', text })
  } else if (action.type === 'quick-phrase') {
    const def = s.rules.chat.phrases.find((p) => p.id === action.phraseId)
    need(def && def.args.length === action.args.length, 'phrase-invalid')
    def.args.forEach((kind, i) => {
      const arg = action.args[i] as string
      need(
        kind === 'room' ? ROOM_IDS.includes(arg as RoomId) : s.seatOrder.includes(arg),
        'phrase-invalid',
      )
    })
    m.chat.push({
      id: m.nextChatId++,
      from: me.seat,
      at: s.now,
      kind: 'phrase',
      phraseId: def.id,
      args: [...action.args],
    })
  } else {
    throw new Reject('wrong-phase')
  }
  me.lastChatAt = s.now
  d.toAll({
    type: 'chat-message',
    message: m.chat[m.chat.length - 1] as NonNullable<(typeof m.chat)[number]>,
  })
}

// ---------- Puzzles (regras, seção 6) ----------

function engineOf(ctx: Ctx, task: Task): PuzzleEngine {
  return ctx.puzzles[task.puzzleType]
}

/** Puzzle parado: troca em andamento ou dica esperando. */
function isPaused(rec: PuzzleRecord): boolean {
  return rec.swapReadyAt !== null || (rec.hint !== null && !rec.hint.ready)
}

/** Nova instância. A semente vem de (partida, estação, assento, troca): regras, 6.2. */
function newPuzzle(
  s: GameState,
  ctx: Ctx,
  me: Player,
  task: Task,
  generation: number,
): PuzzleRecord {
  const engine = engineOf(ctx, task)
  const stationIndex = s.map.rooms
    .flatMap((r) => r.stations)
    .findIndex((st) => st.id === task.station)
  const seed = deriveSeed(s.seed, stationIndex, s.seatOrder.indexOf(me.seat), generation)
  const inst = engine.generate(task.level, seed, s.rules.puzzleParams[task.puzzleType][task.level])
  return {
    generation,
    kind: engine.kind,
    inst,
    view: engine.publicView(inst),
    state: engine.initial(inst),
    mistakes: 0,
    hint: null,
    swapReadyAt: null,
  }
}

/** O puzzle que a pessoa está jogando nesta estação. `whilePaused` libera o pedido de ajuda. */
function openPuzzle(
  ctx: Ctx,
  me: Player,
  station: string,
  whileHintPending = false,
): { task: Task; rec: PuzzleRecord; engine: PuzzleEngine } {
  need(me.activity?.kind === 'puzzle' && me.activity.station === station, 'not-at-station')
  const task = me.tasks.find((t) => t.station === station && !t.decoy)
  need(task && !task.done, 'task-done')
  const rec = task.puzzle
  need(rec, 'not-at-station')
  need(rec.swapReadyAt === null, 'puzzle-paused')
  if (!whileHintPending) need(rec.hint === null || rec.hint.ready, 'puzzle-paused')
  return { task, rec, engine: engineOf(ctx, task) }
}

function completeTask(d: Draft, me: Player, task: Task): void {
  const s = d.s
  task.done = true
  task.earned = pointsFor(task, s.rules)
  // A instância (com segredo) não precisa mais ficar guardada.
  task.puzzle = null
  s.houseProgress.earned += task.earned
  me.activity = null
  d.toSeats([me.seat], { type: 'task-done', station: task.station, points: task.earned })
  d.toAll({
    type: 'house-progress',
    earned: s.houseProgress.earned,
    total: s.houseProgress.total,
  })
}
