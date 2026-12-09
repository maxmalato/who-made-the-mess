# Quem Bagunçou? (tema: A Mansão): viabilidade, modelo recomendado e roteiro

Status (08/12/2026): análise de viabilidade com mockups; decisões do dono incorporadas (seção 12). Nada de código ainda. Nome **Quem Bagunçou?** e tema **A Mansão** decididos em 08/12/2026, **sujeitos a consulta ao INPI e revisão jurídica**. Código: `who-made-the-mess`. Valores marcados **(inicial)** são hipóteses a calibrar por simulação e partidas reais. Mockups: design "Quem Bagunçou? – fluxo e mockups" (17 telas: 5 quadros largos, que são visão geral, mapa, 2 da mesa e papéis, e 12 telas de celular).

## 1. Veredito

**Dá para fazer, com ressalvas claras.** O jogo funciona bem no modelo que já usamos (**mesa + celulares**), porque papéis escondidos exigem uma tela privada por pessoa e a TV serve como sala de reuniões. O que precisa mudar em relação ao Among Us para caber na web e na família:

1. **Mapa em salas, não em 2D contínuo.** Cada sala é um ponto; você vê quem está na mesma sala. Mantém a tensão de "quem estava onde", sem joystick, colisão nem sincronização de posição. É muito mais barato, funciona em celular e TV e é testável por simulação.
2. **Discussão com chat temporizado** (decisão de 08/12/2026): na reunião há uma fase de chat com tempo fixo e, ao acabar, entra a votação. O chat é efêmero e tem proteções (seção 5.1). O jogo continua ótimo presencial (voz), e o chat também habilita jogar à distância.
3. **Puzzles gerados por nós, não por API.** Seção 6.
4. **Quem é eliminado continua jogando** (vira "sombra" e termina tarefas), para ninguém ficar de fora. Tom leve: o Traquinas dá um "susto" e a pessoa é "eliminada".

**Maior risco:** a graça do gênero é o movimento e o encontro por acaso. O modelo em salas precisa provar que é divertido. Por isso o roadmap tem um **protótipo de sensação** antes de qualquer tela final (seção 11, Etapa 2), com portão de aprovação.

**Esforço:** maior que o Trama de Cinco. Reaproveita a base (`packages/kit`, mesa, visão por assento), mas acrescenta tempo real, mapa, papéis, ~8 tipos de puzzle com geradores e solucionadores, reunião e votação.

## 2. Como funcionam os jogos de referência

| Jogo | O que importa para nós |
| --- | --- |
| Among Us | 4 a 10 jogadores (hoje até 15). Moradores fazem tarefas-minijogo; impostores eliminam, sabotam (luzes, portas) e usam atalhos (dutos). Qualquer um chama reunião ao achar um corpo ou apertar o botão de emergência. Voto elimina o mais votado, inclusive inocente. Moradores vencem por tarefas ou votando fora todos os impostores; impostores vencem ao igualar o número ou com sabotagem. Eliminados viram fantasmas que podem terminar tarefas. |
| Goose Goose Duck | Mesma base, até 16 jogadores, 24+ papéis opcionais, voz integrada (inclusive por proximidade) e vários modos. Mostra que **papéis com habilidades** dão variedade longa. |
| Project Winter | 8 jogadores; sobreviventes cumprem objetivos (rádio, resgate) e juntam recursos; traidores se conhecem e têm rádio próprio. Mostra o valor de **objetivo cooperativo com prazo** e de **parceiros secretos**. |
| First Class Trouble | 4 a 12 jogadores; humanos x robôs disfarçados; perigos do cenário usados para eliminar; voz de proximidade. Mostra o valor de **sabotagem ligada ao ambiente**. |

**Os 5 ingredientes que fazem o gênero funcionar** (e que o nosso modelo precisa preservar):

1. **Informação escondida** (quem é Traquinas).
2. **Tarefas como álibi** (todos precisam "estar ocupados" em lugares).
3. **Sabotagem que força movimento** (obriga a turma a se espalhar ou se juntar).
4. **Testemunhas parciais** (cada pessoa viu só um pedaço).
5. **Reunião com debate e voto** (aqui nasce a diversão social).

## 3. Três modelos possíveis para a web

| Modelo | Como é | Prós | Contras | Veredito |
| --- | --- | --- | --- | --- |
| A. 2D contínuo em tempo real | Cada celular mostra o mapa com joystick e campo de visão, como o Among Us | Mais fiel à referência | Servidor autoritativo de movimento, colisão, campo de visão, 10 a 20 atualizações por segundo, joystick em celular, arte de mapa, difícil na TV, difícil de testar por simulação | Possível, **não recomendado na v1** |
| **B. Salas em tempo real (grafo)** | Mapa de 9 salas; toque numa porta e a caminhada leva ~2 s; você vê só quem está na sua sala; tarefas, travessuras e alarmes com cronômetros reais | Mantém tensão e testemunhas, mensagens só quando algo muda, funciona com atraso de rede, motor puro e determinístico, simulável | Menos "perseguição" que o 2D; precisa de teste de sensação | **Recomendado** |
| C. Rodadas simultâneas | Todos escolhem uma sala e agem ao mesmo tempo; o jogo resolve | Muito simples, tolerante a rede ruim | Menos dinâmico, parece jogo de tabuleiro | Plano B ou "modo rápido" se o B parecer morno |

**Observação sobre o guia do Roku TV** (anexado): ele pressupõe um controle remoto passado de mão em mão e informação aberta. Este jogo exige tela privada por pessoa, então **só funciona no modelo web "mesa + celulares"** do projeto Games, não no Roku com um controle só.

## 4. Vocabulário e glossário (sem palavras de morte)

| PT-BR (interface) | Código (EN) |
| --- | --- |
| Morador | `resident` |
| Traquinas | `trickster` |
| Eliminado, sombra | `eliminated`, `shade` |
| Susto (ação de eliminar) | `scare` |
| Achado (sombra encontrada) | `finding` |
| Reunião, sino | `meeting`, `bell` |
| Travessura | `prank` |
| Apagão, porta trancada, pane | `blackout`, `doorLock`, `breakdown` |
| Passagem secreta | `secretPassage` |
| Sala, estação, tarefa | `room`, `station`, `task` |
| Casa arrumada (barra de tarefas) | `houseProgress` |
| Quadro de presença | `presenceBoard` |
| Dica | `hint` |

Evitar: "morrer", "matar", "cadáver", "corpo". Evitar também os termos do Among Us ("impostor", "tripulante", "reunião de emergência", "sus").

## 5. Regras da v1 (propostas)

- **Pessoas e Traquinas:** 5 a 12 (pessoa ou bot). **(inicial, a testar por simulação)**

  | Pessoas | Traquinas | Moradores |
  | --- | --- | --- |
  | 5 a 7 | 1 | 4 a 6 |
  | 8 a 10 | 2 | 6 a 8 |
  | 11 a 12 | 3 | 8 a 9 |

  O número de Traquinas **é mostrado a todos** na tela de papel ("6 Moradores e 2 Traquinas") e, se a revelação do papel estiver ligada, depois de cada reunião ("Ainda há 1 Traquinas na casa"). Isso dá base para o debate e para a regra de vitória por igualdade. Com 5 a 7 pessoas, 1 Traquinas é frágil (uma reunião errada decide): vigiar nas simulações.
- **Papéis:** Morador e Traquinas. Os Traquinas se conhecem. Cada pessoa vê o próprio papel segurando e soltando (privacidade). Papéis especiais na seção 8.
- **Partida:** 10 a 15 minutos. Relógio global ("a festa começa em 12:00"). Se o relógio zerar sem a casa arrumada, vencem os Traquinas **(inicial)**.
- **Andar:** toque numa porta; leva ~2 s e você chega. Você vê só quem está na mesma sala, em tempo real.
- **Tarefas:** cada Morador recebe 6 tarefas-puzzle **(inicial)**, sorteadas de modo a ter **2 fáceis, 2 médias e 2 difíceis**. O **nível pertence à sala** (seção 7), e o **tipo de puzzle é sorteado a cada partida** dentro do nível da sala (seção 6). Cada tarefa feita soma **pontos** na barra "Casa arrumada" (pública): quanto mais difícil, mais pontos. Valores iniciais: fácil 1, médio 2, difícil 3 **(inicial, em aberto)**. A barra é "pontos feitos ÷ total de pontos das tarefas sorteadas", e o total é conhecido no início (8 pessoas, 6 Moradores: 6 × 12 = 72 pontos). Traquinas têm "tarefas de fachada" que só fingem e não contam.
- **Mesma estação, duas pessoas:** cada pessoa tem **a sua própria instância** do puzzle (sem fila). Os pontos são **por tarefa atribuída**: se duas pessoas têm a tarefa da mesma estação, cada uma ganha os pontos da sua tarefa uma única vez. O total da barra já soma as tarefas de todos (ex.: 72), então não há pontos duplicados nem perdidos. Se alguém sai e um bot assume, o bot herda as tarefas pendentes.
- **Susto:** só dentro da mesma sala, com descanso de 30 s **(inicial)**. Quem estiver na sala vê quem deu o susto. A pessoa vira **sombra** e fica na sala até alguém "relatar" o **achado**, o que abre uma **reunião**.
- **Sino:** no Hall, cada pessoa pode tocar 1 vez por partida para chamar reunião.
- **Reunião:** fase de discussão com chat (90 s **(inicial)**; a turma pode falar em voz alta ao mesmo tempo, se estiver junta), e, quando o tempo acaba, entra sozinha a tela de votação nos celulares (30 s). Cada pessoa vota em alguém ou pula. O mais votado é **eliminado**; empate = ninguém. Mostrar ou não se era Traquinas é opção (padrão: mostrar).
- **Eliminado:** vira sombra: ninguém o vê, termina tarefas (contam para a casa), não vota nem fala nas reuniões. Assim ninguém fica parado.
- **Vitória dos Moradores:** casa 100% arrumada **ou** todos os Traquinas eliminados.
- **Vitória dos Traquinas:** número de Traquinas ≥ Moradores vivos, **ou** uma pane não consertada, **ou** relógio zerado.

### Travessuras (sabotagens) e estações

| Travessura | Efeito | Conserto | Duração / descanso (inicial) |
| --- | --- | --- | --- |
| Apagão | Moradores veem só "alguém" na sala (sem nome) | Fusíveis, no Porão | 30 s / 45 s |
| Porta trancada | Uma porta fecha | Passa sozinha | 20 s / 40 s |
| Pane | Duas válvulas (Sótão e Garagem) precisam ser consertadas ao mesmo tempo | 2 pessoas, 2 salas, em até 45 s, senão os Traquinas vencem | descanso 90 s |
| Passagem secreta | Atalho só para Traquinas (Sótão↔Porão, Quarto↔Garagem). Quem estiver na sala vê o uso | n/a | 1 s / 10 s |

Estações públicas: **Sino** (Hall) e **Quadro de presença** (Biblioteca: mostra quantas pessoas há em cada sala por alguns segundos, sem nomes; quem usa fica parado).

## 5.1 Chat da reunião (decisão de 08/12/2026)

Fluxo: **Reunião aberta → chat por tempo fixo → votação por tempo fixo → resultado.** A troca de fase é automática, pelo relógio do servidor.

- **Quem escreve:** só quem ainda está na partida. Eliminados **leem, mas não escrevem** (decisão do dono: eliminado não fala).
- **Identidade:** o nome de cada mensagem vem do servidor (assento), nunca do cliente, para ninguém se passar por outra pessoa.
- **Texto puro:** renderizado como texto (nunca HTML), máximo de 120 caracteres, 1 mensagem a cada 1,5 s por pessoa **(inicial)**.
- **Efêmero:** as mensagens ficam só na memória da sala durante a reunião e são descartadas no fim. Sem histórico, sem registro (privacidade/LGPD e custo). Contrapartida: não há prova para denúncia.
- **Frases prontas:** botões como "Eu estava na [sala]", "Vi [pessoa] na [sala]", "Acho que é [pessoa]". Ajudam em celular (teclado cobre a tela) e em crianças.
- **Modos no lobby:** chat livre, **só frases prontas** (modo família) ou desligado (só voz).
- **Moderação mínima:** lista de palavras bloqueadas em PT-BR (melhor esforço, não é infalível) e o anfitrião pode silenciar alguém.
- **TV:** opcionalmente mostra o chat em tela grande (na reunião tudo é público).
- **Custo técnico:** baixo (mesma conexão WebSocket do jogo). O custo real é de produto: moderação, privacidade e tom. Se houver crianças, passar por revisão jurídica (LGPD, ECA Digital) antes de liberar chat livre.

## 5.2 Modo sem TV (decisão de 08/12/2026)

A TV é **opcional**: o jogo roda só com celulares. Sem TV, o celular mostra também a informação pública (a mesma que iria para a TV, nada de posições ou papéis).

- **Alerta fixo no topo, em todas as telas:** alarmes (Pane, Apagão, porta trancada) com contagem regressiva. Nunca fica escondido em outra aba.
- **Opção A (recomendada): 3 abas no rodapé, Sala · Tarefas · Casa.** A aba **Casa** traz a barra "Casa arrumada" (pontos), quem está na partida, o número de Traquinas e os avisos da casa, com um selo para avisos novos. Mockups `CelSalaTabs` e `CelCasa`.
- **Opção B: tudo em uma tela** (sala, avisos recentes, tarefas, quem está na partida). Menos toques, mas fica apertada em celular pequeno e cresce a cada novo alerta. Mockup `CelTudoEmUma`.
- **Reunião sem TV:** chat, votação e resultado no celular (`CelReuniaoChat`, `CelVoto`, `CelResultado`). Com TV, o resultado também aparece na TV.
- **Segurança:** a aba Casa usa só os dados públicos (`viewFor(state, 'table')`), então não há vazamento novo; o teste de vazamento cobre os dois modos.
- **Atenção:** alerta visual forte (e vibração onde o navegador permitir; o Safari do iPhone não permite), Wake Lock, e texto legível com a tela de um celular.

## 6. Puzzles: por que gerar em vez de usar API

**Pesquisa feita:**

- **API Ninjas (Sudoku):** exige chave; o plano gratuito **não permite uso comercial**; só tem sudoku (2×2 a 4×4 de caixas) e 3 níveis.
- **sudoku-gen (npm, MIT):** 4 níveis, mas parte de um puzzle-semente e aplica transformações; boa referência, pouca variedade e só uma categoria de puzzle.
- **Lichess:** base de **6,2 milhões** de puzzles de xadrez, com nota de dificuldade e temas, em **CC0** (uso comercial livre). Excelente fonte **offline**, mas exige saber xadrez.

**Decisão recomendada: `packages/puzzles` próprio**, com um **gerador, um solucionador e uma função de dica** por tipo, tudo com semente. Motivos:

1. **Duração:** uma tarefa precisa levar 20 a 60 s; um sudoku 9×9 leva minutos.
2. **Controle de dificuldade:** o solucionador mede o esforço de cada puzzle (igual ao que fizemos no Casos da Lupa e no Trama).
3. **Resolvível por construção** (embaralhar a partir da solução) e **verificado pelo servidor**: o cliente recebe só o estado inicial; o servidor confere o estado final (o jogador nunca recebe a resposta).
4. **Sem dependência externa** no meio de uma partida em tempo real (disponibilidade, limite de uso, licença, LGPD).
5. **Dicas honestas:** o mesmo solucionador gera a próxima jogada boa.

**Pacote inicial (8 tipos × 3 níveis):**

| Tipo | Fácil | Médio | Difícil | Dica |
| --- | --- | --- | --- | --- |
| Fios | 3 pares | 4 pares | 5 pares | destaca um par |
| Luzes (apaga-tudo) | 3×3 | 4×4 | 5×5 | mostra um toque correto |
| Deslizante | 3×3, poucos movimentos | 3×3, médio | 4×4 | mostra o próximo movimento |
| Cofre (código) | 3 dígitos | 4 dígitos | 5 dígitos | revela um dígito e sua posição |
| Encanamento | 3×3 | 4×4 | 5×5 | gira uma peça certa |
| Palavras (anagrama) | 4 letras | 5 letras | 6 letras | revela uma letra |
| Sudoku mini | 4×4 | 6×6 | 6×6 com menos dados | preenche uma casa com lógica |
| Sequência (memória) | 4 passos | 6 passos | 8 passos | repete devagar |

(Todos os números são **(inicial)** e ficam em dados, não no código.) Lista de palavras PT-BR curada, adequada a crianças.

**Nível por sala, puzzle sorteado (decisão de 08/12/2026):**

- **O nível é da sala**, não da pessoa: todas as estações de uma sala têm o mesmo nível (Fácil, Médio ou Difícil) durante a partida inteira.
- **O tipo de puzzle é sorteado a cada partida**, com a semente da partida, entre os 8 tipos do nível. Na partida seguinte, a mesma sala pode ter outro tipo (e sempre uma instância nova). Regras do sorteio **(inicial)**: duas estações da mesma sala não repetem o tipo; um Morador não recebe o mesmo tipo mais de 2 vezes entre as suas 6 tarefas.
- **Mais difícil, mais pontos:** fácil 1, médio 2, difícil 3 **(inicial)**. Em aberto: calibrar os pontos pelo **tempo mediano** medido nos testes (por exemplo, 1 ponto a cada ~20 s de tarefa) em vez de fixar à mão.
- **Sair:** a pessoa pode sair do puzzle a qualquer momento sem penalidade. O progresso fica guardado **para ela naquela estação** até o fim da partida.
- **Trocar puzzle:** troca por outro do mesmo nível e da mesma sala (nova semente), com espera de 15 s **(inicial)**.

**Dica sob medida** (um botão só, "Preciso de ajuda"; o servidor escolhe o tipo de ajuda olhando o que a pessoa está fazendo e usando o solucionador):

| O que o jogo percebe | Ajuda oferecida |
| --- | --- |
| Parada há mais de 20 s | Lembra a regra e destaca a região do puzzle |
| Vários erros seguidos | Revela um acerto de posição (ex.: "o 3º dígito é 5") |
| Está perto de resolver | "Falta um passo", sem mostrar qual |
| Repete a mesma jogada em laço | Sugere limpar e recomeçar de um ponto bom |

- **Custo (inicial, a testar):** a 1ª dica é grátis; da 2ª em diante, espera de 10 s e **−1 ponto** na tarefa (mínimo 1). Assim a dica nunca é "de graça" para sempre, mas ajuda quem trava. *(Atualização de 09/12/2026: o desconto de 1 ponto saiu; a dica paga custa só a espera. Veja as regras, seção 6.4.)*
- **Quando oferecer sozinho:** depois de **3 erros** (definição de "erro" por tipo: tentativas sem acerto total no Cofre, toques desperdiçados no Luzes, tempo parado no Deslizante), o botão pisca.
- A dica vem sempre do servidor; o cliente nunca recebe a solução.
- **Ideia para a v1.1, "ajuda de colega":** quem está na mesma sala pode ver o seu puzzle e fazer 1 jogada. Cria interação, mas um Traquinas pode "ajudar" errado de propósito, e isso é um bom drama social. Precisa de teste.

- Opcional depois da v1: tarefa "Xadrez" com um recorte offline da base Lichess (CC0), mapeando nota para nível.

## 7. Mapa da v1

9 salas em grade 3×3: Sótão, Biblioteca, Quarto de hóspedes, Cozinha, Hall, Sala de jantar, Porão, Jardim de inverno, Garagem. Duas portas foram removidas (Sótão↔Cozinha e Sala de jantar↔Garagem), então Sótão e Garagem têm uma só entrada, e duas passagens secretas ligam Sótão↔Porão e Quarto↔Garagem (ver mockup "A Mansão"). Cada sala tem 1 ou 2 estações de puzzle; salas especiais têm estações extras. **Nível por sala (proposta inicial):**

| Nível | Pontos | Salas | Por quê |
| --- | --- | --- | --- |
| Fácil | 1 | Hall, Biblioteca, Jardim de inverno | Centrais e movimentadas: seguras |
| Médio | 2 | Cozinha, Quarto de hóspedes, Sala de jantar | Meio-termo |
| Difícil | 3 | Sótão, Porão, Garagem | Isoladas (Sótão e Garagem têm uma só porta; o Porão tem passagem secreta): mais pontos, mais risco |

Assim a dificuldade conversa com o risco: quem busca pontos altos se isola. Um tema, um mapa na v1. Outros mapas depois da v1.

## 8. Habilidades e papéis especiais (modular)

**Modelo:** habilidade = dado (`AbilityDef { id, side, cooldownMs, uses, effect }`), executada pelo motor. A v1 entrega **3 papéis** para validar a estrutura; o resto vira conteúdo depois.

| Papel | Lado | Habilidade (inicial) |
| --- | --- | --- |
| Vigia | Morador | "Espiar": vê quem está em uma sala por 5 s; descanso 40 s |
| Zeladora | Morador | Conserta Apagão e Pane em metade do tempo |
| Escorregadio | Traquinas | Passagem secreta sem descanso |
| Depois da v1 | | Curiosa (pergunta "X esteve em Y?"), Guardião (protege alguém uma vez), Mímico (aparece com o nome de outro por 15 s), Cozinheira (tarefas rápidas), outros |

Cada papel precisa de teste de equilíbrio (seção 10). Papéis em modo opcional ligado/desligado no lobby.

## 9. Arquitetura (resumo)

Mesma base do Trama de Cinco: TypeScript estrito, Svelte 5, Vite, PWA, pnpm monorepo, Vitest, fast-check, Playwright, axe-core, Cloudflare Workers + Durable Objects, `packages/kit` (salas, assentos, mesa, reconexão). **Novo:**

- **Tempo:** o motor continua puro. `transition(state, action, ctx)` recebe `ctx.now` (relógio injetado) e `advance(state, now)` resolve o que expirou (cooldowns, caminhadas, apagão, pane). Em produção, o Durable Object usa **alarmes** para acordar no próximo vencimento. Nos testes, o relógio é falso.
- **Tráfego:** só trafega mensagem quando algo muda (entrar numa sala, susto, tarefa feita), não 10 a 20 vezes por segundo. A Cloudflare recomenda agrupar mensagens a cada 50 a 100 ms e a **API de hibernação de WebSocket**; durante uma partida o objeto fica acordado por causa dos alarmes (esperado).
- **Visões:** `viewFor(state, seat)` mostra só: o próprio papel, a própria sala e quem está nela, as próprias tarefas, o que a habilidade revelou. `viewFor(state, 'table')` mostra só o público: barra de tarefas, relógio, alarmes, quem está "na partida", reunião e votos. **Posição, papel e tarefas alheias nunca saem do servidor.** Teste de vazamento obrigatório (como no Trama de Cinco).
- **Celular que dorme:** a Screen Wake Lock API é suportada nos principais navegadores desde maio de 2024 (Baseline); usar para manter a tela ligada durante a partida, mais reconexão automática e `resync`. Se a pessoa sumir por mais de ~20 s, um bot assume (como nos outros jogos). **(a testar em iPhone e Android reais)**
- **Servidor valida tudo:** posição, cooldowns, quem está na sala, resultado de cada puzzle (o servidor confere o estado final).
- **Bots:** completam assentos e substituem quem cai; fazem tarefas, andam e votam de forma simples. Servem de régua nas simulações. Bot Traquinas simples (aleatório com regras).
- **TV:** só informação pública. Texto legível a 3 m, SVG, CSS conservador para Smart TV (mesmas regras do Trama de Cinco).

## 10. Simulação e equilíbrio

Dá para simular: tempo médio de partida, frequência de encontros a sós (chances de Susto), taxa de tarefas, efeito de Apagão e Pane, vitórias por número de Traquinas. **Não dá para simular a conversa** (o coração do jogo), então partidas reais com pessoas são obrigatórias. Metas **(inicial)**: duração mediana de 8 a 14 min; Moradores vencem entre 45% e 55% com 8 pessoas; pelo menos 1 reunião por partida em 90% das partidas; nenhuma travessura usada em menos de 1 a cada 3 partidas.

## 11. Roteiro de desenvolvimento (proposto)

| Etapa | Entrega | Portão |
| --- | --- | --- |
| 0. Fundação | Monorepo, CI, README PT/EN, constantes de i18n (igual ao Trama) | CI verde |
| 1. Motor | Salas, papéis, tarefas (só como "feito/não feito"), travessuras, reunião, votação, relógio injetado, visões, teste de vazamento | Testes e propriedades |
| 2. **Protótipo de sensação** | Bolinhas coloridas, 5 abas de navegador + bots, sem arte nem puzzles; só andar, susto, reunião | **Aprovação do dono: é divertido?** |
| 3. Puzzles | `packages/puzzles`: 8 tipos × 3 níveis, gerador + solucionador + dica, propriedades (sempre resolvível) | Testes e relatório de dificuldade |
| 4. Simulação e bots | Régua de equilíbrio e relatório | Relatório aprovado |
| 5. Telas | Mesa e celulares dos mockups, tarefas em SVG, acessibilidade | axe-core e E2E |
| 6. Servidor e salas | Durable Object, tempo real, desconexão, mesa que cai, 12 conexões | Testes de carga e vazamento |
| 7. TV, PWA e aparelhos | TV, tablet, celulares reais (iPhone e Android) | Partida com 6+ celulares |
| 8. Acabamento | Arte final, sons, logo, nome final | Checklist |
| 9. Partidas reais e publicação | Ajuste em dados, INPI, revisão jurídica | `v1.0` |

## 12. Decisões do dono (08/12/2026) e pontos em aberto

**Decididas**

1. **Chat temporizado na reunião:** sim (seção 5.1). Depois do chat entra a votação, também com tempo fixo.
2. **Eliminado não fala nem escreve** na reunião (só lê).
3. **Revelar se o eliminado era Traquinas:** sim (opção que pode ser desligada).
4. **Nome e tema:** **Quem Bagunçou?** e **A Mansão** (item 10).

**Decididas em 08/12/2026 (tarefas, estações, TV, papéis)**

5. **Nível por sala**; quanto mais difícil a tarefa resolvida, mais pontos na barra "Casa arrumada" (seções 5, 6 e 7). O **tipo de puzzle é sorteado por partida** dentro do nível da sala. A pessoa pode **sair** ou pedir **dica**, e a dica será "sob medida" (seção 6). O celular **não mostra nível de jogador**: só o nível da sala/estação e os pontos.
6. **Cada pessoa tem sua própria instância** da estação; os pontos contam por tarefa atribuída, uma vez para cada pessoa (seção 5).
7. **TV opcional** e jogo só com celulares (seção 5.2).
8. **Papéis da v1:** Vigia, Zeladora e Escorregadio (mockups `Papeis` e `CelEspiar`).

9. **Modo sem TV: Opção A** (3 abas Sala · Tarefas · Casa, com o alarme fixo no topo). A Opção B (tudo em uma tela) fica registrada nos mockups, mas não será implementada.
10. **Nome e tema:** nome **Quem Bagunçou?** e tema **A Mansão** (ver 12.1).

**Em aberto**

11. **Valores dos pontos:** 1/2/3 é só ponto de partida; calibrar pelo tempo mediano medido e pelo equilíbrio.
12. **Dica sob medida:** confirmar o custo (1ª grátis; depois espera de 10 s e −1 ponto) e se entra a "ajuda de colega" na v1.1.
13. **Número de Traquinas visível para todos:** recomendo que sim (seção 5).
14. **Nome:** consulta ao INPI (jogos, software e entretenimento) e revisão jurídica antes de publicar.

### 12.1 Nome e tema (decididos em 08/12/2026)

- **Nome:** **Quem Bagunçou?** Curto para logo e QR, em forma de pergunta (puxa a dedução), combina com a barra "Casa arrumada" e não tem palavra de morte. Não depende do tema.
- **Tema:** **A Mansão**: uma mansão em noite de festa, tom leve e familiar (8+). "Mansão" é mais neutra que "casarão" e comporta bem as salas do mapa (Sótão, Biblioteca, Quarto de hóspedes, Cozinha, Hall, Sala de jantar, Porão, Jardim de inverno, Garagem). O vocabulário do jogo não muda (Morador, Traquinas, susto, sombra, "Casa arrumada").
- **Código:** o nome do repositório e dos pacotes em inglês será `who-made-the-mess`. Os nomes de domínio (`room`, `task`, `trickster`, `resident`) continuam neutros, então trocar de tema depois custa pouco.
- **Cuidados de IP:** evitar "assombrada", "fantasma" e personagens de jogos de mansão conhecidos (por exemplo, a série *Luigi's Mansion* e a atração *Haunted Mansion*); evitar também o visual e os nomes do jogo de detetive *Clue/Cluedo*, que também se passa em uma mansão. A mecânica de dedução em mansão é genérica, mas nome, personagens e arte precisam ser originais.
- **Busca na web** (08/12/2026) não achou jogo com o nome exato, mas isso **não é busca de anterioridade**; consulta ao INPI e revisão jurídica ainda são necessárias.

## 13. Riscos

| Risco | Gravidade | Mitigação |
| --- | --- | --- |
| Modelo em salas parecer morno | Alta | Protótipo de sensação com portão (Etapa 2); plano B de rodadas simultâneas; pressão por relógio, apagão e pane |
| Discussão depender de voz presencial | Média | Chat temporizado na reunião (5.1) permite jogar à distância; voz continua opcional |
| Chat livre: conteúdo impróprio, privacidade de menores | Média/alta | Efêmero, sem histórico, 120 caracteres, limite de ritmo, filtro de palavras, silenciar, modo só frases prontas; revisão jurídica (LGPD, ECA Digital) |
| Celular dormindo ou perdendo conexão em tempo real | Média/alta | Wake Lock, reconexão, `resync`, bot assume; teste em aparelhos reais |
| Vazamento de papel, posição ou tarefas | Média | `viewFor` por assento, TV só pública, teste de vazamento; privacidade de tela no papel ("segure para ver") |
| Pessoa espiar a tela do vizinho | Média | Inerente ao gênero presencial; "segure para ver", aviso na tela de papel |
| Puzzles ruins ou desiguais | Média | Geradores com solucionador e dica; relatório de dificuldade; testes com crianças e adultos |
| Criança travar numa sala difícil, ou jogador ir só às salas de mais pontos | Média | Sair sem penalidade, dica sob medida, trocar puzzle, 2 tarefas de cada nível por pessoa; salas difíceis são as mais arriscadas; pontos calibrados por tempo |
| Equilíbrio e fim de jogo | Média | Valores em dados; simulação + partidas reais |
| Propriedade intelectual | Média | Tudo original (seção 14) |
| Custo e limites do servidor | Baixa | Poucas mensagens; Durable Objects com hibernação quando ocioso |
| Tom para todas as idades | Baixa | "Eliminado" e "susto" sem violência; sombra continua jogando |

## 14. Propriedade intelectual (atenção)

Mecânicas de jogo em geral não são protegidas por direito autor. **Nome, personagens, arte, textos, falas e cenas** podem ser. A política de criações de fãs da Innersloth trata como "propriedade intelectual do Among Us" personagens, nomes, falas, cenas, histórias, logos e arte, e diz que **não aceita pedidos de licença** para portes, mods ou sequências. Padrão do projeto: tudo original.

- Não usar: "Among Us", "Impostor", "Crewmate", "Emergency Meeting", "sus", o astronauta/feijão e a arte dos jogos de referência (Goose Goose Duck, Project Winter, First Class Trouble). Não usar "Ganso" ou "Pato".
- Tema, nome, papéis, mapa, sons e interface originais (mansão, Moradores, Traquinas, sombra, susto).
- Consulta ao INPI e revisão com advogado antes de publicar (LGPD e ECA Digital, por haver crianças). Isto **não** é parecer jurídico.

## 15. Fontes

- Mecânicas do Among Us: Digital Trends, "How to play Among Us".
- Goose Goose Duck x Among Us: Pro Game Guides.
- Project Winter: página da Steam.
- First Class Trouble: página da Steam.
- Política de criações de fãs da Innersloth.
- Base de puzzles do Lichess (CC0): database.lichess.org.
- API Ninjas (Sudoku) e pacote `sudoku-gen` (npm, MIT).
- Screen Wake Lock API: web.dev.
- WebSockets e hibernação em Durable Objects: documentação da Cloudflare.
- Preços e limites de Durable Objects (plano gratuito): developers.cloudflare.com/durable-objects/platform/pricing e /limits.

## 16. Hospedagem gratuita e tempo real

Tempo real **não impede** hospedagem gratuita, mas muda o que consome o plano. Em turnos, a sala fica "dormindo" quase o tempo todo. Em tempo real, a sala fica **acordada durante a partida inteira**.

Limites do plano Workers Free (Cloudflare, conferido em 08/12/2026): 100.000 requisições/dia; 13.000 GB-s de duração/dia; só Durable Objects com SQLite; mensagens WebSocket recebidas contam na razão de **20 para 1**; mensagens enviadas e pings não contam; reinício diário às **00:00 UTC (21:00 em Brasília)**. Cada objeto é cobrado como 128 MB (0,128 GB). Ao passar de qualquer limite, as operações daquele tipo falham até o reinício.

Estimativas **minhas** (hipóteses, medir na Etapa 6):

| Item | Conta | Resultado |
| --- | --- | --- |
| Duração | 13.000 GB-s ÷ 0,128 GB = ~101.000 s de sala acordada por dia | ~28 h/dia. Partida de 15 min (900 s) + lobby: **~80 a 110 partidas por dia** |
| Requisições | 8 jogadores × ~180 mensagens = ~1.440 mensagens ÷ 20 = ~72, mais conexões e alarmes | ~150 a 250 por partida: **~400 a 600 partidas por dia** |
| Escritas | Estado em memória, gravado só em eventos-chave e a cada ~30 s | ~50 por partida, muito abaixo de 100.000/dia |

**Conclusão:** o gargalo é a **duração**, não as mensagens. Para um projeto de hobby (dezenas de partidas por dia) o plano gratuito basta. Para crescer, o plano pago do Workers (cerca de US$ 5/mês, confirmar na página de preços) elimina o problema.

**Como economizar:** estado do jogo em memória (sem gravar a cada mensagem); agrupar mensagens a cada 50 a 100 ms; só enviar quando algo muda (nada de enviar posição 10 vezes por segundo, o que o modelo em salas já evita); desligar a sala (hibernar) assim que a partida acaba ou todos saem; limitar lobbies parados; limitar o número de salas simultâneas.

**Plano de contenção:** contador de uso e aviso "servidor cheio, tente em alguns minutos"; sem isso, quem chegar depois do limite verá erro genérico. Lembrar que o reinício é às 21:00 em Brasília, ou seja, no horário nobre dos jogos.

Os demais componentes (site estático, PWA) são gratuitos em Cloudflare Pages ou equivalente.

