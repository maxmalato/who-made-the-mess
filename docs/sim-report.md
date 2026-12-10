# Relatório da simulação

Gerado por `pnpm --filter @who-made-the-mess/sim simulate --games 10000 --players 5-12`
(Etapa 4). Partidas só com bots, com sementes fixas (a mesma tabela sai de novo com os mesmos dados).

- **O que mede:** ritmo e equilíbrio **mecânico**. Os bots andam, resolvem os puzzles no tempo-meta
  de cada nível (fácil 20 s, médio 40 s, difícil 60 s, sem dica), consertam, assustam quando estão a
  sós, usam travessuras e votam. Na reunião usam só frases prontas ("Vi X na sala", "Acho que é X");
  o Traquinas às vezes acusa um Morador ao acaso. **Não mede a graça social** nem a conversa livre.
- **Metas:** `packages/content/src/data/sim-targets.json` (regras, seção 13). ⚠ = fora da meta.
- **Tarefa:** tempo entre abrir a estação pela primeira vez e concluir (inclui saídas por reunião,
  Pane e Apagão).
- **Encontros a sós:** vezes em que um Traquinas vivo e um Morador vivo ficam sozinhos numa sala, por
  terço do relógio da festa.

### Resultado e duração

| Assentos | Partidas | Vitória dos Moradores | Tarefas | Todos os Traquinas | Igualdade | Pane | Relógio | Duração (min): p10 / mediana / p90 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | 10000 | 70% ⚠ | 69% | 2% | 28% | 2% | 0% | 4.8 / 6.5 ⚠ / 7.9 |
| 6 | 10000 | 91% ⚠ | 87% | 4% | 9% | 1% | 0% | 5.8 / 7.5 ⚠ / 9.1 |
| 7 | 10000 | 98% ⚠ | 91% | 7% | 2% | 1% | 0% | 5.9 / 7.7 ⚠ / 9.5 |
| 8 | 10000 | 33% ⚠ | 33% | 0% | 66% | 1% | 0% | 5.3 / 7.7 ⚠ / 9.4 |
| 9 | 10000 | 56% | 55% | 1% | 43% | 1% | 0% | 7.1 / 9.2 / 11.0 |
| 10 | 10000 | 75% | 74% | 2% | 24% | 1% | 0% | 7.9 / 10.3 / 12.2 |
| 11 | 10000 | 18% | 18% | 0% | 81% | 1% | 0% | 5.5 / 8.4 / 11.0 |
| 12 | 10000 | 35% | 34% | 0% | 65% | 1% | 0% | 7.4 / 10.3 / 12.5 |

### Reuniões, sustos e travessuras (média por partida)

| Assentos | Reuniões (achado / sino) | Com reunião | Sustos | Sombras não achadas | Saiu no voto: Traquinas / Morador / ninguém | Apagão (partidas) | Porta trancada (partidas) | Pane (partidas) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | 1.36 (1.36 / 0.00) | 92% | 1.96 | 0.59 | 0.00 / 0.00 / 1.34 | 1.96 (92%) | 2.07 (92%) | 1.28 (88%) |
| 6 | 1.83 (1.83 / 0.00) | 96% | 2.20 | 0.38 | 0.00 / 0.01 / 1.78 | 2.06 (93%) | 2.15 (93%) | 1.34 (89%) |
| 7 | 2.10 (2.10 / 0.00) | 98% | 2.35 | 0.25 | 0.00 / 0.02 / 2.00 | 2.08 (93%) | 2.16 (93%) | 1.33 (89%) |
| 8 | 2.40 (2.40 / 0.00) | 99% | 3.44 | 1.04 | 0.10 / 0.11 / 2.14 | 3.28 (98%) | 3.26 (98%) | 1.75 (97%) |
| 9 | 3.13 (3.13 / 0.00) | 100% | 3.92 | 0.78 | 0.14 / 0.17 / 2.78 | 3.66 (99%) | 3.62 (99%) | 1.84 (98%) |
| 10 | 3.67 (3.67 / 0.00) | 100% | 4.22 | 0.54 | 0.21 / 0.24 / 3.18 | 3.87 (99%) | 3.78 (99%) | 1.88 (99%) |
| 11 | 3.20 (3.20 / 0.00) | 100% | 4.41 | 1.19 | 0.23 / 0.39 / 2.47 | 4.27 (100%) | 3.98 (99%) | 1.88 (99%) |
| 12 | 4.01 (4.01 / 0.00) | 100% | 5.03 | 1.00 | 0.32 / 0.50 / 3.08 | 4.82 (100%) | 4.48 (100%) | 1.94 (99%) |

### Encontros a sós, tarefas e casa

| Assentos | Encontros a sós por partida: início / meio / fim | Tarefa (s, mediana): fácil / médio / difícil | Casa feita no fim (média) | Pontos feitos por sombras |
| --- | --- | --- | --- | --- |
| 5 | 11.00 / 2.36 / 0.00 | 22 / 42 / 62 | 90% | 22% |
| 6 | 12.35 / 3.58 / 0.00 | 22 / 42 / 62 | 96% | 23% |
| 7 | 13.31 / 4.60 / 0.00 | 22 / 42 / 63 | 96% | 21% |
| 8 | 23.46 / 3.62 / 0.00 | 22 / 46 / 101 | 75% | 23% |
| 9 | 26.10 / 6.42 / 0.00 | 22 / 71 / 137 | 87% | 28% |
| 10 | 27.82 / 9.00 / 0.00 | 22 / 106 / 140 | 94% | 29% |
| 11 | 34.65 / 4.09 / 0.00 | 22 / 117 / 141 | 65% | 22% |
| 12 | 38.50 / 7.49 / 0.00 | 22 / 118 / 159 | 78% | 27% |

**Metas fora do intervalo:**

- 5 assentos, `residentWinRate`: 0.703 (meta 0.400 a 0.600)
- 5 assentos, `medianDurationMs`: 387339.000 (meta 480000.000 a 840000.000)
- 6 assentos, `residentWinRate`: 0.905 (meta 0.400 a 0.600)
- 6 assentos, `medianDurationMs`: 447640.000 (meta 480000.000 a 840000.000)
- 7 assentos, `residentWinRate`: 0.979 (meta 0.400 a 0.600)
- 7 assentos, `medianDurationMs`: 461456.000 (meta 480000.000 a 840000.000)
- 8 assentos, `residentWinRate`: 0.330 (meta 0.450 a 0.550)
- 8 assentos, `medianDurationMs`: 464069.000 (meta 480000.000 a 840000.000)
