# Desempenho em aparelho modesto (Etapa 8)

Medição feita em 10/12/2026, na branch `develop/polish`. Os números são de emulação, não de aparelho real.

## Como foi medido

- O servidor rodou local (`wrangler dev`), com o build de produção do app. É o mesmo Worker e o mesmo Durable Object da produção.
- O navegador foi o Chromium com Playwright, desacelerado pelo protocolo de depuração (CDP):
  - processador 4 e 6 vezes mais lento (`Emulation.setCPUThrottlingRate`). 4x é o que o Lighthouse usa para um celular médio. 6x fica perto de um celular de entrada ou de uma Smart TV;
  - rede "Slow 4G" do Lighthouse no carregamento: 150 ms de ida e volta, 1,6 Mbps de descida.
- Partida com 12 assentos (o máximo): 3 pessoas e 9 bots. Só o aparelho medido foi desacelerado.
- Métricas do navegador:
  - tarefas longas (`longtask`, mais de 50 ms);
  - quadros (`requestAnimationFrame`);
  - resposta ao toque (Event Timing, do toque até a tela mudar);
  - FCP e LCP no carregamento.
- O roteiro de medição não fica no repositório. Este documento registra o método para repetir a medição antes de publicar.

## Resultados

### Tamanho do app

| Arquivo | Tamanho | Com gzip |
| --- | --- | --- |
| JavaScript (um arquivo) | 400 KB | 124 KB |
| CSS | 54 KB | 10 KB |
| Fontes (5 pesos, só o alfabeto latino, woff2) | 15 a 16 KB cada | já comprimidas |

A sandbox e a galeria de telas não entram no build de produção.

### Carregamento da tela inicial (celular, Slow 4G)

| Processador | Primeiro desenho (FCP) | Maior desenho (LCP) | Tela pronta (botão "Criar sala") | Tarefas longas |
| --- | --- | --- | --- | --- |
| Normal | 1,1 s | 1,1 s | 1,5 s | nenhuma |
| 6x mais lento | 1,4 s | 1,4 s | 1,9 s | 1 (304 ms, leitura do JavaScript) |
| 6x mais lento, segunda visita (service worker) | | | 0,4 s | |

A meta usual de LCP é abaixo de 2,5 s.

### Partida no celular (12 assentos)

| Processador | Duração | Mensagens recebidas por minuto | Tarefas longas | Quadros acima de 50 ms | Pior resposta ao toque |
| --- | --- | --- | --- | --- | --- |
| 4x mais lento | 25 s | cerca de 260 | nenhuma | 0 | 40 ms |
| 6x mais lento | 25 s | cerca de 270 | 1 (51 ms) | 0 | 64 ms |
| 6x mais lento, com reunião | 40 s | cerca de 470 | nenhuma | 0 | |

Os toques foram trocas de aba (Sala, Tarefas, Casa, Mapa). A meta usual de resposta (INP) é abaixo de 200 ms. A memória do JavaScript ficou entre 10 e 12 MB.

### Mesa (TV) com 12 assentos

Medida com processador 6x mais lento, por 60 s: nenhuma tarefa longa, nenhum quadro acima de 50 ms e 177 elementos na página.

### Toques nos 8 puzzles

Os toques foram medidos com o processador 6x mais lento, na galeria de telas. A galeria roda no `vite dev`, que é mais pesado que o build, e o motor roda no próprio navegador. Por isso esses números são piores que os reais.

| Puzzle | Pior resposta ao toque |
| --- | --- |
| Fios | 56 ms |
| Luzes | 40 ms |
| Deslizante | 32 ms |
| Encanamento | 32 ms |
| Sudoku mini | 24 ms |
| Sequência | abaixo de 16 ms |
| Cofre | 32 ms |
| Palavras | 24 ms |

## Conclusão

Nada pesado apareceu, então nada foi mudado. O app fica abaixo das metas usuais com folga, mesmo com o processador 6x mais lento.

## Fica para o teste em aparelho real (Etapa 9)

- Uma partida inteira em um celular Android de entrada e em uma Smart TV real. A emulação não reproduz GPU fraca, pouca memória nem o navegador antigo da TV.
- Bateria e aquecimento em uma partida de 20 minutos com a tela sempre ligada (Wake Lock).
