// `pnpm --filter @who-made-the-mess/sim calibration [--games 1000]`: roda os cenários de calibração
// (valores trocados nos dados ou no ritmo dos bots) e grava docs/sim-calibration.md e .json.
// Os cenários são experimentos, não regras: nenhum valor daqui entra no jogo sem aprovação.
import { writeFileSync } from 'node:fs'
import { arg, runPool } from './pool.mjs'
import { summarize } from './summary.ts'

const ALL = [5, 6, 7, 8, 9, 10, 11, 12]
const SLOW = {
  solveMs: { easy: 30000, medium: 60000, hard: 90000 },
  guessMs: { easy: 7500, medium: 12000, hard: 15000 },
}
const T67 = { tricksterCountByPlayers: { 6: 2, 7: 2 } }
const scenarios = [
  { id: 'base', text: 'Dados atuais (referência)', players: ALL },
  {
    id: 'cd45',
    text: 'Descanso do susto 45 s (30 s depois da reunião)',
    players: ALL,
    rules: { scare: { cooldownMs: 45000, afterMeetingCooldownMs: 30000 } },
  },
  {
    id: 'cd60',
    text: 'Descanso do susto 60 s (40 s depois da reunião)',
    players: ALL,
    rules: { scare: { cooldownMs: 60000, afterMeetingCooldownMs: 40000 } },
  },
  {
    id: 'cd15',
    text: 'Descanso do susto 15 s (10 s depois da reunião)',
    players: [5, 6, 7],
    rules: { scare: { cooldownMs: 15000, afterMeetingCooldownMs: 10000 } },
  },
  {
    id: 't2cd60',
    text: '2 Traquinas com 6 e 7 pessoas, descanso 60 s',
    players: [6, 7],
    rules: { ...T67, scare: { cooldownMs: 60000, afterMeetingCooldownMs: 40000 } },
  },
  {
    id: 't2cd90',
    text: '2 Traquinas com 6 e 7 pessoas, descanso 90 s, início protegido 90 s',
    players: [6, 7],
    rules: {
      ...T67,
      startProtectionMs: 90000,
      scare: { cooldownMs: 90000, afterMeetingCooldownMs: 60000 },
    },
  },
  {
    id: 'slow',
    text: 'Bots 1,5× mais lentos nos puzzles (30, 60 e 90 s)',
    players: ALL,
    skill: SLOW,
  },
  {
    id: 'silent',
    text: 'Bots calados na reunião (sem frases prontas)',
    players: ALL,
    skill: { talk: false },
  },
]

const games = Number(arg('games', '1000'))
const only = arg('only')
const rows = []
for (const sc of scenarios.filter((s) => !only || only.split(',').includes(s.id))) {
  process.stderr.write(`${sc.id}: `)
  const results = await runPool({
    players: sc.players,
    games,
    rules: sc.rules ?? null,
    skill: sc.skill ?? null,
    onProgress: (done, total) => process.stderr.write(`\r${sc.id}: ${done}/${total}`),
  })
  process.stderr.write('\n')
  rows.push({ ...sc, summaries: sc.players.map((p) => summarize(p, results.get(p))) })
}

const pct = (x) => `${Math.round(x * 100)}%`
const head = `| Cenário | ${ALL.map((p) => `${p}`).join(' | ')} |`
const sep = `| --- | ${ALL.map(() => '---').join(' | ')} |`
const cell = (row, p, f) => {
  const s = row.summaries.find((x) => x.players === p)
  return s ? f(s) : '–'
}
const table = (f) =>
  [
    head,
    sep,
    ...rows.map((r) => `| ${r.text} | ${ALL.map((p) => cell(r, p, f)).join(' | ')} |`),
  ].join('\n')
const md = `# Calibração: cenários da simulação

Gerado por \`pnpm --filter @who-made-the-mess/sim calibration --games ${games}\` (Etapa 4). Cada cenário
troca **só dados** (ou o ritmo dos bots) e roda ${games} partidas por número de assentos, com as mesmas
sementes do relatório principal. Nenhum valor daqui entra no jogo sem aprovação do dono do projeto.

## Vitória dos Moradores (por número de assentos)

${table((s) => pct(s.residentWinRate))}

## Duração mediana (min)

${table((s) => (s.durationMs.median / 60000).toFixed(1))}

## Fim por igualdade (Traquinas vivos ≥ Moradores vivos)

${table((s) => pct(s.byReason.parity))}
`
const docs = new URL('../../../docs/', import.meta.url)
writeFileSync(new URL('sim-calibration.md', docs), md)
writeFileSync(
  new URL('sim-calibration.json', docs),
  JSON.stringify(
    { games, scenarios: rows.map(({ summaries, ...r }) => ({ ...r, summaries })) },
    null,
    2,
  ) + '\n',
)
console.log(md)
