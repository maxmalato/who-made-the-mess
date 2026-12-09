# Calibração: cenários da simulação

Gerado por `pnpm --filter @who-made-the-mess/sim calibration --games 1000` (Etapa 4). Cada cenário
troca **só dados** (ou o ritmo dos bots) e roda 1000 partidas por número de assentos, com as mesmas
sementes do relatório principal. Nenhum valor daqui entra no jogo sem aprovação do dono do projeto.

## Vitória dos Moradores (por número de assentos)

| Cenário | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dados atuais (referência) | 69% | 91% | 97% | 34% | 55% | 76% | 18% | 34% |
| Descanso do susto 45 s (30 s depois da reunião) | 79% | 96% | 99% | 43% | 70% | 87% | 26% | 48% |
| Descanso do susto 60 s (40 s depois da reunião) | 86% | 98% | 99% | 53% | 79% | 93% | 34% | 58% |
| Descanso do susto 15 s (10 s depois da reunião) | 59% | 81% | 93% | – | – | – | – | – |
| 2 Traquinas com 6 e 7 pessoas, descanso 60 s | – | 6% | 21% | – | – | – | – | – |
| 2 Traquinas com 6 e 7 pessoas, descanso 90 s, início protegido 90 s | – | 12% | 49% | – | – | – | – | – |
| Bots 1,5× mais lentos nos puzzles (30, 60 e 90 s) | 44% | 71% | 90% | 13% | 29% | 49% | 9% | 17% |
| Bots calados na reunião (sem frases prontas) | 69% | 91% | 97% | 30% | 56% | 78% | 12% | 27% |

## Duração mediana (min)

| Cenário | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dados atuais (referência) | 7.0 | 8.5 | 8.7 | 8.8 | 10.7 | 12.2 | 10.2 | 12.3 |
| Descanso do susto 45 s (30 s depois da reunião) | 7.1 | 8.3 | 8.6 | 9.1 | 10.7 | 11.5 | 10.6 | 12.6 |
| Descanso do susto 60 s (40 s depois da reunião) | 7.1 | 8.3 | 8.4 | 9.2 | 10.7 | 11.1 | 10.7 | 12.5 |
| Descanso do susto 15 s (10 s depois da reunião) | 6.9 | 8.5 | 9.0 | – | – | – | – | – |
| 2 Traquinas com 6 e 7 pessoas, descanso 60 s | – | 4.1 | 7.1 | – | – | – | – | – |
| 2 Traquinas com 6 e 7 pessoas, descanso 90 s, início protegido 90 s | – | 5.1 | 8.1 | – | – | – | – | – |
| Bots 1,5× mais lentos nos puzzles (30, 60 e 90 s) | 8.9 | 10.7 | 12.1 | 9.2 | 12.2 | 14.4 | 10.2 | 12.9 |
| Bots calados na reunião (sem frases prontas) | 7.1 | 8.5 | 8.8 | 9.2 | 11.1 | 12.8 | 10.9 | 13.4 |

## Fim por igualdade (Traquinas vivos ≥ Moradores vivos)

| Cenário | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dados atuais (referência) | 30% | 8% | 2% | 65% | 44% | 24% | 81% | 66% |
| Descanso do susto 45 s (30 s depois da reunião) | 20% | 3% | 0% | 56% | 30% | 13% | 73% | 51% |
| Descanso do susto 60 s (40 s depois da reunião) | 13% | 1% | 0% | 45% | 20% | 7% | 65% | 41% |
| Descanso do susto 15 s (10 s depois da reunião) | 40% | 18% | 7% | – | – | – | – | – |
| 2 Traquinas com 6 e 7 pessoas, descanso 60 s | – | 92% | 77% | – | – | – | – | – |
| 2 Traquinas com 6 e 7 pessoas, descanso 90 s, início protegido 90 s | – | 86% | 50% | – | – | – | – | – |
| Bots 1,5× mais lentos nos puzzles (30, 60 e 90 s) | 55% | 28% | 9% | 85% | 70% | 51% | 90% | 83% |
| Bots calados na reunião (sem frases prontas) | 30% | 8% | 2% | 68% | 44% | 22% | 87% | 72% |
