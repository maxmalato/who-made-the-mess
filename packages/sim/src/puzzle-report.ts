// Relatório de dificuldade dos puzzles (roadmap, Etapa 3; spec, seção 6). Roda o gerador e o
// solucionador público em lote, por tipo e nível, e mede: se sempre resolve, passos mínimos,
// tempo estimado de uma pessoa e o custo de CPU (gerar e resolver), que pesa no servidor.
import type { Level, PuzzleType, RulesData } from '@who-made-the-mess/engine'
import { PUZZLE_DEFS, type AnyPuzzleDef, type PuzzleDeps } from '@who-made-the-mess/puzzles'

export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard']

/**
 * Modelo de tempo de uma pessoa (HIPÓTESE, a calibrar no teste com pessoas): segundos para
 * entender o puzzle + segundos por passo do solucionador × folga (pessoas não jogam o
 * caminho ótimo). Só serve para comparar tipos e níveis entre si.
 */
export const TIME_MODEL: Record<PuzzleType, { readS: number; perStepS: number; slack: number }> = {
  wires: { readS: 4, perStepS: 2.5, slack: 1.3 },
  lights: { readS: 5, perStepS: 4, slack: 1.5 },
  sliding: { readS: 4, perStepS: 1.2, slack: 2 },
  pipes: { readS: 5, perStepS: 1.5, slack: 1.5 },
  sudoku: { readS: 5, perStepS: 3.5, slack: 1.2 },
  sequence: { readS: 2, perStepS: 1.5, slack: 1.3 },
  vault: { readS: 3, perStepS: 7, slack: 1.4 },
  words: { readS: 4, perStepS: 8, slack: 1.2 },
}

export interface ReportRow {
  type: PuzzleType
  level: Level
  params: Readonly<Record<string, number>>
  seeds: number
  /** Sementes em que o solucionador público não chegou ao fim (deve ser 0). */
  failures: number
  steps: { median: number; p90: number; max: number }
  estimatedS: { median: number; p90: number }
  targetS: number
  generateMs: { p95: number; max: number }
  solveMs: { p95: number; max: number }
}

/** Relógio só para medir CPU (fora do motor e dos puzzles). */
export type Clock = () => number

const quantile = (sorted: readonly number[], q: number): number =>
  sorted.length === 0
    ? 0
    : (sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0)
const round = (x: number, digits = 1): number => Math.round(x * 10 ** digits) / 10 ** digits

/**
 * Joga até resolver só com a parte pública. Devolve os passos (jogadas no cliente ou
 * tentativas no servidor) ou `null` se o solucionador desistir.
 */
export function stepsToSolve(def: AnyPuzzleDef, inst: unknown, maxRounds = 60): number | null {
  let st: unknown = def.initial(inst)
  let steps = 0
  for (let round = 0; round < maxRounds; round++) {
    if (def.isSolved(inst, st)) return steps
    const moves = def.solve(def.view(inst), st)
    if (!moves || moves.length === 0) return null
    for (const move of moves) {
      const next = def.apply(inst, st, move)
      if (next === null) return null
      st = next
      steps++
      if (def.isSolved(inst, st)) return steps
    }
  }
  return def.isSolved(inst, st) ? steps : null
}

export function puzzleReport(
  rules: RulesData,
  deps: PuzzleDeps,
  seeds: number,
  clock: Clock,
  targets: Record<Level, number> = { easy: 20, medium: 40, hard: 60 },
): ReportRow[] {
  const rows: ReportRow[] = []
  for (const type of rules.puzzleTypes) {
    const def: AnyPuzzleDef = PUZZLE_DEFS[type]
    const model = TIME_MODEL[type]
    for (const level of LEVELS) {
      const params = rules.puzzleParams[type][level]
      const steps: number[] = []
      const gen: number[] = []
      const solve: number[] = []
      let failures = 0
      for (let seed = 1; seed <= seeds; seed++) {
        const t0 = clock()
        const inst = def.generate(level, seed, params, deps)
        const t1 = clock()
        const n = stepsToSolve(def, inst)
        const t2 = clock()
        gen.push(t1 - t0)
        solve.push(t2 - t1)
        if (n === null) failures++
        else steps.push(n)
      }
      const s = [...steps].sort((a, b) => a - b)
      const est = s.map((n) => model.readS + n * model.perStepS * model.slack)
      gen.sort((a, b) => a - b)
      solve.sort((a, b) => a - b)
      rows.push({
        type,
        level,
        params,
        seeds,
        failures,
        steps: { median: quantile(s, 0.5), p90: quantile(s, 0.9), max: s.at(-1) ?? 0 },
        estimatedS: { median: round(quantile(est, 0.5)), p90: round(quantile(est, 0.9)) },
        targetS: targets[level],
        generateMs: { p95: round(quantile(gen, 0.95), 2), max: round(gen.at(-1) ?? 0, 2) },
        solveMs: { p95: round(quantile(solve, 0.95), 2), max: round(solve.at(-1) ?? 0, 2) },
      })
    }
  }
  return rows
}

/** Tabela em Markdown para o relatório versionado. */
export function reportMarkdown(rows: readonly ReportRow[]): string {
  const head =
    '| Tipo | Nível | Parâmetros | Sementes | Falhas | Passos (mediana / p90 / máx.) | Tempo estimado (mediana / p90) | Meta | Gerar (p95 / máx., ms) | Resolver (p95 / máx., ms) |\n' +
    '| --- | --- | --- | ---: | ---: | --- | --- | ---: | --- | --- |\n'
  const body = rows
    .map((r) =>
      [
        r.type,
        r.level,
        Object.entries(r.params)
          .map(([k, v]) => `${k} ${v}`)
          .join(', '),
        r.seeds,
        r.failures,
        `${r.steps.median} / ${r.steps.p90} / ${r.steps.max}`,
        `${r.estimatedS.median} s / ${r.estimatedS.p90} s`,
        `${r.targetS} s`,
        `${r.generateMs.p95} / ${r.generateMs.max}`,
        `${r.solveMs.p95} / ${r.solveMs.max}`,
      ].join(' | '),
    )
    .map((line) => `| ${line} |`)
    .join('\n')
  return head + body + '\n'
}
