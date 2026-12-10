// Visões (spec, seção 4.1). `viewFor` é a ÚNICA porta de saída do estado: a mesa recebe só o
// público; cada assento recebe o público mais a própria sala e os próprios dados.
import type {
  GameEvent,
  PersonInRoom,
  PublicView,
  PuzzleView,
  RepairView,
  SeatView,
  TableView,
  TaskView,
  Viewer,
} from './api.ts'
import { doorNeighbors, isDoorLocked, roomDef, secretPassageFrom, stationDef } from './map.ts'
import { fusesDoneAt, stationKindOf, valvesTiming } from './repair.ts'
import { hasBlackout, occupants, tallyVotes } from './rules.ts'
import type { GameState, Player, RoomId, SeatId, Side } from './types.ts'

function publicView(s: GameState): PublicView {
  const m = s.meeting
  const candidates = s.seatOrder.filter((seat) => !(s.players[seat] as Player).knownEliminated)
  const knownTricksters = s.seatOrder.filter((seat) => {
    const p = s.players[seat] as Player
    return p.knownEliminated && p.side === 'trickster'
  }).length
  let partyRemainingMs = Math.max(0, s.partyEndsAt - s.now)
  if (m) partyRemainingMs = Math.max(0, s.partyEndsAt - m.startedAt)
  if (s.phase === 'finished') partyRemainingMs = 0
  let result: PublicView['result'] = null
  if (s.result) {
    const roles: Record<SeatId, Side> = {}
    for (const seat of s.seatOrder) roles[seat] = (s.players[seat] as Player).side
    result = { ...s.result, roles }
  }
  return {
    now: s.now,
    phase: s.phase,
    partyRemainingMs,
    houseProgress: { ...s.houseProgress },
    alarms: s.effects.map((e) => ({
      prank: e.kind,
      endsAt: e.kind === 'breakdown' ? e.deadline : e.expiresAt,
    })),
    roster: s.seatOrder.map((seat) => {
      const cfg = s.config.seats.find((x) => x.id === seat)
      return {
        seat,
        nickname: cfg?.nickname ?? '',
        badge: cfg?.badge ?? 0,
        status: (s.players[seat] as Player).knownEliminated ? 'eliminated' : 'inGame',
      }
    }),
    tricksterCount: s.tricksterCount,
    tricksterRemaining: s.config.revealRole ? s.tricksterCount - knownTricksters : null,
    notices: s.notices.map((n) => ({ ...n })),
    meeting: m
      ? {
          reason: m.reason,
          caller: m.caller,
          room: m.findingRoom,
          victim: m.findingVictim,
          phase: m.phase,
          phaseEndsAt: m.phaseEndsAt,
          votesCast: Object.keys(m.votes).length,
          voters: candidates.length,
          // Totais só depois da votação; quem votou em quem nunca sai.
          tally: m.outcome ? tallyVotes(m.votes, candidates) : null,
          outcome: m.outcome ? { ...m.outcome } : null,
        }
      : null,
    chat: m
      ? m.chat.map((c) => ({ ...c, ...(c.kind === 'phrase' ? { args: [...c.args] } : {}) }))
      : null,
    result,
  }
}

/** Quem o assento enxerga numa sala: vivos parados; "alguém" para Moradores no Apagão. */
export function visiblePeople(s: GameState, viewer: Player, room: RoomId): PersonInRoom[] {
  const dark = hasBlackout(s) && viewer.side === 'resident'
  return occupants(s, room)
    .filter((p) => p.seat !== viewer.seat)
    .map((p): PersonInRoom => {
      if (dark) return { kind: 'someone' }
      const cfg = s.config.seats.find((x) => x.id === p.seat)
      return {
        kind: 'person',
        seat: p.seat,
        nickname: cfg?.nickname ?? '',
        badge: cfg?.badge ?? 0,
        working: p.activity !== null && p.activity.kind !== 'presenceBoard',
      }
    })
}

function seatView(s: GameState, me: Player): SeatView {
  const pub = publicView(s)
  const moving = me.movingTo !== null
  const room = roomDef(s.map, me.room)
  const trickster = me.side === 'trickster'
  const finding = moving ? undefined : s.findings.find((f) => f.room === me.room)
  const tasks: TaskView[] = me.tasks.map((t) => ({
    station: t.station,
    room: stationDef(s.map, t.station)?.room ?? me.room,
    level: t.level,
    puzzleType: t.puzzleType,
    points: t.done ? t.earned : t.basePoints,
    done: t.done,
    decoy: t.decoy,
  }))
  const puzzle = puzzleView(s, me)
  const counts = {} as Record<RoomId, number>
  if (me.activity?.kind === 'presenceBoard') {
    for (const r of s.map.rooms) counts[r.id] = occupants(s, r.id).length
  }
  const meeting = s.meeting
  return {
    ...pub,
    kind: 'seat',
    me: {
      seat: me.seat,
      side: me.side,
      special: me.special,
      partners: trickster
        ? s.seatOrder.filter(
            (seat) => seat !== me.seat && (s.players[seat] as Player).side === 'trickster',
          )
        : [],
      alive: me.alive,
      room: me.room,
      movingTo: me.movingTo ? { room: me.movingTo.room, arriveAt: me.movingTo.arriveAt } : null,
      activity: me.activity ? { ...me.activity } : null,
      bellUsesLeft: Math.max(0, s.rules.bell.usesPerSeat - me.bellUses),
      muted: me.muted,
      myVote: meeting?.votes[me.seat] ?? null,
    },
    room: {
      id: room.id,
      level: room.level,
      people: moving ? [] : visiblePeople(s, me, me.room),
      doors: doorNeighbors(s.map, me.room).map((to) => ({
        to,
        locked: isDoorLocked(s.effects, me.room, to),
      })),
      secretPassage: trickster ? secretPassageFrom(s.map, me.room) : null,
      stations: room.stations.map((st) => ({
        id: st.id,
        kind: st.kind,
        level: room.level,
        points: s.rules.points[room.level],
        puzzleType: s.stationPuzzleType[st.id] ?? null,
      })),
      finding: finding ? { victim: finding.victim } : null,
    },
    tasks,
    cooldowns: {
      scare: trickster ? me.cooldowns.scare : null,
      peek: me.special === 'watcher' ? me.cooldowns.peek : null,
      presenceBoard: me.cooldowns.presenceBoard,
      secretPassage: trickster ? me.cooldowns.secretPassage : null,
      prank: trickster ? { ...me.cooldowns.prank } : null,
    },
    presenceBoard:
      me.activity?.kind === 'presenceBoard' ? { until: me.activity.until, counts } : null,
    repair: repairView(s, me),
    puzzle,
    peek: me.peek
      ? { room: me.peek.room, until: me.peek.until, people: visiblePeople(s, me, me.peek.room) }
      : null,
  }
}

/** O conserto que a pessoa segura: a tela mostra o tempo que falta ou "esperando a outra". */
function repairView(s: GameState, me: Player): RepairView | null {
  const act = me.activity
  if (act?.kind !== 'repair') return null
  const station = act.station
  if (stationKindOf(s, station) === 'fuses') {
    return { station, waiting: false, startedAt: act.since, doneAt: fusesDoneAt(s, me, act.since) }
  }
  const effect = s.effects.find((e) => e.kind === 'breakdown')
  const valves = effect?.kind === 'breakdown' ? valvesTiming(s, effect) : null
  return valves
    ? { station, waiting: false, startedAt: valves.since, doneAt: valves.at }
    : { station, waiting: true }
}

/**
 * O puzzle aberto, só para quem joga: parte pública, estado guardado e a dica quando chega.
 * Nunca a instância inteira (o segredo do Cofre e das Palavras fica no servidor).
 */
function puzzleView(s: GameState, me: Player): PuzzleView | null {
  const act = me.activity
  if (act?.kind !== 'puzzle') return null
  const task = me.tasks.find((t) => t.station === act.station && !t.decoy)
  const rec = task?.puzzle
  if (!task || !rec) return null
  const hint = rec.hint
  const pausedUntil = rec.swapReadyAt ?? (hint && !hint.ready ? hint.readyAt : null)
  return {
    station: task.station,
    type: task.puzzleType,
    level: task.level,
    kind: rec.kind,
    generation: rec.generation,
    view: rec.swapReadyAt === null ? rec.view : null,
    state: rec.state,
    pausedUntil,
    hintsUsed: task.hintsUsed,
    nextHintFree: task.hintsUsed < s.rules.hints.freeCount,
    hint: hint
      ? {
          kind: hint.kind,
          data: hint.ready ? hint.data : null,
          ready: hint.ready,
          readyAt: hint.readyAt,
        }
      : null,
    mistakes: rec.mistakes,
  }
}

/** Visão de um assento ou da mesa. Nunca traz semente, segredo nem dado privado de outros. */
export function viewFor(state: GameState, viewer: 'table'): TableView
export function viewFor(state: GameState, viewer: SeatId): SeatView
export function viewFor(state: GameState, viewer: Viewer): SeatView | TableView
export function viewFor(state: GameState, viewer: Viewer): SeatView | TableView {
  if (viewer === 'table') return { ...publicView(state), kind: 'table' }
  const me = state.players[viewer]
  if (!me) throw new Error('Assento desconhecido.')
  return seatView(state, me)
}

/** Eventos que um destinatário pode receber (mesma regra de visibilidade das visões). */
export function eventsFor(events: readonly GameEvent[], viewer: Viewer): GameEvent[] {
  return events.filter((e) =>
    e.to.kind === 'all' ? true : viewer !== 'table' && e.to.seats.includes(viewer),
  )
}
