# Relatório de dificuldade dos puzzles

Gerado por `pnpm --filter @who-made-the-mess/sim puzzle:report 2000` (Etapa 3). Cada linha roda
o gerador e o **solucionador público** (o mesmo dos bots e da dica) em 2000 sementes.

- **Falhas:** sementes em que o solucionador não chegou ao fim. Precisa ser 0 (puzzle sempre resolvível).
- **Passos:** jogadas no celular (Fios, Luzes, Deslizante, Encanamento, Sudoku, Sequência) ou
  tentativas conferidas no servidor (Cofre, Palavras), pelo caminho do solucionador. No Deslizante,
  Luzes e Encanamento é o caminho mínimo; no Cofre e nas Palavras, a estratégia do solucionador.
- **Tempo estimado:** HIPÓTESE para comparar tipos e níveis (leitura + passos × segundos por passo ×
  folga), a calibrar no teste com pessoas. Modelo: wires 4 s + 2.5 s × 1.3; lights 5 s + 4 s × 1.5; sliding 4 s + 1.2 s × 2; pipes 5 s + 1.5 s × 1.5; sudoku 5 s + 3.5 s × 1.2; sequence 2 s + 1.5 s × 1.3; vault 3 s + 7 s × 1.4; words 4 s + 8 s × 1.2.
- **Meta:** duração por nível das regras, seção 6.1 (inicial).
- **Gerar / Resolver:** CPU nesta máquina (só para achar casos caros no servidor).

| Tipo | Nível | Parâmetros | Sementes | Falhas | Passos (mediana / p90 / máx.) | Tempo estimado (mediana / p90) | Meta | Gerar (p95 / máx., ms) | Resolver (p95 / máx., ms) |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | --- | --- |
| wires | easy | pairs 3 | 2000 | 0 | 3 / 3 / 3 | 13.8 s / 13.8 s | 20 s | 0.01 / 3.19 | 0 / 0.31 |
| wires | medium | pairs 4 | 2000 | 0 | 4 / 4 / 4 | 17 s / 17 s | 40 s | 0 / 0.45 | 0 / 0.3 |
| wires | hard | pairs 5 | 2000 | 0 | 5 / 5 / 5 | 20.3 s / 20.3 s | 60 s | 0 / 0.04 | 0 / 0.8 |
| lights | easy | size 3, presses 2 | 2000 | 0 | 2 / 2 / 2 | 17 s / 17 s | 20 s | 0 / 0.35 | 0.04 / 0.43 |
| lights | medium | size 4, presses 4 | 2000 | 0 | 4 / 4 / 4 | 29 s / 29 s | 40 s | 0 / 0.14 | 0.08 / 0.37 |
| lights | hard | size 5, presses 6 | 2000 | 0 | 6 / 6 / 6 | 41 s / 41 s | 60 s | 0 / 0.13 | 0.18 / 0.4 |
| sliding | easy | size 3, scramble 8 | 2000 | 0 | 8 / 8 / 8 | 23.2 s / 23.2 s | 20 s | 0 / 0.5 | 0.03 / 0.31 |
| sliding | medium | size 3, scramble 20 | 2000 | 0 | 18 / 20 / 20 | 47.2 s / 52 s | 40 s | 0.01 / 0.47 | 0.22 / 2.32 |
| sliding | hard | size 4, scramble 24 | 2000 | 0 | 22 / 24 / 24 | 56.8 s / 61.6 s | 60 s | 0.01 / 0.32 | 0.9 / 6.76 |
| pipes | easy | size 3 | 2000 | 0 | 5 / 10 / 17 | 16.3 s / 27.5 s | 20 s | 0.03 / 1.34 | 0.04 / 3.45 |
| pipes | medium | size 4 | 2000 | 0 | 8 / 14 / 23 | 23 s / 36.5 s | 40 s | 0.1 / 1.27 | 0.16 / 3.1 |
| pipes | hard | size 5 | 2000 | 0 | 10 / 16 / 27 | 27.5 s / 41 s | 60 s | 1.17 / 21.24 | 1.94 / 16.35 |
| sudoku | easy | size 4, boxRows 2, boxCols 2, givens 8 | 2000 | 0 | 8 / 8 / 8 | 38.6 s / 38.6 s | 20 s | 0.34 / 3.42 | 0.07 / 2.58 |
| sudoku | medium | size 6, boxRows 2, boxCols 3, givens 20 | 2000 | 0 | 16 / 16 / 16 | 72.2 s / 72.2 s | 40 s | 2.25 / 5.48 | 0.45 / 3.29 |
| sudoku | hard | size 6, boxRows 2, boxCols 3, givens 14 | 2000 | 0 | 22 / 22 / 22 | 97.4 s / 97.4 s | 60 s | 4.44 / 10.62 | 0.68 / 3.22 |
| sequence | easy | pads 4, steps 4 | 2000 | 0 | 4 / 4 / 4 | 9.8 s / 9.8 s | 20 s | 0 / 0.21 | 0 / 0.64 |
| sequence | medium | pads 4, steps 6 | 2000 | 0 | 6 / 6 / 6 | 13.7 s / 13.7 s | 40 s | 0 / 0.5 | 0 / 0.09 |
| sequence | hard | pads 4, steps 8 | 2000 | 0 | 8 / 8 / 8 | 17.6 s / 17.6 s | 60 s | 0 / 0.7 | 0 / 0.03 |
| vault | easy | digits 3 | 2000 | 0 | 4 / 4 / 4 | 42.2 s / 42.2 s | 20 s | 0 / 0.31 | 0.01 / 1.6 |
| vault | medium | digits 4 | 2000 | 0 | 4 / 4 / 4 | 42.2 s / 42.2 s | 40 s | 0 / 0.1 | 0.01 / 0.57 |
| vault | hard | digits 5 | 2000 | 0 | 4 / 4 / 4 | 42.2 s / 42.2 s | 60 s | 0 / 0.27 | 0.01 / 0.66 |
| words | easy | letters 4 | 2000 | 0 | 2 / 3 / 4 | 23.2 s / 32.8 s | 20 s | 0 / 0.37 | 0.02 / 2.47 |
| words | medium | letters 5 | 2000 | 0 | 3 / 4 / 5 | 32.8 s / 42.4 s | 40 s | 0 / 0.19 | 0.02 / 0.63 |
| words | hard | letters 6 | 2000 | 0 | 3 / 4 / 6 | 32.8 s / 42.4 s | 60 s | 0 / 0.14 | 0.02 / 1.08 |
