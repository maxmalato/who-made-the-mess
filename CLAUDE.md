# CLAUDE.md

Instruções para o Claude Code neste repositório. Leia antes de qualquer tarefa. Segue o padrão do `five-weave`, do `village-flood`, do `senhorio-web` e do `magnifier-cases`.

## O projeto

Quem Bagunçou? (`who-made-the-mess`), tema **A Mansão**: jogo de **dedução social em tempo real** para o navegador, de 5 a 12 assentos (pessoas ou bots). Todos estão em uma mansão de **9 salas** e andam de sala em sala (cerca de 2 s por porta), vendo só quem está na própria sala. **Moradores** arrumam a casa resolvendo **puzzles** (8 tipos × 3 níveis, nível definido pela **sala**) para encher a barra "Casa arrumada"; **Traquinas** (que se conhecem) dão **sustos** a sós, usam **travessuras** (Apagão, Porta trancada, Pane) e tentam não ser descobertos. Quem acha uma sombra ou toca o sino no Hall abre uma **reunião** (chat com tempo + votação). Modo **só celulares** ou **mesa + celulares** (TV opcional, mostra só informação pública). Roda em celular, tablet, desktop e Smart TV (só a mesa), como PWA. Todas as idades (8+).

- Regras: `docs/who-made-the-mess-rules.md`.
- Especificação técnica: `docs/who-made-the-mess-tech-spec.md`.
- Viabilidade e pesquisa: `docs/who-made-the-mess-viabilidade.md`.
- Situação das etapas: `docs/ROADMAP.md`. Confira antes de começar e atualize ao começar ou fechar uma etapa.
- Mockups: `docs/mockups/` (leia `LEIA-ME.md`, que lista as diferenças entre os mockups e as regras e as telas que faltam).
- Marca: `docs/brand/` (logo aprovado, em SVG e PNG; leia `LEIA-ME.md`).
- Decisões: seção "Registro de decisões" no fim de `docs/who-made-the-mess-rules.md`. Decisão nova entra no topo, com data e motivo.

Ordem de leitura: regras, especificação técnica, roadmap.

## Valores e regras ainda em teste

Todo valor marcado **(inicial)** e toda regra marcada **(a testar)** nos documentos é hipótese e **pode mudar**. Por isso:

- Nenhum desses valores fica fixo no código. Pontos por nível, tempos, descansos, número de Traquinas, duração e limites ficam em dados validados por schema (spec, seção 7).
- Antes de mudar um valor, rode a simulação (ou o protótipo de sensação) e registre o resultado. Mudança de valor é mudança em dados, não em código.
- Se um documento estiver ambíguo ou duas regras se contradisserem, **não invente**: pergunte ao dono do projeto ou registre em "Pontos em aberto" (regras, seção 18).
- **Fora da v1:** contas, ranking, movimento 2D contínuo, voz no app, chat fora da reunião, vários mapas, mais papéis especiais, "ajuda de colega", tarefa Xadrez, compras e anúncios. Não escreva esse código nem reserve campos no estado.
- **Sem API externa de puzzle:** os puzzles são gerados por nós (chaves, limites comerciais, resposta exposta e disponibilidade são riscos). Nada de pedir puzzle a serviço de terceiros.
- **Sala:** código sempre com **6 caracteres**; a tela da mesa (quando existe) **sempre** mostra o código e um QR. Não há senha separada.
- **Nível é da sala, não da pessoa.** Não existe nível de jogador na interface nem no estado.

## Idioma

| Item | Idioma |
| --- | --- |
| Pastas, arquivos, nomes no código, ações, eventos, chaves do JSON, branches | Inglês |
| Documentos em `docs/`, comentários no código | PT-BR |
| Textos do jogo (interface) | PT-BR e inglês (i18n desde o início) |
| README | **Duas versões, obrigatórias:** `README.md` (PT-BR) e `README.en.md` (inglês), com link de uma para a outra e conteúdo equivalente. Mantenha as duas atualizadas a cada etapa. Mudou uma, mude a outra na mesma tarefa. |
| Mensagens de commit | PT-BR no imperativo ("Adiciona sorteio de tarefas") |

O nome público "Quem Bagunçou?" e o logo foram **aprovados pelo dono do projeto** (10/12/2026), mas ainda dependem de consulta ao INPI e de revisão jurídica antes da publicação. Mantenha-o em uma única constante de i18n (`appName`) e nunca o espalhe pelo código. O nome de código é `who-made-the-mess`.

**Vocabulário em inglês (use nos nomes de código):** Morador `resident`; Traquinas `trickster`; sombra `shade`; achado `finding`; reunião `meeting`; sino `bell`; travessura `prank`; apagão `blackout`; porta trancada `doorLock`; pane `breakdown`; fusíveis `fuses`; válvula `valve`; quadro de presença `presenceBoard`; tarefa de fachada `decoyTask`; dica `hint`; casa arrumada `houseProgress`; festa `party` / `partyClock`; susto `scare`; Vigia `watcher`; Zeladora `caretaker`; Escorregadio `sneaky`. Salas: `attic`, `library`, `guestRoom`, `kitchen`, `hall`, `diningRoom`, `basement`, `conservatory`, `garage`. Glossário completo nas regras, seção 17.

Respostas ao dono do projeto em PT-BR.

## Arquitetura (resumo da spec)

Arquitetura limpa: dependências apontam para dentro (UI e servidor dependem do motor; o motor não depende de ninguém).

- `packages/engine`: motor de regras em TypeScript puro. **Tempo real com relógio injetado:** `transition(state, action, ctx{now})` é pura e devolve `{ ok, state, events, reason }`; `advance(state, now)` aplica prazos vencidos em ordem; `nextDeadline(state)` diz quando acordar. **Nunca** `Date.now()` nem `Math.random()` no motor (PRNG com semente). Sem APIs de navegador ou da Cloudflare, sem I/O.
- `packages/puzzles`: 8 tipos × 3 níveis, puros e com semente: `generate`, `initial`, `apply`, `isSolved`, `verify`, `hint`, `progress`. Sempre resolvíveis por construção.
- `packages/content`: mapa, estações, textos PT-BR e EN, frases prontas, listas de apelidos (bots), de palavras e de palavras bloqueadas, e a conferência do nome digitado.
- `packages/protocol`: tipos das mensagens cliente/servidor.
- `packages/kit`: salas, assentos, reconexão, limites e modo mesa, **agnóstico de jogo** (só conhece `GameDefinition`).
- `packages/bots`: `botMove`, funções puras **só sobre `SeatView`**. Bot é régua de equilíbrio mecânico; não simula conversa.
- `packages/sim`: simulação em lote e relatório de dificuldade dos puzzles (fora do `pnpm test`).
- `apps/web`: Svelte 5 + Vite + PWA. Só desenha a visão, envia ações e anima eventos. Nunca calcula regra. Inclui o **sandbox de desenvolvimento** (mesa + vários celulares ligados ao mesmo motor em memória, com relógio acelerável).
- `apps/server`: Cloudflare Worker + um Durable Object por sala (SQLite, hibernação de WebSocket, **alarmes** a partir de `nextDeadline`). Roda o mesmo motor, valida quem envia cada ação e **só envia `viewFor`**.
- Interface em HTML + SVG, sem engine 3D e sem canvas.

## Comandos

```bash
pnpm install
pnpm lint          # ESLint + Prettier (--check)
pnpm format        # Prettier (--write)
pnpm typecheck     # tsc em cada pacote, svelte-check no web, wrangler types + tsc no server
pnpm test          # Vitest em todos os pacotes
pnpm build         # vite build (web) e wrangler deploy --dry-run (server, sem publicar)
pnpm e2e           # Playwright no web (celular e mesa), com axe-core
pnpm --filter @who-made-the-mess/web dev      # app web em desenvolvimento (sandbox em #/sandbox)
pnpm --filter @who-made-the-mess/web dev:lan  # protótipo em rede local: mesa em #/host, celulares em #/play
pnpm --filter @who-made-the-mess/server dev   # Worker local (wrangler dev), serve o build do web em http://localhost:8787
pnpm --filter @who-made-the-mess/server dev:lan  # o mesmo, aberto na rede local (aparelhos reais: docs/device-test.md)
```

Pacotes: `@who-made-the-mess/engine`, `puzzles`, `content`, `protocol`, `kit`, `bots`, `sim`, `web` e `server`. Scripts da simulação, fora do `pnpm test`: `pnpm --filter @who-made-the-mess/sim puzzle:report [sementes]` (relatório de dificuldade dos puzzles, grava `docs/puzzle-report.md`; Etapa 3) `simulate [--games N] [--players 5-12] [--rules '{...}'] [--skill '{...}']` (simulação em lote, grava `docs/sim-report.md`; com `--rules` ou `--skill`, só mostra a tabela), `calibration` (cenários de calibração, grava `docs/sim-calibration.md`) e `simulate:check` (versão reduzida, roda na CI; Etapa 4). Metas da simulação em `packages/content/src/data/sim-targets.json`.

E2E local: se o ambiente já tiver um Chromium e não puder baixar navegadores, defina `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` (veja `.env.example`). No CI, o Playwright baixa o próprio Chromium.

## Stack (confirmada em 09/12/2026)

| Item | Versão | Observação |
| --- | --- | --- |
| Node | 24 LTS no CI (`.nvmrc`), `>=22.12` local | |
| pnpm | 11 (`packageManager`) | Versões únicas em `catalog:` no `pnpm-workspace.yaml`. O pnpm 11 recusa versões publicadas há menos de 1 dia (`minimumReleaseAge`): **não** adicione exceções; use a versão anterior. Scripts de instalação só para os pacotes em `allowBuilds`. |
| TypeScript | 6.0 | A 7.x ainda não é aceita pelo typescript-eslint e pelo svelte-check. Rever quando forem compatíveis. |
| Vitest | 4.1 | Testes do Worker com `@cloudflare/vitest-plugin` (substituto oficial do `@cloudflare/vitest-pool-workers`, descontinuado), que roda no workerd. Rever a 5.x quando o plugin aceitar. |
| Svelte 5, Vite 8, vite-plugin-pwa 2 | | SPA sem SvelteKit. Build com alvo `es2017` (Smart TV). |
| fast-check 4, Playwright, @axe-core/playwright | | |
| ESLint 10 (flat config, typescript-eslint `strict`, eslint-plugin-svelte), Prettier 3 | | |
| Zod 4 | | Dependência de produção, só em `packages/content` (aprovada em 09/12/2026). O motor não tem dependências. |
| @fontsource/fredoka e @fontsource/nunito 5 | | Dependências de produção do `apps/web` (aprovadas em 09/12/2026): só os pesos usados (Fredoka 600 e 700; Nunito 400, 700 e 800), só o alfabeto latino. O QR usa gerador próprio (`apps/web/src/lib/qr.ts`), sem dependência. |
| wrangler 4 | | Durable Object `Room` com SQLite. Tipos gerados por `wrangler types` (arquivo ignorado no Git). |

Convenções do código:

- Imports relativos com extensão `.ts` explícita e `erasableSyntaxOnly` (sem `enum` nem `namespace`): os pacotes puros rodam direto no Node, sem etapa de build.
- Pacotes internos exportam o código-fonte (`"exports": { ".": "./src/index.ts" }`).
- O ESLint proíbe `Date`, `Math.random`, `performance.now`, temporizadores, `fetch` e APIs de navegador em `engine`, `puzzles`, `bots` e `content`.
- O nome público vem só de `appName` (`packages/content/src/i18n/app-name.ts`); o `index.html` e o manifesto do PWA o recebem no build.
- Dados do jogo em `packages/content/src/data/*.json`, validados por `rulesDataSchema` e `mansionMapSchema`. Os testes do motor leem os mesmos JSON por caminho relativo (sem dependência entre os pacotes).
- O motor expõe `newGame`, `transition(state, seat, action, ctx)`, `advance`, `nextDeadline`, `viewFor` e `eventsFor`; o estado guarda `now`. O motor **não depende** de `puzzles`: recebe os 8 tipos em `ctx.puzzles` (`createPuzzleRegistry({ words: wordList })`). Os testes do motor usam puzzles de teste (`test/support/puzzles.ts`).
- Cada tipo de puzzle tem um **solucionador público** (`solve(view, state)`, só com o que o celular vê), usado pelos bots, e `local` para jogar no celular sem a instância. A instância (com o segredo do Cofre e das Palavras) só existe no servidor.
- Ações do GitHub fixadas por hash de commit; a CI tem permissão só de leitura e não publica. A publicação é o fluxo manual "Publicar" (`.github/workflows/deploy.yml`), que só roda a partir da `main` e só recebe os segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` do ambiente `production` do GitHub. A checagem de CPU na Cloudflare é o fluxo manual `cpu-check.yml`. Passo a passo em `docs/deploy.md`. Nunca peça nem mostre esses valores no chat.

## Regras de trabalho

- **Siga a documentação oficial** de cada tecnologia (Svelte 5, Vite, vite-plugin-pwa, Cloudflare Workers/Durable Objects, Vitest, Playwright). Evite soluções obsoletas ou depreciadas.
- **Stack confirmada** em 09/12/2026 (seção "Stack"). Mudança de ferramenta ou de versão principal passa pelo dono do projeto.
- **Testes obrigatórios.** Toda mudança no motor ou nos puzzles vem com teste (Vitest). Propriedades com fast-check (`transition` e `advance` nunca mutam a entrada, replay determinístico com relógio falso, `earned ≤ total` e nunca diminui, cada Morador com 2 + 2 + 2 tarefas em 6 estações diferentes, ninguém vê alguém de outra sala, prazo nunca aplicado duas vezes, puzzle sempre resolvível, `viewFor` nunca vaza). Rode `pnpm lint`, `pnpm typecheck` e `pnpm test` antes de cada commit. Etapa com teste falhando não fecha.
- **"Como jogar" acompanha as regras.** A janela "Como jogar" (`apps/web/src/lib/how-to-play.ts` e os textos `how.*` em PT-BR e EN) explica as regras em leitura fácil e lê os números dos dados (`rules.json`, `mansion.json`). Mudou uma regra, um papel, uma travessura ou o que cada tela mostra? Atualize os textos `how.*` (e o teste `apps/web/test/how-to-play.test.ts`) na mesma tarefa. Mudou só um valor nos dados? O texto muda sozinho.
- **Motor primeiro, protótipo de sensação depois, telas por último.** A Etapa 2 (protótipo de sensação) é um **portão do dono do projeto**: não comece puzzles, simulação nem telas finais antes da aprovação. Os números abertos são calibrados ali e na simulação, quando mudar custa pouco.
- **Branches:** a `main` é a versão publicada. Nunca commite direto na `main`. Toda tarefa nova começa numa branch criada a partir da `main` atualizada, com o nome `develop/nome-da-tarefa` (minúsculas e hífens, em inglês). Envie a branch para o GitHub, onde o CI roda os testes sem publicar. O dono do projeto testa e faz o merge; não faça merge nem abra pull request sem pedido.
- **Commits pequenos** por funcionalidade, em PT-BR no imperativo; uma tag por etapa (ver roadmap).
- **Tags e releases são criadas manualmente pelo dono do projeto.** Ao fechar uma etapa, avise e passe o passo a passo: nome da tag, commit (hash curto), título e descrição sugeridos, e o caminho no GitHub (Releases → Draft a new release).
- **Dois computadores:** o GitHub é a única fonte da verdade. No início da sessão, confira se a cópia local está atualizada (`git pull`); ao terminar, deixe tudo commitado e enviado.
- **Dependências:** só bibliotecas conhecidas e mantidas; ferramentas de teste e build como dependências de desenvolvimento. Peça aprovação antes de adicionar dependência de produção nova (inclusive o validador de schema e o gerador de QR).
- **Originalidade (regra de ouro de propriedade intelectual):** nome, logo, arte, textos, sons, puzzles e o mapa são originais. **Não use** os nomes, papéis, arte ou textos de Among Us (Impostor, Crewmate, Emergency Meeting, "sus", astronauta/feijão), Goose Goose Duck (papéis Goose/Duck), Project Winter e First Class Trouble. Evite "assombrada" e "fantasma" e qualquer visual ou nome de Luigi's Mansion, Haunted Mansion e Clue/Cluedo. Há um jogo de tabuleiro chamado "Arraial" (2018): não use esse nome. As inspirações servem só como ideias de mecânica.

## Informação escondida (regra de ouro deste jogo)

- Em tempo real, **posição, papel, tarefas, descansos e a semente de cada pessoa são privados**. A **mesa** só vê `TableView` (público: relógio, barra da casa, alarmes, quem está na partida, avisos, reunião) e **nunca mostra posições**. Cada **celular** só vê `SeatView` com a **própria** sala e as pessoas que estão **nela** (e "alguém" para Moradores durante o Apagão). Os bots só veem o `SeatView` do próprio assento.
- Parceiros Traquinas se conhecem; isso é a única exceção.
- A eliminação de quem levou um susto **não é pública** até alguém achar a sombra; nenhuma visão pode revelá-la antes disso.
- O **segredo** do Cofre e das Palavras **nunca** sai do servidor; cada tentativa é verificada lá. Os demais puzzles são conferidos pelo servidor com `verify` sobre o estado final.
- Eventos são filtrados por destinatário (a mesma regra de visibilidade de `viewFor`).
- **Som só para eventos públicos** (travessura, reunião, fim; `apps/web/src/lib/sound.ts`). Som de tarefa, dica ou susto no celular seria ouvido por quem está perto e contaria algo privado.
- Nenhum log, erro, evento de telemetria ou mensagem de teste pode conter papel, posição, tarefas, descansos, semente, segredo de puzzle ou **texto do chat**. O teste de vazamento (spec, seção 12) é obrigatório, roda no motor e no servidor e **nos dois modos (mesa e só celulares)**.

## Segurança e privacidade

- Nenhum segredo no repositório (chaves, tokens, senhas, IDs de conta da Cloudflare). Credenciais só no painel da Cloudflare, no `wrangler secret` ou nos segredos do GitHub Actions. Mantenha um `.env.example` só com valores fictícios.
- O servidor é a única fonte da verdade: valida quem pode agir e toda ação antes de aplicar. O cliente nunca é confiável (inclusive a telemetria de dica: no máximo piora a própria ajuda).
- Token de assento (e de mesa) guardado apenas como hash (SHA-256). Limite de mensagens por conexão calibrado para **tempo real** (mais alto que o dos jogos em turnos) e limite de tentativas de entrada em sala. Sala expira em 12 h.
- **Chat da reunião:** efêmero (não é gravado nem logado), texto puro renderizado sempre como texto (nunca HTML), 120 caracteres, 1 mensagem por 1,5 s, identidade vinda do servidor, modos livre / só frases prontas / desligado, lista de palavras (melhor esforço), anfitrião pode silenciar. **Chat livre com menores exige revisão jurídica** (LGPD art. 14, ECA Digital) antes da publicação.
- Princípio do menor privilégio em permissões, tokens e acessos.
- Sem conta, sem compras, sem anúncios, sem rastreadores, sem analytics (LGPD). A pessoa digita o nome ou apelido no lobby (decisão de 10/12/2026): conferido no servidor (`checkName`: tamanho, letras, palavras bloqueadas, repetição), guardado só enquanto a sala existe e **nunca** em logs. Bots usam apelidos gerados por listas. Nada de dado pessoal em logs.
- Exemplos e testes com dados fictícios (nomes sugeridos: Ana, Bruno, Carla, Diego, Elisa, Fábio, Gabi, Hugo; apelidos como "Raposa Atenta"; endereços de exemplo `example.com`).
- LGPD e ECA Digital: o dono do projeto revisa com um advogado antes da publicação. Não afirme conformidade jurídica; registre dúvidas.

## Hospedagem (Cloudflare Workers Free)

Limites conferidos em 08/12/2026 (confirmar de novo antes de publicar): 100.000 requisições/dia, **13.000 GB-s de duração/dia**, só Durable Objects com SQLite, mensagens WebSocket recebidas na razão de 20 para 1, reinício às 00:00 UTC (21:00 em Brasília). **O gargalo é a duração** (estimativa: 80 a 110 partidas por dia; medir na Etapa 6). Mantenha um contador de uso e a mensagem "servidor cheio". O plano pago (cerca de US$ 5/mês, confirmar) é a saída se o jogo crescer.

**Decidido em 09/12/2026:** a publicação será no **plano gratuito**. Na Etapa 6, confira na documentação oficial também o limite de CPU (por requisição, mensagem e alarme) e meça o pior caso de gerar um puzzle no Worker (Encanamento difícil: cerca de 3 ms na máquina de desenvolvimento desde a otimização de 10/12/2026; eram 21 ms). Se não couber, ajuste os dados (`puzzleParams`), não o plano.

## Qualidade e acessibilidade

- Nada depende só de cor: pessoa com forma + cor + letra; alarme com texto + contagem + cor; eliminado com borda tracejada e texto; nível da sala com texto ("Médio · 2 pontos").
- Alvos de toque de pelo menos 44 px (botões principais de 56 a 64 px), contraste mínimo 4,5:1, foco visível, rótulos claros, avisos e alarmes em `aria-live`, `prefers-reduced-motion` respeitado, vibração só onde existir, sempre com alerta visual e só em aviso público (travessura e reunião; nunca no susto). Linguagem de leitura fácil (8 anos). Texto da mesa legível a 3 m.
- axe-core em todas as telas. Alvos de toque do celular conferidos no E2E (`e2e/dev/screens.spec.ts`).
- Revisão de acessibilidade em `docs/accessibility.md` e medição de desempenho em aparelho modesto (processador 4x e 6x mais lento, rede Slow 4G) em `docs/performance.md`. Repita as duas antes de publicar e depois de mudanças grandes nas telas.
- A tela da mesa só aparece quando `Math.min(screen.width, screen.height) >= 600` (tela física) **e** o aparelho não se declara celular (`navigator.userAgentData.mobile` ou "Mobi" no user agent): celular nunca vê a mesa, em pé ou deitado (`apps/web/src/lib/table.ts`). Teste em aparelho real: iPhone e Android (Wake Lock, tela apagando, reconexão, teclado do chat), tablet, notebook e **navegador de Smart TV** antes de fechar a etapa de mesa.
- **Navegadores de Smart TV são antigos** (alvo mínimo: Chromium 69, spec, seção 2): desenhe peças em SVG e não use `gap` em flexbox, `inset`, `aspect-ratio`, `:is()`/`:where()`/`:has()`, `min()`/`max()`/`clamp()` nem `clip-path` para desenhar peças. Os mockups usam esses recursos por rapidez; a implementação não deve copiá-los. O build confere isso (`apps/web/scripts/check-legacy.mjs`) e o `:where()` que o Svelte 5 gera é reescrito por um plugin PostCSS. API de navegador nova no código do app precisa de polyfill em `apps/web/src/lib/legacy.ts` ou de checagem antes de usar.
