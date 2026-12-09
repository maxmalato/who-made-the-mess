// Resumo de um lote de partidas, conferência das metas (regras, seção 13) e tabela em Markdown.
import type { Level, PrankType, WinReason } from '@who-made-the-mess/engine'
import { PHASES, type GameMetrics, type PartyPhase } from './simulate.ts'

/** Metas (vêm de `packages/content/src/data/sim-targets.json`). */
export interface Targets {
  residentWinRate: Record<string, readonly [number, number]>
  medianDurationMs: readonly [number, number]
  minMeetingRate: number
  minPrankUseRate: number
}

const LEVELS: readonly Level[] = ['easy', 'medium', 'hard']
const PRANKS: readonly PrankType[] = ['blackout', 'doorLock', 'breakdown']
const REASONS: readonly WinReason[] = ['tasks', 'allTricksters', 'parity', 'breakdown', 'clock']

export interface Summary {
  players: number
  games: number
  residentWinRate: number
  /** Fração das partidas por motivo do fim. */
  byReason: Record<WinReason, number>
  durationMs: { p10: number; median: number; p90: number }
  /** Reuniões por partida (média) e fração de partidas com pelo menos uma. */
  meetings: { perGame: number; bell: number; finding: number; rate: number }
  /** Travessuras por partida (média) e fração de partidas em que cada uma foi usada. */
  pranks: Record<PrankType, { perGame: number; rate: number }>
  scaresPerGame: number
  unfoundPerGame: number
  votedOut: { trickster: number; resident: number; nobody: number }
  aloneEncounters: Record<PartyPhase, number>
  /** Mediana do tempo entre abrir uma tarefa e concluí-la, por nível (ms). */
  taskMedianMs: Record<Level, number>
  /** Fração média da casa feita no fim e fração dos pontos feitos por sombras. */
  houseFraction: number
  shadeShare: number
}

function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] as number
}

const mean = (xs: readonly GameMetrics[], f: (m: GameMetrics) => number): number =>
  xs.length === 0 ? 0 : xs.reduce((sum, m) => sum + f(m), 0) / xs.length

export function summarize(players: number, games: readonly GameMetrics[]): Summary {
  const n = games.length
  const durations = games.map((g) => g.durationMs).sort((a, b) => a - b)
  const byReason = Object.fromEntries(
    REASONS.map((r) => [r, games.filter((g) => g.reason === r).length / Math.max(1, n)]),
  ) as Record<WinReason, number>
  const pranks = Object.fromEntries(
    PRANKS.map((p) => [
      p,
      {
        perGame: mean(games, (g) => g.pranks[p]),
        rate: games.filter((g) => g.pranks[p] > 0).length / Math.max(1, n),
      },
    ]),
  ) as Summary['pranks']
  const taskMedianMs = Object.fromEntries(
    LEVELS.map((l) => [
      l,
      quantile(
        games.flatMap((g) => g.taskMs[l]).sort((a, b) => a - b),
        0.5,
      ),
    ]),
  ) as Record<Level, number>
  const shade = games.reduce((s, g) => s + g.shadePoints, 0)
  const total = games.reduce((s, g) => s + g.totalPoints, 0)
  return {
    players,
    games: n,
    residentWinRate: games.filter((g) => g.winner === 'resident').length / Math.max(1, n),
    byReason,
    durationMs: {
      p10: quantile(durations, 0.1),
      median: quantile(durations, 0.5),
      p90: quantile(durations, 0.9),
    },
    meetings: {
      perGame: mean(games, (g) => g.meetings.bell + g.meetings.finding),
      bell: mean(games, (g) => g.meetings.bell),
      finding: mean(games, (g) => g.meetings.finding),
      rate: games.filter((g) => g.meetings.bell + g.meetings.finding > 0).length / Math.max(1, n),
    },
    pranks,
    scaresPerGame: mean(games, (g) => g.scares),
    unfoundPerGame: mean(games, (g) => g.scaresUnfound),
    votedOut: {
      trickster: mean(games, (g) => g.votedOut.trickster),
      resident: mean(games, (g) => g.votedOut.resident),
      nobody: mean(games, (g) => g.votedOut.nobody),
    },
    aloneEncounters: Object.fromEntries(
      PHASES.map((ph) => [ph, mean(games, (g) => g.aloneEncounters[ph])]),
    ) as Record<PartyPhase, number>,
    taskMedianMs,
    houseFraction: mean(games, (g) => g.houseFraction),
    shadeShare: total === 0 ? 0 : shade / total,
  }
}

export interface Check {
  players: number
  name: string
  value: number
  min: number
  max: number
  ok: boolean
}

/**
 * Confere as metas. `margin` alarga o intervalo da taxa de vitória pelo erro da amostra
 * (2 desvios-padrão): a checagem reduzida da CI usa poucas partidas.
 */
export function checkTargets(
  summaries: readonly Summary[],
  targets: Targets,
  margin = false,
): Check[] {
  const out: Check[] = []
  const add = (players: number, name: string, value: number, min: number, max: number) =>
    out.push({ players, name, value, min, max, ok: value >= min && value <= max })
  for (const s of summaries) {
    const win = targets.residentWinRate[String(s.players)]
    if (win) {
      const p = s.residentWinRate
      const err = margin ? 2 * Math.sqrt(Math.max(p * (1 - p), 0.01) / Math.max(1, s.games)) : 0
      add(s.players, 'residentWinRate', p, win[0] - err, win[1] + err)
    }
    const [dMin, dMax] = targets.medianDurationMs
    add(s.players, 'medianDurationMs', s.durationMs.median, dMin, dMax)
    add(s.players, 'meetingRate', s.meetings.rate, targets.minMeetingRate, 1)
    for (const p of PRANKS)
      add(s.players, `prankUseRate.${p}`, s.pranks[p].rate, targets.minPrankUseRate, 1)
  }
  return out
}

const pct = (x: number): string => `${Math.round(x * 100)}%`
const min = (ms: number): string => (ms / 60_000).toFixed(1)
const sec = (ms: number): string => String(Math.round(ms / 1000))
const num = (x: number): string => x.toFixed(2)

/** Tabelas do relatório (uma linha por número de assentos). */
export function summaryMarkdown(summaries: readonly Summary[], checks: readonly Check[]): string {
  const failed = (players: number, name: string): string =>
    checks.some((c) => c.players === players && c.name.startsWith(name) && !c.ok) ? ' ⚠' : ''
  const lines: string[] = []
  lines.push('### Resultado e duração', '')
  lines.push(
    '| Assentos | Partidas | Vitória dos Moradores | Tarefas | Todos os Traquinas | Igualdade | Pane | Relógio | Duração (min): p10 / mediana / p90 |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  )
  for (const s of summaries) {
    lines.push(
      `| ${s.players} | ${s.games} | ${pct(s.residentWinRate)}${failed(s.players, 'residentWinRate')} | ${pct(s.byReason.tasks)} | ${pct(s.byReason.allTricksters)} | ${pct(s.byReason.parity)} | ${pct(s.byReason.breakdown)} | ${pct(s.byReason.clock)} | ${min(s.durationMs.p10)} / ${min(s.durationMs.median)}${failed(s.players, 'medianDurationMs')} / ${min(s.durationMs.p90)} |`,
    )
  }
  lines.push('', '### Reuniões, sustos e travessuras (média por partida)', '')
  lines.push(
    '| Assentos | Reuniões (achado / sino) | Com reunião | Sustos | Sombras não achadas | Saiu no voto: Traquinas / Morador / ninguém | Apagão (partidas) | Porta trancada (partidas) | Pane (partidas) |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  )
  for (const s of summaries) {
    const pr = (p: PrankType) =>
      `${num(s.pranks[p].perGame)} (${pct(s.pranks[p].rate)}${failed(s.players, `prankUseRate.${p}`)})`
    lines.push(
      `| ${s.players} | ${num(s.meetings.perGame)} (${num(s.meetings.finding)} / ${num(s.meetings.bell)}) | ${pct(s.meetings.rate)}${failed(s.players, 'meetingRate')} | ${num(s.scaresPerGame)} | ${num(s.unfoundPerGame)} | ${num(s.votedOut.trickster)} / ${num(s.votedOut.resident)} / ${num(s.votedOut.nobody)} | ${pr('blackout')} | ${pr('doorLock')} | ${pr('breakdown')} |`,
    )
  }
  lines.push('', '### Encontros a sós, tarefas e casa', '')
  lines.push(
    '| Assentos | Encontros a sós por partida: início / meio / fim | Tarefa (s, mediana): fácil / médio / difícil | Casa feita no fim (média) | Pontos feitos por sombras |',
    '| --- | --- | --- | --- | --- |',
  )
  for (const s of summaries) {
    lines.push(
      `| ${s.players} | ${num(s.aloneEncounters.early)} / ${num(s.aloneEncounters.mid)} / ${num(s.aloneEncounters.late)} | ${sec(s.taskMedianMs.easy)} / ${sec(s.taskMedianMs.medium)} / ${sec(s.taskMedianMs.hard)} | ${pct(s.houseFraction)} | ${pct(s.shadeShare)} |`,
    )
  }
  return lines.join('\n')
}
