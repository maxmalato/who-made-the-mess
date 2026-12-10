<p align="center"><img src="docs/brand/png/lockup-2000.png" alt="Quem Bagunçou?" width="420"></p>

# Quem Bagunçou? (`who-made-the-mess`)

🇧🇷 Português · [🇬🇧 English](README.en.md)

Jogo de **dedução social em tempo real** para o navegador, tema **A Mansão**. De 5 a 12 assentos (pessoas ou bots), para todas as idades (8+).

> **Situação:** Etapa 3 (puzzles) concluída: os 8 tipos de puzzle em 3 níveis estão prontos, com dica sob medida, e já dá para jogá-los no sandbox de desenvolvimento, sozinho ou com pessoas na mesma Wi-Fi (veja [`docs/feel-prototype.md`](docs/feel-prototype.md)). Relatório de dificuldade em [`docs/puzzle-report.md`](docs/puzzle-report.md). Etapa 4 (bots e simulação) concluída: relatório da simulação em [`docs/sim-report.md`](docs/sim-report.md), cenários de calibração em [`docs/sim-calibration.md`](docs/sim-calibration.md) e análise em [`docs/sim-analysis.md`](docs/sim-analysis.md). Etapa 5 (telas da mesa e do celular, em sandbox) concluída: todas as telas, inclusive as que faltavam nos mockups, podem ser vistas na galeria de telas (`#/screens`). Etapa 6 (servidor e salas) concluída: o jogo já roda online (localmente, com `wrangler dev`), com salas por código e QR, só com celulares ou com mesa, reconexão e bot que assume quem cai; ainda não está publicado. Etapa 7 (mesa na TV, PWA e aparelhos) concluída: o app roda em navegadores de Smart TV a partir do Chromium 69, com endereço curto da sala, mapa da casa na mesa e no celular, tela acesa na partida, PWA, nome digitado no lobby, botão "Como jogar" e "Jogar de novo" no fim, e passou no teste em aparelhos reais ([`docs/device-test.md`](docs/device-test.md)). Etapa 8 (acabamento) concluída: fichas finais das 12 pessoas, ícone maskable do PWA, sons originais com botão para desligar, revisão de acessibilidade ([`docs/accessibility.md`](docs/accessibility.md)) e medição de desempenho em aparelho modesto ([`docs/performance.md`](docs/performance.md)). Etapa 9 (partidas reais e publicação) em andamento: publicação pelo GitHub Actions, à mão e só a partir da `main`, com checagem de CPU na Cloudflare ([`docs/deploy.md`](docs/deploy.md); veja o [roadmap](docs/ROADMAP.md)). O nome "Quem Bagunçou?" e o logo foram **aprovados**. A consulta ao INPI e a revisão jurídica foram **adiadas** pelo dono do projeto e continuam pendentes.

## Como é o jogo

Todos estão em uma mansão de **9 salas**. Cada pessoa anda de sala em sala (cerca de 2 segundos por porta) e **só vê quem está na mesma sala**.

- **Moradores** arrumam a casa: resolvem **puzzles** nas estações das salas (8 tipos, 3 níveis; o nível é da **sala**) para encher a barra **Casa arrumada**. Quando precisam, pedem uma **dica sob medida**.
- **Traquinas** se conhecem. Dão **sustos** a sós em Moradores, fazem **travessuras** (Apagão, Porta trancada, Pane) e fingem tarefas, tentando não ser descobertos.
- Quem **acha uma sombra** ou toca o **sino do Hall** abre uma **reunião**: chat com tempo determinado e depois votação.
- **Moradores vencem** com a casa 100% arrumada ou eliminando todos os Traquinas. **Traquinas vencem** se igualarem os Moradores em número, se a Pane não for consertada ou se o relógio da festa zerar com a casa incompleta.
- Papéis especiais opcionais: Vigia, Zeladora e Escorregadio.

Dois modos de jogar: **só celulares** (cada celular é a sala da pessoa, com 4 abas: Sala · Tarefas · Casa · Mapa) ou **mesa + celulares** (uma TV, tablet ou notebook mostra só informação pública, com o mapa da casa, mas nunca as posições). Sons curtos avisam a travessura, a reunião e o fim da partida (só o que é de todos), e dá para desligar.

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [`CLAUDE.md`](CLAUDE.md) | Instruções para o Claude Code neste repositório |
| [`docs/who-made-the-mess-rules.md`](docs/who-made-the-mess-rules.md) | Regras do jogo e registro de decisões |
| [`docs/who-made-the-mess-tech-spec.md`](docs/who-made-the-mess-tech-spec.md) | Especificação técnica |
| [`docs/who-made-the-mess-viabilidade.md`](docs/who-made-the-mess-viabilidade.md) | Viabilidade, pesquisa e hospedagem gratuita |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Etapas, situação e critério de "pronto" |
| [`docs/feel-prototype.md`](docs/feel-prototype.md) | Como jogar o protótipo de sensação e o que avaliar |
| [`docs/device-test.md`](docs/device-test.md) | Roteiro de teste em aparelhos reais (Smart TV, notebook, tablet, iPhone, Android) |
| [`docs/accessibility.md`](docs/accessibility.md) | Revisão de acessibilidade (o que foi conferido e como) |
| [`docs/performance.md`](docs/performance.md) | Desempenho em aparelho modesto (método e resultados) |
| [`docs/deploy.md`](docs/deploy.md) | Publicação na Cloudflare e checagem de CPU (passo a passo) |
| [`docs/mockups/`](docs/mockups/LEIA-ME.md) | Mockups (PNG, PDF e código-fonte) e diferenças em relação às regras |
| [`docs/brand/`](docs/brand/LEIA-ME.md) | Logo (SVG e PNG), favicon e ícones do PWA, inclusive o maskable |

## Stack (confirmada em 09/12/2026)

TypeScript 6 estrito, Svelte 5, Vite 8 com PWA (`vite-plugin-pwa`), monorepo pnpm 11, Vitest 4, fast-check, Playwright, axe-core, ESLint e Prettier, Zod 4 (dados), Cloudflare Workers + Durable Objects (plano gratuito no início). Motor de regras puro, com **relógio injetado** e sem `Math.random`. Detalhes e motivos das versões em [`CLAUDE.md`](CLAUDE.md).

## Estrutura

```
apps/web          PWA (mesa, celular com abas, sandbox de desenvolvimento)
apps/server       Worker + Durable Object (uma sala por objeto)
packages/engine   regras puras e relógio injetado
packages/puzzles  8 tipos × 3 níveis (gerador, solucionador, dicas)
packages/content  mapa e regras em JSON (validados com Zod), textos PT-BR e EN (appName)
packages/protocol mensagens cliente/servidor
packages/kit      salas, assentos, reconexão (agnóstico de jogo)
packages/bots     políticas de bot sobre SeatView (versão simples no protótipo)
packages/sim      simulação em lote e relatórios
```

## Como rodar

Requisitos: Node 24 (ou 22.12+) e pnpm 11.

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm e2e
pnpm --filter @who-made-the-mess/web dev
pnpm --filter @who-made-the-mess/sim puzzle:report   # relatório de dificuldade (fora do pnpm test)
pnpm --filter @who-made-the-mess/sim simulate        # simulação em lote com bots (fora do pnpm test)
pnpm --filter @who-made-the-mess/sim simulate:check  # versão reduzida da simulação (roda na CI)
```

Os scripts da simulação rodam TypeScript direto no Node: precisam do Node 22.18 ou mais novo (o 24 do CI serve).

Ferramentas de desenvolvimento (só no `vite dev`, fora do build):

- Galeria de telas: `pnpm --filter @who-made-the-mess/web dev` e abra `http://localhost:5173/#/screens` (cada tela do jogo com um estado real do motor, em PT-BR e inglês, no celular, no tablet deitado e na mesa).
- Sozinho: `pnpm --filter @who-made-the-mess/web dev` e abra `http://localhost:5173/#/sandbox` (mesa e todos os celulares lado a lado, com bots, pausa e velocidade).
- Com pessoas na mesma Wi-Fi: `pnpm --filter @who-made-the-mess/web dev:lan`; a mesa abre `#/host` e cada celular abre `#/play`. Use só em rede de confiança. Detalhes em [`docs/feel-prototype.md`](docs/feel-prototype.md).

Servidor (Etapa 6), sem publicar nada:

- Jogo online completo, localmente: `pnpm --filter @who-made-the-mess/web build` e depois `pnpm --filter @who-made-the-mess/server dev` (o `wrangler dev` serve o app e as salas em `http://localhost:8787`).
- Telas com recarga rápida e o servidor local: rode o `wrangler dev` acima e, em outro terminal, `pnpm --filter @who-made-the-mess/web dev`; o Vite repassa `/api` para `http://localhost:8787` (ou para `WORKER_URL`, veja `.env.example`).
- Aparelhos reais na mesma Wi-Fi: `pnpm --filter @who-made-the-mess/web build` e `pnpm --filter @who-made-the-mess/server dev:lan`; a TV abre `http://IP-DO-COMPUTADOR:8787` (roteiro em [`docs/device-test.md`](docs/device-test.md)).
- E2E online: `pnpm e2e` inclui o projeto `online`, que sobe o `wrangler dev` na porta 8788 e joga partidas com vários navegadores (só celulares, mesa com queda e volta, 12 conexões).
- Publicar: fluxo manual "Publicar" no GitHub Actions, só a partir da `main`, com as credenciais da Cloudflare nos segredos do ambiente `production` (nunca no repositório). A CI comum só roda `wrangler deploy --dry-run`. Passo a passo em [`docs/deploy.md`](docs/deploy.md).

## Como contribuir (fluxo do projeto)

- Branches `develop/nome-da-tarefa`; a `main` é a versão publicada.
- Commits em PT-BR no imperativo; tags criadas manualmente pelo dono do projeto.
- Nomes de código em inglês; documentos em PT-BR; interface em PT-BR e inglês.

## Privacidade

Sem conta, sem anúncios, sem rastreadores e sem analytics. Cada pessoa digita o nome ou apelido no lobby (conferido no servidor, com filtro de palavrões; some com a sala). O chat existe só na reunião e não é gravado. A revisão jurídica (LGPD e ECA Digital) foi adiada e continua pendente; com crianças, use o chat "Só frases prontas".

## Licença

A definir pelo dono do projeto.
