// `pnpm --filter @who-made-the-mess/sim simulate:check`: versão reduzida da simulação para a CI.
// Roda poucas partidas (sim-targets.json, "ci") e falha se uma meta sair do intervalo. A taxa de
// vitória ganha uma margem de 2 desvios-padrão, porque a amostra é pequena. As diferenças já
// explicadas nas regras ("knownGaps") aparecem no relatório, mas não quebram a CI.
import { simTargets } from '@who-made-the-mess/content'
import { runPool } from './pool.mjs'
import { checkTargets, summarize, summaryMarkdown } from './summary.ts'

const { players, games, knownGaps } = simTargets.ci
const results = await runPool({ players, games })
const summaries = players.map((p) => summarize(p, results.get(p)))
const checks = checkTargets(summaries, simTargets, true)
console.log(summaryMarkdown(summaries, checks))
const known = (c) => knownGaps.includes(`${c.players}:${c.name}`)
const failed = checks.filter((c) => !c.ok && !known(c))
for (const c of checks.filter((x) => !x.ok)) {
  console.log(
    `${known(c) ? 'Diferença conhecida (ponto em aberto)' : 'FORA DA META'}: ${c.players} assentos, ${c.name} = ${c.value.toFixed(3)} (de ${c.min.toFixed(3)} a ${c.max.toFixed(3)})`,
  )
}
console.log(
  failed.length === 0
    ? 'Metas cumpridas (fora as diferenças conhecidas).'
    : `${failed.length} meta(s) fora do intervalo.`,
)
process.exitCode = failed.length === 0 ? 0 : 1
