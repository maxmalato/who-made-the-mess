# Quem Bagunçou?: roadmap

Segue o formato do roadmap do Trama de Cinco, do Casos da Lupa e do Enchente na Vila: cada etapa termina com testes passando, commit e tag. Uma etapa só começa quando a anterior fechou. Atualize a tabela de situação sempre que uma etapa começar ou fechar.

## Ordem e motivo

Este jogo é em **tempo real**, e o que decide se ele é bom é a **sensação**: o susto a sós, a dúvida na reunião, a corrida da Pane. Isso não se descobre em planilha. Por isso a ordem é: **motor com relógio injetado, depois um protótipo de sensação jogável (feio, mas com as regras reais), depois puzzles, simulação e só então as telas finais.**

Os números abertos (pontos por nível, custo da dica, número de Traquinas, duração da festa, descansos, tempo de caminhada, tempos das travessuras) são calibrados nas Etapas 2, 3 e 4, quando mudar custa pouco. O jogo tem três pontos que merecem cuidado desde o início:

- a **informação escondida em tempo real** (posições, papéis, tarefas e descansos de cada pessoa nunca vazam para outra; a mesa só vê o público);
- o **tempo**: `transition`, `advance` e `nextDeadline` com relógio injetado, nunca `Date.now`;
- o **chat da reunião com crianças** (revisão jurídica antes de publicar).

## Situação

| Etapa | Situação | Tag |
| --- | --- | --- |
| 0 – Fundação | Concluída (09/12/2026) | `v0.1-foundation` |
| 1 – Motor, mapa e relógio | Concluída (09/12/2026) | `v0.2-engine` |
| 2 – Protótipo de sensação (portão do dono) | Concluída (09/12/2026; aprovada pelo dono, sem ajustes de valores) | `v0.3-feel-prototype` |
| 3 – Puzzles | Concluída (09/12/2026; escolhas a testar no ponto em aberto 25 das regras) | `v0.4-puzzles` |
| 4 – Bots e simulação (portão do dono) | Concluída (09/12/2026; aprovada pelo dono; equilíbrio de 5 a 8 assentos no ponto em aberto 26) | `v0.5-sim` |
| 5 – Telas (mesa e celular, em sandbox) | Concluída (09/12/2026; telas aprovadas pelo dono) | `v0.6-ui` |
| 6 – Servidor e salas | Concluída (10/12/2026); teste de CPU na Cloudflare adiado para antes da publicação | `v0.7-server` |
| 7 – Mesa na TV, PWA e aparelhos | Concluída (10/12/2026; teste em aparelhos reais aprovado pelo dono; Wake Lock e instalação do PWA com HTTPS adiados para a publicação de teste) | `v0.8-tv-pwa` |
| 8 – Acabamento | Concluída (10/12/2026; mockup 19, sons, nome e logo aprovados pelo dono; celular vibra só em aviso público, ponto 27 das regras) | `v0.9-polish` |
| 9 – Partidas reais e publicação | Em andamento (10/12/2026; revisão jurídica e INPI adiadas pelo dono, registradas como pendentes) | `v1.0` |

## Etapa 0 – Fundação

Deixa o projeto pronto para receber código.

- Confirmar a stack com o dono do projeto.
- `CLAUDE.md`, `README.md` (PT-BR) e `README.en.md` (inglês) revisados, `docs/` com regras, especificação técnica, viabilidade e este roadmap, `docs/mockups/` (PNG, PDF e código-fonte) e `docs/brand/` (logo provisório).
- Monorepo pnpm com `packages/engine`, `puzzles`, `content`, `protocol`, `kit`, `bots`, `sim` e `apps/web`, `apps/server`, ainda sem lógica de jogo.
- TypeScript estrito, ESLint, Prettier, Vitest, fast-check e Playwright configurados, com um teste mínimo em cada pacote.
- CI no GitHub Actions: instalação, lint, tipos, testes e build.
- A constante `appName` em i18n (o nome público é provisório e depende da consulta ao INPI).
- Logo provisório já existe em `docs/brand/` (casa torta com "?", aprovado em 08/12/2026). Usar o favicon simplificado e os ícones PNG no PWA desde o início; ícone maskable e ajustes finais ficam para a Etapa 8.

**Pronto quando:** CI verde na `main`.

## Etapa 1 – Motor, mapa e relógio

`packages/engine` e `packages/content`, sem I/O. Segue as seções 3, 4, 5 e 7 da especificação.

- Tipos, estado, eventos e visões (`SeatView` e `TableView`) com `viewFor`.
- PRNG com semente (nunca `Math.random`), `newGame`, sorteio de papéis, de especiais, de tarefas (2 + 2 + 2 em 6 estações diferentes) e do tipo de puzzle por estação.
- Mapa de 9 salas, 10 portas e 2 passagens secretas em dados. Puzzle **falso** nesta etapa (a estação conclui por uma ação de teste), para exercitar tarefas e pontos sem implementar os puzzles.
- `transition`, `advance` e `nextDeadline` com relógio injetado: andar (2 s), susto, achado, sino, reunião (abertura, chat, votação, resultado), Apagão, Porta trancada, Pane (duas válvulas), eliminado/sombra, vitória nas cinco condições, deslocamento de relógios durante reuniões.
- Dados validados por schema (`RulesData`, spec seção 7).
- Testes de unidade, propriedades (spec seção 12) e **vazamento** (obrigatório).

**Pronto quando:** testes de unidade, de propriedades e de vazamento passam; mesma semente e mesmas ações com o mesmo relógio geram o mesmo resultado; nenhuma regra ou valor de configuração fica fixo no código.

## Etapa 2 – Protótipo de sensação (portão do dono)

O objetivo é **sentir o jogo antes de investir em telas e puzzles**. Entrega o **sandbox de desenvolvimento** em forma mínima (feio, sem arte final).

- Uma página com a mesa e vários celulares lado a lado, ligados ao **mesmo motor em memória**, com relógio acelerável e pausável.
- Estações com puzzle falso (botão "concluir") e dica fingida; bots muito simples só para completar a sala.
- Todas as regras reais: andar entre salas, ver só a própria sala, susto, achado, sino, reunião com chat e votação, travessuras, Pane, vitória.
- O dono do projeto joga com pessoas de verdade (3 a 5 abas ou aparelhos) e responde: a sensação de susto a sós funciona? 2 s de caminhada é bom? 12 minutos é bom? A reunião de 90 s de chat é bom?

Como jogar e o que avaliar: [`docs/feel-prototype.md`](feel-prototype.md). Além da página do sandbox (`#/sandbox`), o protótipo tem um **modo em rede local** (`#/host` para a mesa e `#/play` para cada celular, com `pnpm --filter @who-made-the-mess/web dev:lan`): o servidor do Vite roda o mesmo motor e manda a cada aparelho só a própria visão, para jogar com pessoas de verdade sem esperar o servidor da Etapa 6. Os bots simples do protótipo ficam em `packages/bots` e evoluem na Etapa 4.

**Pronto quando:** o dono jogou pelo menos 3 partidas e registrou o veredito e os ajustes de valores **(em dados)** nos pontos em aberto das regras. **Portão:** a Etapa 3 só começa depois da aprovação do dono do projeto. Se a sensação não funcionar, o plano B (rodadas simultâneas) é discutido antes de continuar.

## Etapa 3 – Puzzles

`packages/puzzles`. Segue a seção 6 da especificação.

- Interface `PuzzleDef` e os **8 tipos** (Fios, Luzes, Deslizante, Encanamento, Sudoku mini, Sequência, Cofre, Palavras) em **3 níveis**: gerador com semente, estado, `apply`, `isSolved`, `verify`, solucionador e dicas.
- Palavras com lista PT-BR curada e revisada, adequada a crianças.
- Dica sob medida: `chooseHintKind` e os custos (primeira grátis; depois espera de 10 s, sem tirar pontos; decisão de 09/12/2026).
- Ligação com o motor: sorteio por estação (sem repetir tipo na sala, no máximo 2 do mesmo tipo por pessoa), instância por (semente da partida, estação, assento), progresso guardado ao sair, trocar o puzzle (mesmo nível, 15 s).
- Testes (fast-check): sempre resolvível, solucionador resolve, dica nunca piora, Sudoku mini com solução única, Cofre e Palavras sem vazar o segredo.
- Relatório de dificuldade (passos mínimos e tempo estimado por tipo e nível), base para calibrar pontos.

**Pronto quando:** todos os tipos e níveis passam nos testes de propriedades para milhares de sementes; relatório de dificuldade existe; o motor usa os puzzles reais no lugar do falso.

**Feito (09/12/2026):** os 8 tipos × 3 níveis com solucionador público, dicas e testes de propriedades; ligação com o motor (abrir, guardar ao sair, conferir, tentativas com segredo, dica com espera, trocar); bots resolvendo de verdade; sandbox com interface mínima dos 8 tipos; relatório `docs/puzzle-report.md` com 2.000 sementes por tipo e nível, sem falhas (`pnpm --filter @who-made-the-mess/sim puzzle:report`).

## Etapa 4 – Bots e simulação

`packages/bots` e `packages/sim`.

- Políticas de Morador e de Traquinas, só com `SeatView`.
- CLI de simulação em lote: 10.000 partidas por número de pessoas, com sementes fixas.
- Métricas: vitória por tipo (pontos, voto, igualdade, Pane, relógio), duração, reuniões, uso de cada travessura, encontros a sós por fase, tempo mediano por tarefa e nível.
- Relatório em tabela e em JSON versionado. Calibração **só nos dados** (pontos, descansos, tempos, número de Traquinas, duração), nunca no código das regras.
- Uma versão reduzida roda na CI e quebra o build se uma meta (regras, seção 13) sair do intervalo.

**Pronto quando:** o relatório existe e foi apresentado ao dono do projeto, com recomendação para cada ponto aberto das regras (pontos por nível, número de Traquinas, custo da dica, duração). As metas são cumpridas ou a diferença está explicada. **Portão:** a Etapa 5 só começa depois da aprovação do dono do projeto.

**Feito (09/12/2026, aprovada pelo dono do projeto):** bots de régua (memória só do que a própria tela mostrou, testemunha de susto, frases prontas na reunião, voto, sino, divisão nas válvulas, Vigia, fuga do Traquinas, progresso guardado no puzzle); simulação em lote em paralelo (`simulate`), cenários de calibração (`calibration`) e checagem reduzida na CI (`simulate:check`); metas em dados (`sim-targets.json`). Relatório com 10.000 partidas por número de assentos em [`docs/sim-report.md`](sim-report.md), cenários em [`docs/sim-calibration.md`](sim-calibration.md) e análise com recomendações em [`docs/sim-analysis.md`](sim-analysis.md). Reuniões, travessuras e duração (6 a 12 assentos) cumprem as metas; a vitória dos Moradores de 5 a 8 assentos não cumpre, e a diferença está explicada no ponto em aberto 26 das regras (diferenças conhecidas em `ci.knownGaps`). Nenhum valor das regras foi mudado; o caminho da calibração segue no ponto em aberto 26.

## Etapa 5 – Telas (mesa e celular, em sandbox)

`apps/web`, evoluindo o sandbox da Etapa 2.

- Telas fiéis aos mockups em `docs/mockups/`: celular com as 3 abas (Sala · Tarefas · Casa) e alerta fixo no topo; papel em segredo; tarefa-puzzle com dica; painel do Traquinas; eliminado; reunião com chat; votação; resultado; Vigia espiando; mesa (casa em jogo, reunião, resultado). **Telas que faltam nos mockups** (lista em `docs/mockups/LEIA-ME.md`) são desenhadas aqui e aprovadas.
- Os 8 tipos de puzzle com interface própria (toque, arrastar, teclado), `PuzzleHost` e `HintPanel`.
- Peças em SVG: fichas de pessoa (forma + cor + letra), ícones, portas (spec, seção 11.1).
- Confirmações, avisos (bot assumiu, pessoa voltou), alertas com texto + contagem + cor, vibração opcional.
- i18n PT-BR e EN. Acessibilidade (`aria-live`, `prefers-reduced-motion`, nada depende só de cor).

**Pronto quando:** uma partida completa no sandbox (5 a 12 assentos, com bots), de ponta a ponta, sem erro; axe-core sem violações graves; E2E do fluxo básico (tarefa com dica, susto, achado, reunião, votação, Pane).

**Feito (09/12/2026, telas aprovadas pelo dono do projeto):** telas do celular (abas Sala, Tarefas e Casa com alerta fixo no topo; papel em segredo com "segure para ver"; painel do Traquinas; tarefa de fachada; consertos de fusíveis e válvula; quadro de presença; Vigia espiando; sombra; reunião com chat livre, só frases prontas, desligado e somente leitura; votação; resultado; fim), da mesa (casa em jogo, reunião, votação, resultado e fim, em palco de 1280×720 sem os recursos de CSS que Smart TVs antigas não têm) e dos lobbies (mesa com código e espaço do QR, celular do anfitrião e de convidado, entrar com código, servidor cheio). Os 8 puzzles com `PuzzleHost` e `HintPanel` (espera da dica e troca de puzzle). Peças em SVG: 12 fichas (as 4 últimas provisórias), ícones e botão de segurar. Avisos de bot assumiu, conexão perdida e ação recusada; vibração opcional sempre junto do alerta visual. Textos em PT-BR e EN. **Galeria de telas** (`#/screens`, só em desenvolvimento) com cada tela montada sobre um estado real do motor, em PT-BR e EN, no celular, no tablet deitado e na mesa. Testes: unidade (todas as cenas da galeria montam, e a mesa não recebe dado privado); E2E no sandbox com o fluxo básico (Pane consertada nas duas válvulas, tarefa com dica, susto, achado, reunião com frase pronta, votação e fim) e partidas só com bots de 5 e 12 assentos até o fim sem erro no console; axe-core em todas as telas da galeria, nos dois idiomas, sem violações graves. QR da sala com gerador próprio, sem dependência (registro de decisões das regras). Fontes Fredoka e Nunito hospedadas junto do app (aprovadas pelo dono; só os 5 pesos usados, alfabeto latino, cerca de 81 KB).

## Etapa 6 – Servidor e salas

`packages/kit`, `apps/server`, `packages/protocol`.

- Salas com código de 6 caracteres, assento de mesa com token próprio, assentos de jogador, token como hash, limites e expiração.
- Lobby (anfitrião, duração, papéis especiais, modo do chat, revelação, bots, apelidos por listas) e início da partida.
- Um Durable Object por sala com **alarmes** a partir de `nextDeadline`, hibernação no lobby parado, gravação só em eventos-chave e a cada cerca de 30 s. Agrupamento de atualizações em 50 a 100 ms.
- O servidor guarda tudo e envia só `viewFor` e eventos filtrados por destinatário. Teste de vazamento nas mensagens.
- Desconexão: bot assume após cerca de 20 s, volta da pessoa. Mesa desconectada e reconectada. `resync`.
- Contador de uso e mensagem "servidor cheio" (plano gratuito). Medir duração e requisições reais por partida e **ajustar as estimativas da spec, seção 9**.
- **Plano gratuito confirmado (09/12/2026).** Conferir o limite de CPU do plano (por requisição, mensagem e alarme) na documentação oficial e medir no Worker o pior caso de gerar um puzzle (Encanamento difícil: cerca de 21 ms na máquina de desenvolvimento; cerca de 3 ms depois da otimização de 10/12/2026). Risco conhecido: se o limite for de cerca de 10 ms por requisição (a confirmar), os 21 ms podem não caber. **Este é um teste obrigatório com o servidor rodando na Cloudflare.** Se não couber, ajustar `puzzleParams` (regras, pontos em aberto 12 e 25).
- Proteção contra tentativas de adivinhar o código da sala. Limite de mensagens calibrado para tempo real.

**Pronto quando:** E2E com a mesa e vários celulares (e também só celulares) cobrindo criar sala, entrar, lobby, jogar até o fim, desconexão com bot assumindo e volta, mesa que cai e volta; teste de que ação sem permissão é recusada; teste de que nenhuma mensagem contém papel, posição, tarefas ou descansos alheios, semente ou segredo de puzzle; teste com 12 conexões; medição do uso do plano gratuito registrada; teste na Cloudflare de gerar cada tipo e nível de puzzle dentro do limite de CPU do plano gratuito.

**Feito (10/12/2026, aprovado pelo dono do projeto):** `packages/protocol` (código de sala, mensagens cliente/servidor com validação), `packages/kit` (`RoomCore` puro e agnóstico de jogo: assentos, tokens só como hash, lobby, início com pelo menos 3 pessoas, queda, bot que assume em 20 s e volta da pessoa, mesa que cai e volta, limite de mensagens) e `apps/server` (Worker que serve o app e as rotas `/api`, Durable Object `Room` por sala, contador de uso `Usage` com "servidor cheio", rate limit por IP). A sala fica acordada só durante a partida, grava nos eventos-chave e a cada 30 s, e tem alarme de segurança e expiração. Cliente web online: início (criar sala como mesa ou celular), entrar por código ou QR, lobby real, partida, reconexão com o token guardado no aparelho, avisos da sala e telas de erro. Testes: kit (Vitest), servidor no workerd (`@cloudflare/vitest-plugin`: fluxo, ação sem permissão recusada, vazamento nos dois modos, bot assume, substituição de conexão, limite, expiração, gravação e servidor cheio) e E2E online com `wrangler dev` (partida só com celulares até o fim, mesa com queda do celular e da mesa e volta, 12 conexões e a 13ª recusada; vazamento conferido em todas as mensagens recebidas; axe-core). Medição do plano gratuito registrada na spec, seção 9: a duração continua sendo o gargalo (cerca de 94 partidas por dia no pior caso razoável), e o teto do contador ficou em 90 partidas por dia. **Adiado para antes da publicação:** o teste na Cloudflare do tempo de CPU (gerar puzzle difícil; o pior passo no Node foi de 13,9 ms), que precisa da conta do dono do projeto (passo a passo na spec, seção 9). O dono do projeto decidiu ainda não publicar; o teste é condição para a primeira publicação.

## Etapa 7 – Mesa na TV, PWA e aparelhos

- Mesa em tela grande de verdade: texto legível a 3 m, QR **sempre visível** no lobby da mesa (com o código de 6 caracteres) e endereço curto.
- `canShowTable(currentDevice())`: a opção "criar mesa" só em tela grande que não seja celular (o user agent também conta, porque alguns celulares informam tela grande); em celular, redireciona com aviso.
- PWA: instalável, ícones, funciona com a rede do local. Wake Lock no celular durante a partida, com degradação elegante.
- Alvo de build conservador e teste em **navegador de Smart TV real**, notebook por HDMI, tablet, iPhone e Android reais (tela apagando, reconexão, teclado do chat aberto).

**Pronto quando:** partida completa com uma TV (ou notebook em HDMI) e 4 ou mais celulares, e outra só com celulares, em aparelhos reais, sem erro visual relevante.

**Feito (10/12/2026):** alvo mínimo de Smart TV definido (Chromium 69, cerca de 2020) com polyfills próprios para o runtime do Svelte 5 e do Zod (`apps/web/src/lib/legacy.ts`), CSS do Svelte reescrito sem `:where()` (nenhuma diferença nas capturas das telas da galeria) e foco visível que funciona com o controle remoto; o build confere JS em ES2017 e CSS sem recursos novos (`scripts/check-legacy.mjs`). Mesa legível a 3 m (nenhum texto abaixo de 18 px no palco de 1280 × 720, conferido no E2E). Endereço curto `site/CODIGO` no QR e no lobby da mesa, junto do código. Mesa aberta num celular vira entrada como jogador, com aviso. Wake Lock no celular e na mesa durante a partida, com dica quando não há a API. PWA com manifesto completo, app abrindo sem rede depois da primeira visita. Testes: unidade (endereço curto, Wake Lock), E2E (mesa numa "TV antiga" sem as APIs posteriores ao Chromium 69, endereço curto, mesa em celular, manifesto, app sem rede, legibilidade da mesa). `dev:lan` no servidor e roteiro de teste em aparelhos reais em [`docs/device-test.md`](device-test.md). **Teste em aparelhos reais (10/12/2026):** feito pelo dono do projeto na rede local (`dev:lan`), com mesa e celulares e só com celulares, sem problemas. Wake Lock e instalação do PWA só funcionam com HTTPS: ficam para a publicação de teste, na Etapa 9, junto do teste de CPU.

**Melhorias do primeiro teste em aparelhos (10/12/2026, pedidas pelo dono do projeto):** correção da mesa em branco ao criar a sala online; textos da tela inicial ("Criar mesa", "Criar sala", "Entrar em uma sala"); **nome digitado** no lobby no lugar do apelido sorteado (3 a 10 caracteres, filtro de palavrões e nomes repetidos, conferido no servidor; decisão registrada nas regras); opções do lobby redesenhadas; botão **"Como jogar"** (texto em tablet, computador e TV; "?" destacado no celular) na tela inicial, na entrada, nos lobbies e, durante a partida, no topo do celular ao lado do relógio, com as regras em leitura fácil e os números lidos dos dados; **"Jogar de novo"** (o anfitrião leva todos de volta ao lobby) e **"Sair"** na tela final. Testes: kit, protocolo, servidor e E2E (nome recusado e aceito, revanche com saída de um convidado, "Como jogar" com axe-core). Segunda rodada (10/12/2026): a opção da mesa some em qualquer celular, em pé ou deitado (o user agent também conta, porque alguns celulares informam tela grande); o número de Traquinas no "Como jogar" virou lista; o chat da reunião caiu de 90 s para 60 s (simulação antes e depois no registro de decisões). Terceira rodada (10/12/2026): festa de 10, 15 ou 20 min (padrão 15); aviso de "servidor cheio" com a hora da volta quando acaba a cota diária da Cloudflare (`GET /api/status`); aba **Mapa** no celular (só o que a pessoa já sabe, nunca a posição de outras pessoas; passagens secretas visíveis para todos). Quarta rodada (10/12/2026): **mapa da casa na mesa** (mockup 18 aprovado), com a sala do conserto em destaque na Pane e no Apagão, espaço fixo para as travessuras, uma linha por pessoa e no máximo 5 avisos, só os que cabem inteiros (teste E2E).

## Etapa 8 – Acabamento

- Logo e ícones finais (a partir de `docs/brand/`, com ícone maskable e favicon revisado) e nome final (se o INPI liberar). Definir as 4 fichas de pessoa que faltam (para 12 pessoas).
- Revisão de acessibilidade, sons (originais), animações com `prefers-reduced-motion`, desempenho em aparelhos modestos, leitura fácil para 8 anos.
- `README.md` e `README.en.md` finais, com os dois idiomas equivalentes.

**Pronto quando:** checklist de acessibilidade e de desempenho cumprido; READMEs revisados.

**Feito (10/12/2026, aprovado pelo dono do projeto):** fichas finais das 12 pessoas e ficha vazada de eliminado (mockup 19), com teste de contraste; ícone maskable do PWA. Três sons originais (travessura, reunião e fim), gerados no navegador, só para avisos públicos, com botão "Som" no lobby e na aba Casa; com mesa, só a TV toca. **Nome e logo aprovados pelo dono**; a consulta ao INPI e a revisão jurídica continuam na Etapa 9. Revisão de acessibilidade em [`docs/accessibility.md`](accessibility.md): axe sem violações graves, alvos de toque de 44 px conferidos no E2E (o campo do chat da reunião foi corrigido), teste de leitura fácil no "Como jogar" (a frase de quando os Traquinas ganham virou lista). Desempenho em [`docs/performance.md`](performance.md): com processador 6x mais lento e rede Slow 4G, a tela inicial fica pronta em 1,9 s, e a resposta ao toque fica abaixo de 70 ms na partida de 12 assentos, na mesa e nos 8 puzzles; nada precisou mudar. **Vibração (ponto 27, decidido pelo dono):** o celular vibra só na travessura e na reunião, nunca no susto, que contaria a eliminação a quem está perto.

## Etapa 9 – Partidas reais e publicação

- Partidas com pessoas (família e amigos) em cada número de assentos. Ajuste dos bots e dos valores **nos dados**.
- **Revisão jurídica** (LGPD art. 14, ECA Digital) com advogado, principalmente o **chat livre**, e consulta ao INPI pelo dono do projeto.
- **Antes da primeira publicação:** teste de CPU na Cloudflare, adiado da Etapa 6 (spec, seção 9), e os itens **(HTTPS)** do roteiro de aparelhos (`docs/device-test.md`: tela acesa com Wake Lock e instalação do PWA), adiados da Etapa 7. Publicar numa conta de teste, medir o pior caso de gerar cada tipo e nível de puzzle e, se passar do limite do plano gratuito, ajustar `puzzleParams`. Conferir de novo os limites do plano gratuito.
- Publicação na Cloudflare e tag `v1.0`.

**Pronto quando:** partidas reais dentro das metas de duração e equilíbrio, e nenhum ponto "a testar" sem decisão registrada.

**Em andamento (10/12/2026):** a revisão jurídica e a consulta ao INPI foram **adiadas pelo dono do projeto**. Elas não bloqueiam a publicação e continuam pendentes (regras, seção 18, itens 9 e 10; riscos no registro de decisões). Publicação pelo GitHub Actions, à mão e só a partir da `main`: o fluxo "Publicar" (`deploy.yml`) e o fluxo "Checar CPU na Cloudflare" (`cpu-check.yml`, uma partida de 12 assentos com o `wrangler tail`). Os segredos ficam no ambiente `production` do GitHub. Passo a passo em [`docs/deploy.md`](deploy.md). Limites do plano gratuito conferidos de novo na documentação oficial (spec, seção 9). **Publicado (10/12/2026)** em `quembaguncou.codemalato.workers.dev` pelo fluxo "Publicar". Falta: rodar a checagem de CPU, fazer os itens (HTTPS) do roteiro de aparelhos e jogar as partidas reais.

**Revisão de código (10/12/2026, branch `develop/refactor`):** o chat da reunião deixou de ir para o armazenamento da sala; o fim da reunião passou a deslocar a espera da dica e da troca de puzzle; o servidor não reenvia mais todas as visões quando nada mudou (nem depois de uma ação recusada); buscas dos puzzles mais rápidas com os mesmos puzzles gerados (gerar o Encanamento difícil: de 21 para 3 ms; dica do Deslizante num tabuleiro bagunçado: de 71 para menos de 10 ms, e tabuleiro sem solução recusado); sala mais robusta (bot com erro só perde a vez, teto de conexões, toque duplo em Começar, menos gravações); no app, o tabuleiro do puzzle não passa mais para a partida seguinte e os textos repetidos ficaram num lugar só.

## Depois da v1

Só começam depois que a v1 estiver finalizada: mais mapas e temas, mais papéis especiais, "ajuda de colega", tarefa Xadrez, frases prontas para jogo à distância, modo de rodadas simultâneas, online "cada um em casa" com voz externa.

## Prompt sugerido para a primeira sessão

> Leia `CLAUDE.md`, `docs/who-made-the-mess-rules.md`, `docs/who-made-the-mess-tech-spec.md` e `docs/ROADMAP.md`. Faça a **Etapa 0 – Fundação**. Antes de criar qualquer arquivo, confirme comigo a stack proposta e liste dúvidas ou contradições que encontrar nos documentos. Trabalhe numa branch `develop/foundation`. Não comece a Etapa 1 sem eu aprovar.
