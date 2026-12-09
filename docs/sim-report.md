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
| 5 | 10000 | 70% ⚠ | 68% | 2% | 28% | 2% | 0% | 5.0 / 7.0 ⚠ / 8.9 |
| 6 | 10000 | 90% ⚠ | 87% | 4% | 9% | 1% | 0% | 6.3 / 8.5 / 10.5 |
| 7 | 10000 | 98% ⚠ | 91% | 7% | 2% | 0% | 0% | 6.5 / 8.7 / 11.1 |
| 8 | 10000 | 32% ⚠ | 32% | 0% | 66% | 1% | 0% | 6.0 / 8.9 / 10.9 |
| 9 | 10000 | 56% | 56% | 1% | 43% | 1% | 0% | 8.3 / 10.7 / 13.0 |
| 10 | 10000 | 75% | 74% | 2% | 24% | 1% | 0% | 9.1 / 12.2 / 14.7 |
| 11 | 10000 | 20% | 20% | 0% | 79% | 1% | 0% | 6.6 / 10.1 / 13.0 |
| 12 | 10000 | 35% | 34% | 0% | 65% | 1% | 0% | 8.8 / 12.3 / 15.1 |

### Reuniões, sustos e travessuras (média por partida)

| Assentos | Reuniões (achado / sino) | Com reunião | Sustos | Sombras não achadas | Saiu no voto: Traquinas / Morador / ninguém | Apagão (partidas) | Porta trancada (partidas) | Pane (partidas) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | 1.36 (1.36 / 0.00) | 92% | 1.96 | 0.60 | 0.00 / 0.00 / 1.34 | 1.96 (92%) | 2.06 (92%) | 1.28 (87%) |
| 6 | 1.82 (1.82 / 0.00) | 96% | 2.21 | 0.38 | 0.00 / 0.01 / 1.78 | 2.06 (93%) | 2.17 (93%) | 1.34 (89%) |
| 7 | 2.11 (2.11 / 0.00) | 98% | 2.36 | 0.25 | 0.00 / 0.02 / 2.02 | 2.08 (93%) | 2.16 (93%) | 1.36 (90%) |
| 8 | 2.38 (2.38 / 0.00) | 99% | 3.45 | 1.06 | 0.10 / 0.11 / 2.13 | 3.27 (99%) | 3.22 (98%) | 1.74 (96%) |
| 9 | 3.13 (3.13 / 0.00) | 100% | 3.91 | 0.77 | 0.14 / 0.18 / 2.77 | 3.68 (99%) | 3.63 (99%) | 1.84 (98%) |
| 10 | 3.67 (3.67 / 0.00) | 100% | 4.21 | 0.53 | 0.22 / 0.23 / 3.18 | 3.87 (99%) | 3.79 (99%) | 1.87 (99%) |
| 11 | 3.21 (3.21 / 0.00) | 100% | 4.41 | 1.18 | 0.23 / 0.38 / 2.50 | 4.30 (100%) | 4.01 (100%) | 1.88 (99%) |
| 12 | 4.01 (4.01 / 0.00) | 100% | 5.03 | 0.99 | 0.32 / 0.51 / 3.08 | 4.84 (100%) | 4.50 (100%) | 1.94 (99%) |

### Encontros a sós, tarefas e casa

| Assentos | Encontros a sós por partida: início / meio / fim | Tarefa (s, mediana): fácil / médio / difícil | Casa feita no fim (média) | Pontos feitos por sombras |
| --- | --- | --- | --- | --- |
| 5 | 11.00 / 2.37 / 0.00 | 22 / 42 / 62 | 90% | 22% |
| 6 | 12.44 / 3.61 / 0.00 | 22 / 42 / 62 | 96% | 23% |
| 7 | 13.34 / 4.68 / 0.00 | 22 / 42 / 64 | 96% | 21% |
| 8 | 23.32 / 3.58 / 0.00 | 22 / 46 / 108 | 75% | 23% |
| 9 | 26.07 / 6.48 / 0.00 | 22 / 73 / 167 | 88% | 28% |
| 10 | 27.84 / 8.94 / 0.00 | 22 / 133 / 170 | 94% | 29% |
| 11 | 34.76 / 4.35 / 0.00 | 22 / 147 / 171 | 66% | 22% |
| 12 | 38.50 / 7.74 / 0.00 | 22 / 148 / 187 | 78% | 27% |

**Metas fora do intervalo:**

- 5 assentos, `residentWinRate`: 0.700 (meta 0.400 a 0.600)
- 5 assentos, `medianDurationMs`: 421521.000 (meta 480000.000 a 840000.000)
- 6 assentos, `residentWinRate`: 0.904 (meta 0.400 a 0.600)
- 7 assentos, `residentWinRate`: 0.978 (meta 0.400 a 0.600)
- 8 assentos, `residentWinRate`: 0.324 (meta 0.450 a 0.550)
