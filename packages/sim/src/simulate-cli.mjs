// `pnpm --filter @who-made-the-mess/sim simulate [--games 10000] [--players 5-12] [--workers N]
//   [--rules '{"scare":{"cooldownMs":40000}}'] [--skill '{"talk":false}'] [--out nome]`
// Roda partidas só com bots, com sementes fixas, e grava docs/<nome>.md e .json (padrão:
// docs/sim-report). Com --rules ou --skill e sem --out, só mostra a tabela (teste de calibração).
import { writeFileSync } from 'node:fs'
import { simTargets } from '@who-made-the-mess/content'
import { arg, parsePlayers, runPool } from './pool.mjs'
import { checkTargets, summarize, summaryMarkdown } from './summary.ts'

const games = Number(arg('games', '10000'))
const players = parsePlayers(arg('players', '5-12'))
const rules = JSON.parse(arg('rules', 'null'))
const skill = JSON.parse(arg('skill', 'null'))
const out = arg('out', rules || skill ? null : 'sim-report')
const workers = arg('workers') ? Number(arg('workers')) : undefined

const started = performance.now()
const results = await runPool({
  players,
  games,
  workers,
  rules,
  skill,
  onProgress: (done, total) => process.stderr.write(`\r${done}/${total} lotes`),
})
process.stderr.write('\n')
const summaries = players.map((p) => summarize(p, results.get(p)))
const checks = checkTargets(summaries, simTargets)
const table = summaryMarkdown(summaries, checks)
const failed = checks.filter((c) => !c.ok)
const seconds = Math.round((performance.now() - started) / 1000)
console.log(table)
console.log(
  failed.length === 0
    ? 'Todas as metas cumpridas.'
    : `Metas fora do intervalo:\n${failed.map((c) => `- ${c.players} assentos, ${c.name}: ${c.value.toFixed(3)} (meta ${c.min.toFixed(3)} a ${c.max.toFixed(3)})`).join('\n')}`,
)
console.log(`${games} partidas por número de assentos em ${seconds} s.`)

if (out) {
  const docs = new URL('../../../docs/', import.meta.url)
  const md = `# Relatório da simulação

Gerado por \`pnpm --filter @who-made-the-mess/sim simulate --games ${games} --players ${arg('players', '5-12')}\`
(Etapa 4). Partidas só com bots, com sementes fixas (a mesma tabela sai de novo com os mesmos dados).

- **O que mede:** ritmo e equilíbrio **mecânico**. Os bots andam, resolvem os puzzles no tempo-meta
  de cada nível (fácil 20 s, médio 40 s, difícil 60 s, sem dica), consertam, assustam quando estão a
  sós, usam travessuras e votam. Na reunião usam só frases prontas ("Vi X na sala", "Acho que é X");
  o Traquinas às vezes acusa um Morador ao acaso. **Não mede a graça social** nem a conversa livre.
- **Metas:** \`packages/content/src/data/sim-targets.json\` (regras, seção 13). ⚠ = fora da meta.
- **Tarefa:** tempo entre abrir a estação pela primeira vez e concluir (inclui saídas por reunião,
  Pane e Apagão).
- **Encontros a sós:** vezes em que um Traquinas vivo e um Morador vivo ficam sozinhos numa sala, por
  terço do relógio da festa.

${table}

${failed.length === 0 ? 'Todas as metas cumpridas.' : `**Metas fora do intervalo:**\n\n${failed.map((c) => `- ${c.players} assentos, \`${c.name}\`: ${c.value.toFixed(3)} (meta ${c.min.toFixed(3)} a ${c.max.toFixed(3)})`).join('\n')}`}
`
  writeFileSync(new URL(`${out}.md`, docs), md)
  writeFileSync(
    new URL(`${out}.json`, docs),
    JSON.stringify({ games, players, summaries, checks }, null, 2) + '\n',
  )
}
