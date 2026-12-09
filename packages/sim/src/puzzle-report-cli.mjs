// `pnpm --filter @who-made-the-mess/sim puzzle:report [sementes]`: roda o relatório e grava
// docs/puzzle-report.md e docs/puzzle-report.json (fora do `pnpm test`).
// Em JavaScript puro para não precisar de tipos do Node; o cálculo (tipado) está em puzzle-report.ts.
import { writeFileSync } from 'node:fs'
import { gameData, wordList } from '@who-made-the-mess/content'
import { TIME_MODEL, puzzleReport, reportMarkdown } from './puzzle-report.ts'

const seeds = Number(process.argv[2] ?? 2000)
const rows = puzzleReport(gameData.rules, { words: wordList }, seeds, () => performance.now())
const failures = rows.reduce((sum, r) => sum + r.failures, 0)
const docs = new URL('../../../docs/', import.meta.url)
const md = `# Relatório de dificuldade dos puzzles

Gerado por \`pnpm --filter @who-made-the-mess/sim puzzle:report ${seeds}\` (Etapa 3). Cada linha roda
o gerador e o **solucionador público** (o mesmo dos bots e da dica) em ${seeds} sementes.

- **Falhas:** sementes em que o solucionador não chegou ao fim. Precisa ser 0 (puzzle sempre resolvível).
- **Passos:** jogadas no celular (Fios, Luzes, Deslizante, Encanamento, Sudoku, Sequência) ou
  tentativas conferidas no servidor (Cofre, Palavras), pelo caminho do solucionador. No Deslizante,
  Luzes e Encanamento é o caminho mínimo; no Cofre e nas Palavras, a estratégia do solucionador.
- **Tempo estimado:** HIPÓTESE para comparar tipos e níveis (leitura + passos × segundos por passo ×
  folga), a calibrar no teste com pessoas. Modelo: ${Object.entries(TIME_MODEL)
    .map(([t, m]) => `${t} ${m.readS} s + ${m.perStepS} s × ${m.slack}`)
    .join('; ')}.
- **Meta:** duração por nível das regras, seção 6.1 (inicial).
- **Gerar / Resolver:** CPU nesta máquina (só para achar casos caros no servidor).

${reportMarkdown(rows)}`
writeFileSync(new URL('puzzle-report.md', docs), md)
writeFileSync(new URL('puzzle-report.json', docs), JSON.stringify({ seeds, rows }, null, 2) + '\n')
console.log(reportMarkdown(rows))
console.log(failures === 0 ? 'Sem falhas.' : `FALHAS: ${failures}`)
process.exitCode = failures === 0 ? 0 : 1
