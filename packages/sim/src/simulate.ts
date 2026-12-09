// Simulação em lote de partidas só com bots (roadmap, Etapa 4; regras, seção 13).
// Mede ritmo e equilíbrio MECÂNICO, não a graça social: os bots só usam frases prontas.
// Tudo é determinístico: mesma semente, mesma partida (relógio falso, PRNG com semente).
// O simulador lê o estado inteiro só para MEDIR; os bots decidem só com o próprio `SeatView`.
import {
  DEFAULT_SKILL,
  EMPTY_MEMORY,
  botMove,
  type BotMemory,
  type BotSkill,
} from '@who-made-the-mess/bots'
import {
  advance,
  newGame,
  nextDeadline,
  nextUint32,
  seedRng,
  transition,
  viewFor,
  type ChatMode,
  type GameData,
  type GameState,
  type Level,
  type PrankType,
  type PuzzleRegistry,
  type RngState,
  type SeatId,
  type Side,
  type WinReason,
} from '@who-made-the-mess/engine'

export interface SimConfig {
  data: GameData
  puzzles: PuzzleRegistry
  players: number
  seed: number
  skill?: BotSkill
  /** Intervalo médio entre decisões de um bot (tempo de jogo). */
  thinkMs?: number
  partyMs?: number
  specialsOn?: boolean
  revealRole?: boolean
  /** Frases prontas (padrão) deixam os bots contarem o que viram; `off` = bots calados. */
  chatMode?: ChatMode
  /** Chamado depois de cada passo (só para depurar e testar; não muda a partida). */
  onStep?: (state: GameState) => void
}

/** Fases da festa, para contar encontros a sós (terços do relógio da festa). */
export const PHASES = ['early', 'mid', 'late'] as const
export type PartyPhase = (typeof PHASES)[number]

export interface GameMetrics {
  players: number
  seed: number
  winner: Side
  reason: WinReason
  /** Tempo de partida, do início ao fim (inclui reuniões). */
  durationMs: number
  meetings: { bell: number; finding: number }
  pranks: Record<PrankType, number>
  scares: number
  /** Sustos cuja sombra ninguém achou até o fim. */
  scaresUnfound: number
  /** Votações: quem saiu (Traquinas, Morador ou ninguém). */
  votedOut: { trickster: number; resident: number; nobody: number }
  /** Novos encontros a sós (1 Traquinas vivo e 1 Morador vivo numa sala) por fase da festa. */
  aloneEncounters: Record<PartyPhase, number>
  /** Tempo entre abrir uma tarefa pela primeira vez e concluí-la, por nível (ms). */
  taskMs: Record<Level, number[]>
  /** Fração da casa feita no fim. */
  houseFraction: number
  /** Pontos feitos por sombras (Moradores já eliminados) e total da casa. */
  shadePoints: number
  totalPoints: number
  /** Ações aceitas (cada uma é uma mensagem enviada por um celular; medição da Etapa 6). */
  actions: number
}

const LEVEL_OF = (s: GameState, station: string): Level | undefined =>
  s.map.rooms.find((r) => r.stations.some((st) => st.id === station))?.level

/** Roda uma partida inteira só com bots e devolve as medidas. */
export function simulateGame(cfg: SimConfig): GameMetrics {
  const { data, puzzles, players, seed } = cfg
  const skill = cfg.skill ?? DEFAULT_SKILL
  const thinkMs = cfg.thinkMs ?? 1000
  const seats = Array.from({ length: players }, (_, i) => ({
    id: `s${i + 1}`,
    kind: 'bot' as const,
    nickname: `Bot ${i + 1}`,
    badge: i,
  }))
  let state = newGame(
    {
      seats,
      hostSeat: 's1',
      partyMs: cfg.partyMs ?? data.rules.partyDurationsMs.default,
      revealRole: cfg.revealRole ?? true,
      chatMode: cfg.chatMode ?? 'phrasesOnly',
      specialsOn: cfg.specialsOn ?? false,
    },
    data,
    seed,
    0,
  ).state
  const partyMs = state.partyEndsAt
  let rng: RngState = seedRng((seed ^ 0x9e3779b9) >>> 0)
  const roll = (): number => {
    const [v, next] = nextUint32(rng)
    rng = next
    return v / 2 ** 32
  }
  const jitter = (): number => Math.round(thinkMs * (0.5 + roll()))
  const bots = new Map<SeatId, { memory: BotMemory; nextAt: number }>()
  for (const s of seats) bots.set(s.id, { memory: EMPTY_MEMORY, nextAt: jitter() })

  const m: GameMetrics = {
    players,
    seed,
    winner: 'trickster',
    reason: 'clock',
    durationMs: 0,
    meetings: { bell: 0, finding: 0 },
    pranks: { blackout: 0, doorLock: 0, breakdown: 0 },
    scares: 0,
    scaresUnfound: 0,
    votedOut: { trickster: 0, resident: 0, nobody: 0 },
    aloneEncounters: { early: 0, mid: 0, late: 0 },
    taskMs: { easy: [], medium: [], hard: [] },
    houseFraction: 0,
    shadePoints: 0,
    totalPoints: state.houseProgress.total,
    actions: 0,
  }
  const firstOpen = new Map<string, number>()
  let alonePairs = new Set<string>()
  let meetingSeen = false
  const ctx = (now: number) => ({ now, puzzles })

  const observe = (before: GameState, after: GameState): void => {
    cfg.onStep?.(after)
    // Reuniões, travessuras, sustos e votações a partir das diferenças de estado.
    if (after.meeting && !meetingSeen) {
      m.meetings[after.meeting.reason]++
      meetingSeen = true
    }
    if (!after.meeting && meetingSeen) meetingSeen = false
    if (before.meeting?.outcome === null && after.meeting?.outcome) {
      const out = after.meeting.outcome.eliminated
      if (out === null) m.votedOut.nobody++
      else m.votedOut[after.players[out]?.side ?? 'resident']++
    }
    for (const e of after.effects) {
      if (!before.effects.some((b) => b.kind === e.kind)) m.pranks[e.kind]++
    }
    m.scares +=
      after.findings.length > before.findings.length
        ? after.findings.length - before.findings.length
        : 0
    for (const seat of after.seatOrder) {
      const p = after.players[seat]
      if (!p) continue
      if (p.activity?.kind === 'puzzle') {
        const key = `${seat}|${p.activity.station}`
        if (!firstOpen.has(key)) firstOpen.set(key, after.now)
      }
      const old = before.players[seat]
      for (const t of p.tasks) {
        if (!t.done || t.decoy) continue
        if (old?.tasks.find((o) => o.station === t.station)?.done) continue
        if (!p.alive) m.shadePoints += t.earned
        const start = firstOpen.get(`${seat}|${t.station}`)
        const level = LEVEL_OF(after, t.station)
        if (start !== undefined && level) m.taskMs[level].push(after.now - start)
      }
    }
    // Encontros a sós: pares (Traquinas, Morador) vivos, parados e sozinhos numa sala.
    if (after.phase === 'playing') {
      const now = new Set<string>()
      const byRoom = new Map<string, SeatId[]>()
      for (const seat of after.seatOrder) {
        const p = after.players[seat]
        if (!p || !p.alive || p.movingTo) continue
        byRoom.set(p.room, [...(byRoom.get(p.room) ?? []), seat])
      }
      for (const group of byRoom.values()) {
        if (group.length !== 2) continue
        const [a, b] = group as [SeatId, SeatId]
        const sa = after.players[a]?.side
        const sb = after.players[b]?.side
        if (sa !== sb) now.add(sa === 'trickster' ? `${a}|${b}` : `${b}|${a}`)
      }
      const elapsed = after.now - (after.partyEndsAt - partyMs)
      const phase = PHASES[Math.min(2, Math.floor((elapsed / partyMs) * 3))] as PartyPhase
      for (const k of now) if (!alonePairs.has(k)) m.aloneEncounters[phase]++
      alonePairs = now
    }
  }

  const LIMIT = partyMs * 4
  while (state.phase !== 'finished') {
    const deadline = nextDeadline(state) ?? Number.POSITIVE_INFINITY
    let t = deadline
    for (const b of bots.values()) t = Math.min(t, b.nextAt)
    if (!Number.isFinite(t) || t > LIMIT) break
    t = Math.max(t, state.now)
    // Só aplica prazos quando há algum vencido (copiar o estado a cada passo custa caro).
    if (deadline <= t) {
      const due = advance(state, t)
      observe(state, due.state)
      state = due.state
    }
    for (const [seat, slot] of bots) {
      if (slot.nextAt > t || state.phase === 'finished') continue
      const out = botMove({
        view: viewFor(state, seat),
        map: data.map,
        skill,
        memory: slot.memory,
        now: t,
        rolls: [roll(), roll(), roll()],
      })
      slot.memory = out.memory
      slot.nextAt = t + jitter()
      if (!out.action) continue
      const r = transition(state, seat, out.action, ctx(t))
      if (r.ok) {
        m.actions++
        observe(state, r.state)
        state = r.state
      }
    }
  }
  if (!state.result) throw new Error(`Partida sem fim (semente ${seed}).`)
  m.winner = state.result.winner
  m.reason = state.result.reason
  m.durationMs = state.result.at
  m.houseFraction = state.houseProgress.earned / state.houseProgress.total
  m.scaresUnfound = Object.values(state.players).filter(
    (p) => !p.alive && !p.knownEliminated,
  ).length
  return m
}
