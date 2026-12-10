# Análise da simulação e recomendações (Etapa 4)

Documento para o portão da Etapa 4. Base: [`sim-report.md`](sim-report.md) (10.000 partidas por número de assentos, dados atuais) e [`sim-calibration.md`](sim-calibration.md) (cenários com valores trocados, 1.000 partidas cada). **Nenhum valor das regras foi mudado:** as recomendações abaixo esperam a decisão do dono do projeto.

> **Atualização (10/12/2026):** o chat da reunião passou de 90 s para 60 s (registro de decisões das regras) e o `sim-report.md` foi gerado de novo. A vitória dos Moradores não mudou além do ruído; a duração mediana caiu de 0,6 a 2 min e, de 5 a 8 assentos, ficou abaixo de 8 min (6,5, 7,5, 7,7 e 7,7 min). As tabelas e os números desta análise são os da Etapa 4, com o chat de 90 s.

## O que a simulação mede (e o que não mede)

Os bots são uma **régua mecânica**. O Morador faz a tarefa mais perto e resolve cada puzzle exatamente no tempo-meta do nível (20, 40 e 60 s), sem errar e sem dica. O Traquinas assusta quando está a sós e foge. Na reunião, os bots usam só frases prontas ("Vi X na sala", "Acho que é X"). Ninguém conversa livremente, lê comportamento ou mente com intenção. Por isso a simulação serve para comparar **números entre si** (o que muda quando um valor muda), e não para prever a taxa de vitória com pessoas.

## Resultado com os dados atuais

| Assentos | Traquinas | Eliminações por Traquinas até a igualdade | Vitória dos Moradores | Meta | Duração mediana |
| --- | --- | --- | --- | --- | --- |
| 5 | 1 | 3 | 70% | 40% a 60% | 7,0 min (meta 8 a 14) |
| 6 | 1 | 4 | 90% | 40% a 60% | 8,5 min |
| 7 | 1 | 5 | 98% | 40% a 60% | 8,7 min |
| 8 | 2 | 2 | 32% | 45% a 55% | 8,9 min |
| 9 | 2 | 2,5 | 56% | (sem meta) | 10,7 min |
| 10 | 2 | 3 | 75% | (sem meta) | 12,2 min |
| 11 | 3 | 1,7 | 20% | (sem meta) | 10,1 min |
| 12 | 3 | 2 | 35% | (sem meta) | 12,3 min |

Cumprem a meta: pelo menos uma reunião em 92% a 100% das partidas; cada travessura usada em 87% a 100% das partidas; duração mediana entre 8 e 14 min de 6 a 12 assentos.

Não cumprem: a vitória dos Moradores de 5 a 8 assentos e a duração com 5 assentos.

## O achado principal: o equilíbrio segue as "eliminações por Traquinas"

Os Traquinas vencem quase sempre por **igualdade**. Para chegar lá, cada Traquinas precisa eliminar `(assentos − 2 × Traquinas) ÷ Traquinas` Moradores antes de a casa ficar pronta. A vitória dos Moradores sobe com esse número, quase sem depender de outra coisa:

| Eliminações por Traquinas | 1,7 | 2 | 2,5 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| Vitória dos Moradores | 20% | 32% a 35% | 56% | 70% a 75% | 90% | 98% |

Como o número de Traquinas é inteiro, esse número dá saltos de uma faixa de assentos para outra, e **nenhum valor global** (que vale para todos os tamanhos de sala) põe as oito faixas perto de 50% ao mesmo tempo:

- **Descanso do susto:** 60 s leva 8 assentos à meta (53%), mas piora 5 a 7 e 9 a 10. Com 15 s, 5 assentos vai a 59%, mas 6 e 7 continuam em 81% e 93%: com 1 Traquinas, o que limita os sustos é **achar alguém a sós**, não o descanso.
- **2 Traquinas com 6 e 7 assentos:** passa para o outro extremo (6%, 21%). Com 7 assentos, 2 Traquinas com descanso e início protegido de 90 s chega a 49%. Com 6 assentos, nenhum cenário testado ficou entre 40% e 60%.
- **Duração da festa:** não muda nada hoje. Os bots terminam as tarefas em cerca de 6 min de relógio da festa, então o relógio nunca decide uma partida (0%).

## Sensibilidade ao ritmo das pessoas

Com os bots 1,5× mais lentos nos puzzles (30, 60 e 90 s), a vitória dos Moradores cai de 20 a 30 pontos em todas as faixas (8 assentos: de 34% para 13%; 10 assentos: de 76% para 49%). A duração também sobe (5 assentos: 8,9 min, dentro da meta).

**O tempo real das pessoas nos puzzles pesa mais do que qualquer valor que testamos.** E esse tempo ainda é hipótese: o relatório da Etapa 3 já indicava o Sudoku acima da meta.

## Recomendações por ponto em aberto

1. **Medir o tempo real dos puzzles antes de mudar valores (recomendado como primeiro passo).** Jogar o sandbox com pessoas (os puzzles reais já estão lá), anotar o tempo mediano por tipo e nível e rodar a simulação de novo com esses tempos (`--skill '{"solveMs": ...}'`). Custa pouco e evita calibrar em cima de uma hipótese.
2. **Número de Traquinas e descanso do susto (decisão do dono do projeto).** Com os dados de hoje, a meta só fica ao alcance de cada faixa com um valor **por número de assentos**. A proposta é um descanso do susto por número de assentos (`scare.cooldownMsByPlayers`), com o número de Traquinas por faixa como já existe. Isso pede uma mudança pequena no motor (ler o valor por número de assentos), por isso não foi feita. Mesmo com ela, 6 assentos precisa de outro ajuste (com 1 Traquinas os Moradores vencem demais; com 2, de menos). Alternativa: aceitar que salas pequenas favoreçam os Moradores e confirmar com pessoas.
3. **Pontos por nível (1/2/3):** manter. Com os tempos-meta, a mediana por tarefa foi de 22, 42 e 62 s (cerca de 1 ponto a cada 20 s), coerente com a regra. Como 100% da casa é "todas as tarefas feitas", os pontos não mudam quem vence; só mudam a barra. Rever com os tempos reais.
4. **Custo da dica (1ª grátis, depois 10 s):** sem dado novo. Os bots não pedem dica. Manter até o teste com pessoas.
5. **Duração da festa (10, 12 ou 15 min):** manter. Com os tempos-meta, o relógio nunca decide; com pessoas mais lentas pode passar a decidir. A meta de duração (8 a 14 min) é cumprida de 6 a 12 assentos. Com 5 assentos, os bots acabam em 7 min, porque fazem tudo no tempo-meta.
6. **Sombra faz as próprias tarefas (ponto 24):** as sombras fazem de 21% a 29% dos pontos da casa. É uma vantagem grande para os Moradores. Se o teste com pessoas mostrar Moradores fortes demais em salas pequenas, a alternativa já prevista (tarefa da sombra vale menos) é a candidata natural.
7. **Encontros a sós:** não são raros (11 a 38 por partida no primeiro terço da festa, 2 a 9 no segundo). O último terço não chega, porque a partida acaba antes. O mapa não precisa de ajuste.
8. **Reunião e frases prontas:** com os bots calados, a vitória muda pouco (até 7 pontos, mais com 11 e 12 assentos). O voto mecânico tira um Traquinas de 0 a 0,3 vez por partida. A força da reunião vem da conversa entre pessoas, que a simulação não mede.
9. **Pane:** os bots perdem a Pane em 0% a 2% das partidas (eles se dividem entre as válvulas pela ordem dos assentos). Com pessoas, a coordenação por voz decide; vale observar no teste.
10. **Sino:** os bots só tocam o sino quando **viram** um susto e o culpado continua na partida (raro), e por isso quase nunca tocam. Pessoas devem tocar mais. Não há meta para o sino.

## Checagem na CI

`simulate:check` roda 200 partidas de 5 a 8 assentos a cada envio e quebra o build se uma meta sair do intervalo (com margem de 2 desvios-padrão na taxa de vitória). As diferenças já explicadas aqui (vitória dos Moradores de 5 a 8 assentos e duração de 5 a 8, esta desde o chat de 60 s) estão em `ci.knownGaps` (`packages/content/src/data/sim-targets.json`). Elas aparecem na saída, mas não quebram o build. Quando a calibração for aprovada, a lista diminui.
