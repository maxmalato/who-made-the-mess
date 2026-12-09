# Quem Bagunçou? (`who-made-the-mess`): especificação técnica para o Claude Code

Pré-requisito: ler `docs/who-made-the-mess-rules.md`. Este documento é a base para implementar a v1. Nomes de código em inglês. A stack é uma proposta que reaproveita a do Trama de Cinco (`five-weave`), a do Enchente na Vila (`village-flood`) e a do Casos da Lupa (`magnifier-cases`); confirmar antes de iniciar. Siga as documentações oficiais de cada tecnologia, arquitetura limpa e segurança por padrão.

Valores marcados **(inicial)** e regras marcadas **(a testar)** no documento de regras são hipóteses. Seus parâmetros ficam em dados de configuração (seção 7), nunca fixos no código.

## 1. Objetivos e fora de escopo (v1)

Objetivos: jogo de dedução social em **tempo real** para 5 a 12 assentos (pessoas ou bots), em um mapa de 9 salas. Papéis Morador e Traquinas, tarefas-puzzle (8 tipos × 3 níveis) com pontos, sustos, travessuras, reunião com chat e votação, papéis especiais (Vigia, Zeladora, Escorregadio), bots e simulação em lote. Modo **mesa + celulares** (TV opcional) e modo **só celulares**. PWA para celular, tablet, desktop e navegador de Smart TV (só a tela da mesa).

Fora de escopo da v1: contas, ranking, movimento contínuo em 2D, voz dentro do app, chat fora da reunião, texto livre fora do chat, vários mapas, mais papéis especiais, "ajuda de colega", tarefa "Xadrez", compras e anúncios.

## 2. Stack proposta

**Confirmada em 09/12/2026** (versões e motivos em `CLAUDE.md`, seção "Stack"). TypeScript estrito, Svelte 5, Vite, `vite-plugin-pwa` (Workbox), pnpm monorepo, Vitest, fast-check, Playwright, axe-core, Cloudflare Workers com um Durable Object por sala (armazenamento SQLite, WebSocket com **API de hibernação**, **alarmes**). Validador de schema para os dados (por exemplo Zod; confirmar). Gerador de QR: biblioteca pequena e mantida (**dependência de produção nova: pedir aprovação**). Sem engine 3D nem canvas: a UI é HTML + SVG.

**Navegadores de Smart TV são antigos** e só importam para a tela da mesa (opcional). Alvo de build conservador (por exemplo `es2017` e CSS com autoprefixer) e **teste em TV real** antes de fechar a etapa da mesa. Na tela da mesa, evite recursos recentes: `gap` em flexbox, `inset`, `aspect-ratio`, `:is()`/`:where()`, `clip-path` para desenhar peças, `structuredClone` e encadeamento opcional sem transpilar. Desenhe fichas de pessoa e ícones em **SVG inline**. Os mockups usam `clip-path`, `inset` e `gap` por rapidez; a implementação não deve copiá-los. **(a testar)**

Funcionalidades de navegador do celular (todas com degradação elegante): **Screen Wake Lock API** (manter a tela ligada na partida; suportada nos principais navegadores desde 2024, **a testar** em iPhone e Android reais), `visibilitychange` e reconexão do WebSocket, **Vibration API** só onde existir (o Safari do iPhone não suporta; nunca depender dela).

## 3. Estrutura sugerida

```
apps/web            Svelte 5 PWA (tela da mesa, tela do jogador com abas, sandbox de desenvolvimento)
apps/server         Worker + Durable Object (sala)
packages/engine     regras puras, mapa, relógio injetado, papéis, reunião, PRNG (sem I/O)
packages/puzzles    geradores, solucionadores e dicas dos 8 tipos × 3 níveis (puro, com semente)
packages/content    dados do mapa, estações, nomes, textos PT-BR e EN, frases prontas, listas de apelidos e de palavras
packages/protocol   tipos de mensagem cliente/servidor
packages/kit        salas, assentos, reconexão, limites, modo mesa (agnóstico de jogo)
packages/bots       botMove e as políticas de Morador e Traquinas
packages/sim        CLI de simulação em lote e relatórios
```

`packages/kit` vem do `five-weave`, do `senhorio-web` e do `village-flood` (ciclo de vida da sala, token de assento com hash, limite de mensagens, expiração, modo mesa, máquina de desconexão). Ele conhece o jogo só por uma interface. **Diferença importante:** este jogo é em **tempo real**, então a interface ganha relógio e prazos:

```ts
interface GameDefinition<State, Action, Event, Config, SeatView, TableView> {
  id: string
  newGame(config: Config, seed: number, now: number): State
  transition(state: State, action: Action, ctx: Ctx): Result<State, Event>
  advance(state: State, now: number): Result<State, Event>      // aplica tudo que venceu até `now`, em ordem
  nextDeadline(state: State): number | null                      // próximo prazo (para o alarme do servidor)
  actorsOf(state: State): SeatId[]                               // em tempo real, todos os vivos podem agir
  viewFor(state: State, seat: SeatId | 'table'): SeatView | TableView   // NÃO é identidade neste jogo
  botMove(view: SeatView, seat: SeatId, skill: BotSkill, now: number): Action | null
}
interface Ctx { now: number }   // ms; relógio injetado, nunca Date.now() dentro do motor
```

O servidor chama `advance` quando um alarme dispara e antes de cada `transition`, de modo que prazos vencidos sempre são aplicados antes da ação do jogador.

## 4. Domínio (`packages/engine`)

```ts
type SeatId = string
type RoomId = 'attic' | 'library' | 'guestRoom' | 'kitchen' | 'hall' | 'diningRoom' | 'basement' | 'conservatory' | 'garage'
type Level = 'easy' | 'medium' | 'hard'
type Side = 'resident' | 'trickster'
type SpecialRole = 'watcher' | 'caretaker' | 'sneaky'
type StationId = string               // 'kitchen-stove', 'hall-bell', ...
type PuzzleType = 'wires' | 'lights' | 'sliding' | 'pipes' | 'sudoku' | 'sequence' | 'vault' | 'words'
type PrankType = 'blackout' | 'doorLock' | 'breakdown'

interface MansionMap {              // dado, em packages/content
  rooms: { id: RoomId; level: Level; grid: [row: number, col: number]; stations: StationDef[] }[]
  doors: [RoomId, RoomId][]                 // 10 portas
  secretPassages: [RoomId, RoomId][]        // 2 passagens
  startRoom: RoomId                         // 'hall'
}
interface StationDef { id: StationId; room: RoomId; kind: 'puzzle' | 'bell' | 'presenceBoard' | 'fuses' | 'valve' }

interface Seat { id: SeatId; kind: 'human' | 'bot'; nickname: string; badge: number /* símbolo: forma, cor, letra (decidido em 09/12/2026) */ }

interface Task { station: StationId; level: Level; basePoints: number; done: boolean; hintsUsed: number; earned: number; decoy: boolean }

interface Player {
  seat: SeatId
  side: Side; special: SpecialRole | null
  alive: boolean; knownEliminated: boolean        // `alive:false` mas `knownEliminated:false` = sombra ainda não achada
  room: RoomId; movingTo: { room: RoomId; arriveAt: number } | null
  tasks: Task[]
  cooldowns: { scare: number; peek: number; presenceBoard: number; secretPassage: number; prank: Record<PrankType, number> }  // timestamps `readyAt`
  bellUsed: boolean
  puzzle: ActivePuzzle | null                     // estação aberta agora
  savedPuzzles: Record<StationId, PuzzleProgress> // progresso guardado ao sair
}

interface Finding { room: RoomId; victim: SeatId }          // sombra ainda não achada

type Effect =
  | { kind: 'blackout'; expiresAt: number }
  | { kind: 'doorLock'; door: [RoomId, RoomId]; expiresAt: number }
  | { kind: 'breakdown'; deadline: number; held: Partial<Record<StationId, { seat: SeatId; since: number }>> }   // chave pela estação da válvula (09/12/2026)

interface Meeting {
  caller: SeatId; reason: 'bell' | 'finding'; findingVictim?: SeatId
  phase: 'opening' | 'chat' | 'vote' | 'result'; phaseEndsAt: number
  chat: ChatMessage[]                              // efêmero: só em memória, descartado no fim
  votes: Record<SeatId, SeatId | 'skip'>
  outcome?: { eliminated: SeatId | null; revealed?: Side }
}

interface GameState {
  config: GameConfig                                // seats, tricksterCount, partyMs, flags (revealRole, chatMode, specialsOn)
  map: MansionMap
  phase: 'lobby' | 'playing' | 'meeting' | 'finished'
  players: Record<SeatId, Player>
  stationPuzzleType: Record<StationId, PuzzleType>  // sorteio por partida
  effects: Effect[]
  findings: Finding[]
  meeting: Meeting | null
  partyEndsAt: number                               // desloca durante reuniões
  protectedUntil: number                            // início protegido
  notices: Notice[]                                 // avisos públicos (últimos N)
  houseProgress: { earned: number; total: number }  // público
  rng: RngState                                     // PRNG com semente; nunca Math.random
  result: { winner: Side; reason: 'tasks' | 'allTricksters' | 'parity' | 'breakdown' | 'clock' } | null
}
```

**Ações** (todas validadas; `transition` recusa com `reason`):

```ts
type Action =
  | { type: 'ready' }                                         // viu o papel
  | { type: 'move'; to: RoomId }                              // andar por uma porta
  | { type: 'secret-passage'; to: RoomId }                    // Traquinas
  | { type: 'open-station'; station: StationId }
  | { type: 'puzzle-move'; station: StationId; move: unknown }        // só tipos "segredo no servidor" (vault, words)
  | { type: 'puzzle-submit'; station: StationId; finalState: unknown } // tipos conferíveis no cliente
  | { type: 'leave-station'; state?: unknown }                         // guarda o progresso (tipos do cliente)
  | { type: 'ask-hint'; station: StationId; telemetry: PuzzleTelemetry; state?: unknown }
  | { type: 'swap-puzzle'; station: StationId }
  | { type: 'fake-task'; station: StationId }                 // Traquinas
  | { type: 'scare'; target: SeatId }                         // Traquinas
  | { type: 'prank'; prank: PrankType; door?: [RoomId, RoomId] }
  | { type: 'repair'; station: StationId; hold: boolean }      // fusíveis / válvula
  | { type: 'use-presence-board' }
  | { type: 'use-ability'; ability: 'peek'; room: RoomId }
  | { type: 'ring-bell' }
  | { type: 'report-finding'; victim: SeatId }
  | { type: 'chat'; text: string }                            // modo livre
  | { type: 'quick-phrase'; phraseId: string; args: string[] } // frases prontas
  | { type: 'vote'; target: SeatId | 'skip' }
  | { type: 'mute'; seat: SeatId }                            // anfitrião
```

**Eventos** são sempre públicos ou **dirigidos** (cada evento declara quem pode vê-lo): `moved` (só para quem estava nas duas salas), `scare-witnessed` (só para quem estava na sala), `task-done`, `hint-ready` (só para quem pediu), `house-progress`, `prank-started`, `prank-ended`, `meeting-started`, `chat-message`, `vote-cast` (só a contagem), `meeting-result`, `player-eliminated`, `game-finished`. O servidor filtra eventos por destinatário usando a mesma função de visibilidade de `viewFor`.

### 4.1 Visões

```ts
interface PublicView {
  phase: GameState['phase']
  partyRemainingMs: number
  houseProgress: { earned: number; total: number }
  alarms: PublicAlarm[]                      // Pane (com prazo), Apagão, porta trancada (sem local)
  roster: { seat: SeatId; nickname: string; token: string; status: 'inGame' | 'eliminated' }[]  // `eliminated` só se conhecido
  tricksterCount: number; tricksterRemaining: number | null   // `null` se a revelação estiver desligada
  notices: Notice[]
  meeting: PublicMeeting | null              // fase, prazo, totais de votos, resultado
  result: GameState['result']
}
interface TableView extends PublicView {}     // sem posições, sem papéis
interface SeatView extends PublicView {
  me: { seat: SeatId; side: Side; special: SpecialRole | null; partners: SeatId[] /* só Traquinas */; alive: boolean }
  room: { id: RoomId; level: Level; people: PersonInRoom[] /* nomes ou 'someone' no Apagão */; doors: DoorView[]; stations: StationView[]; finding: { victim: SeatId } | null }
  tasks: TaskView[]                          // só as minhas
  puzzle: PuzzleView | null                  // só o puzzle aberto: parte pública, estado guardado, pausa e dica (sem solução nem segredo)
  abilities: AbilityView[]                   // descansos próprios
  pranks: PrankView[] | null                 // só Traquinas
  chat: ChatMessage[] | null                 // só durante a reunião
  legal: LegalActions                        // derivado só da minha visão
}
```

O estado guarda `now` (instante do último passo aplicado); `viewFor(state, viewer)` usa esse relógio, e o servidor sempre chama `advance` antes de montar as visões. `eventsFor(events, viewer)` filtra os eventos com a mesma regra. `viewFor(state, seat)` **não** traz posição, papel, tarefas ou descansos de outras pessoas. `viewFor(state, 'table')` não traz nada privado. `legal` é conveniência; o servidor **sempre revalida**. Durante o Apagão, `people` dos Moradores traz `someone` sem nome nem símbolo.

## 5. Regras como funções

Todas puras, sem I/O, sem `Date`, sem `Math.random`. Aleatoriedade só pelo PRNG do estado (por exemplo `mulberry32` ou `sfc32` com semente; confirmar).

- `assignRoles(seats, rules, rng)`, `assignTasks(map, players, rules, rng)` (2 fáceis + 2 médias + 2 difíceis, 6 estações diferentes por Morador, 6 tarefas de fachada por Traquinas), `drawStationPuzzleTypes(map, rules, rng)` (duas estações da mesma sala sem repetir tipo; uma pessoa com no máximo 2 do mesmo tipo entre as 6 tarefas).
- `totalPoints(players)`, `pointsFor(task)` (pontos do nível menos o desconto de dica `hints.pointPenalty`, com mínimo de 1; hoje o desconto é 0, decisão de 09/12/2026).
- `neighbors(map, room, effects)`: portas livres, considerando `doorLock`. `canScare(state, actor, target, now)`: Traquinas vivo, alvo Morador vivo na mesma sala, descanso e início protegido respeitados.
- `visiblePeople(state, viewer)`: quem o assento enxerga na própria sala; "alguém" para Moradores durante o Apagão; sombra enxerga como um vivo.
- `checkWin(state)`: Moradores com `earned === total` ou todos os Traquinas eliminados; Traquinas com `tricksterAlive >= residentAlive`, Pane vencida ou relógio zerado. Ordem de precedência dos testes documentada e testada (regras, seção 10: todos os Traquinas eliminados, casa 100%, igualdade, Pane, relógio; prazos antes de ações no mesmo ms).
- `tallyVotes(votes)`: mais votado, com Pular contando como candidato; Pular mais votado ou empate no topo = ninguém.
- `chooseHintKind(telemetry, progress, rules)` (tabela da seção 6.4 das regras; implementado na Etapa 3) e `sanitizeTelemetry(raw)`. O custo da dica é aplicado na transição `ask-hint` (1ª grátis; depois espera de `hints.waitMs`, que `advance` encerra).

**`newGame(config, data, seed, now)`:** (`data` = `{ rules, map }`, já validados pelo `content`) valida o número de pessoas; calcula `tricksterCount`; sorteia papéis, especiais e tarefas; sorteia os tipos de puzzle por estação; todos no Hall; define `protectedUntil` e `partyEndsAt`; devolve estado e evento de início.

**`transition(state, seat, action, ctx)`:** (implementado assim na Etapa 1: o assento que age é um parâmetro; o `kit` adapta à `GameDefinition`.) devolve `{ ok: true, state, events } | { ok: false, reason }` e **nunca muta a entrada**. Antes de aplicar, chama `advance(state, ctx.now)`. Razões incluem: `wrong-phase`, `not-alive`, `not-trickster`, `cooldown`, `protected-start`, `not-in-same-room`, `door-locked`, `already-moving`, `station-not-here`, `puzzle-invalid`, `puzzle-paused`, `hint-pending`, `rate-limited`, `muted`, `chat-off`, `bell-used`.

**`advance(state, now)`:** aplica, em ordem de prazo e sem lacunas, tudo que venceu: chegadas de caminhada, fim de Apagão e Porta trancada, falha da Pane, fim do relógio da festa, mudança de fase da reunião, conclusão de consertos mantidos, fim da espera da dica e da troca de puzzle. Reunião **desloca** (`+duração`) o relógio da festa e todos os `readyAt` e `expiresAt` pendentes. `nextDeadline(state)` devolve o menor prazo pendente.

Casos de borda a testar: ação no mesmo ms de um prazo; vários prazos vencidos de uma vez (servidor "dormiu"); reunião aberta no mesmo instante de um susto; sombra achada depois de a partida acabar por igualdade; Traquinas que sai e volta durante Pane.

## 6. Puzzles (`packages/puzzles`)

Cada tipo é um módulo **puro, com semente**, com a mesma interface (implementada na Etapa 3, `packages/puzzles/src/core.ts`):

```ts
interface PuzzleDef<Inst, View, St, Move> {
  type: PuzzleType
  kind: 'client-verifiable' | 'server-secret'
  generate(level, seed, params, deps): Inst    // sempre resolvível por construção; `deps.words` = lista curada
  view(inst): View                            // parte pública (o que o celular recebe); nunca o segredo
  initial(inst): St
  parseState(inst, raw): St | null            // estado vindo do cliente, conferido
  parseMove(raw): Move | null
  apply(inst, st, move): St | null            // pura; `null` = jogada não vale
  isSolved(inst, st): boolean
  progress(inst, st): number                  // 0..1, para "falta pouco"
  isMistake(inst, before, move): boolean
  solve(view, st): Move[] | null              // SOLUCIONADOR PÚBLICO: só com a parte pública (bots e testes)
  reveal(inst, st): { data, state }           // ajuda "revela um acerto"
  region(inst, st): number[]                  // ajuda "lembra a regra" (casas a destacar)
  restart(inst, st): St                       // ajuda "recomeçar de um ponto bom"
  local: { apply(view, st, move); isSolved(view, st) } | null   // jogar no celular só com a parte pública
}
```

- **Motor sem dependência de puzzles:** o motor define só o contrato opaco `PuzzleEngine` / `PuzzleRegistry` (`packages/engine/src/puzzle.ts`) e recebe o registro em `ctx.puzzles` (`transition(state, seat, action, { now, puzzles })`). Quem monta a partida (servidor, sandbox, simulação) chama `createPuzzleRegistry({ words })`. `advance` e `viewFor` não precisam do registro: a parte pública é guardada junto com a instância.
- **Geração:** a partir da solução (Luzes: toques distintos a partir do apagado; Deslizante: passeio aleatório a partir do resolvido; Fios: cores embaralhadas, nunca já alinhadas; Encanamento: caminho aleatório com retas e curvas, peças em volta e giros aleatórios, e só vale desenho que o solucionador público resolve com pouca busca; Sudoku mini: grade completa e remoção de dados mantendo solução **única**; Sequência: botões aleatórios sem repetir o anterior; Cofre e Palavras: segredo sorteado). Nunca há puzzle impossível.
- **Instância:** criada ao abrir a estação pela primeira vez, com semente `deriveSeed(semente da partida, estação, assento, troca)`. Fica em `Task.puzzle` (instância, parte pública, estado guardado, erros seguidos, dica pendente, fim da troca) e **nunca sai do servidor**; `viewFor` manda só `PuzzleView` (parte pública, estado, pausa, dica quando chega) e só para quem está jogando. Ao concluir, a instância é apagada.
- **`client-verifiable`:** o celular joga localmente com `localPuzzle(type)` e envia `puzzle-submit` com o estado final; o servidor roda `verify` (que confere a forma do estado e `isSolved`). Ao sair, `leave-station` leva o estado, que o servidor confere e guarda. Poucas mensagens por tarefa.
- **`server-secret`** (Cofre, Palavras): o segredo **nunca** sai do servidor; cada tentativa é uma mensagem `puzzle-move`, e o estado devolvido traz só as respostas de cada tentativa. Cofre: por dígito, certo, maior ou menor **(a testar)**. Palavras: tentativa com as mesmas letras em outra ordem; por posição, certa ou não **(a testar)**.
- **Dica:** `ask-hint` leva a telemetria do cliente (tempo parado, erros, repetições), conferida por `sanitizeTelemetry`; nos tipos com segredo, os erros são os contados no servidor. `chooseHintKind` escolhe, nesta ordem **(a testar)**: repetição em laço → recomeçar; erros seguidos → revela um acerto; progresso acima de `hints.almostProgress` → "falta pouco"; parada acima de `hints.idleMs` → lembra a regra; sem sinal → revela um acerto. O custo: 1ª grátis e na hora; depois o puzzle para por `hints.waitMs` e a dica só aparece quando a espera acaba (sem tirar pontos). A telemetria só afeta a ajuda: um cliente que minta apenas recebe dica menos útil.
- **Trocar puzzle:** nova instância do mesmo tipo e nível, dicas voltam a zero, puzzle parado por `swapPuzzleWaitMs`.
- **Parâmetros por nível** (tamanhos, quantidades) vivem em dados (`rules.puzzleParams`, validados por `puzzleParamsSchema`).
- **Palavras:** lista PT-BR curada em `packages/content/src/data/words.json` (4, 5 e 6 letras, só A a Z, sem acento nem cedilha, sem duas palavras anagramas), validada por `wordListSchema`; revisão manual do dono do projeto pendente. **(a testar)**
- **Relatório de dificuldade:** `pnpm --filter @who-made-the-mess/sim puzzle:report [sementes]` roda o gerador e o solucionador público em lote e grava `docs/puzzle-report.md` e `.json`: falhas (precisa ser 0), passos, tempo estimado (hipótese) e CPU de gerar e resolver.

## 7. Dados de configuração

Tudo que as regras marcam **(inicial)** vive em dados validados por schema, não no código:

```ts
interface RulesData {
  players: { min: 5; max: 12; minHumans: 3 }
  tricksterCountByPlayers: Record<number, 1 | 2 | 3>      // {5:1,6:1,7:1,8:2,9:2,10:2,11:3,12:3}
  partyDurationsMs: { default: 720000; options: [600000, 720000, 900000] }
  walkMs: 2000; secretPassageMs: 1000; startProtectionMs: 45000
  scare: { cooldownMs: 30000; afterMeetingCooldownMs: 20000 }
  bell: { usesPerSeat: 1 }
  meeting: { openingMs: 3000; chatMs: 90000; voteMs: 30000; resultMs: 10000; cancelsEffects: true; endVoteWhenAllVoted: true }
  tasks: { perResident: { easy: 2; medium: 2; hard: 2 }; decoyPerTrickster: 6; decoyMs: 3000 }
  points: { easy: 1; medium: 2; hard: 3 }
  hints: { freeCount: 1; waitMs: 10000; pointPenalty: 0; minPoints: 1; offerAfterMistakes: 3; idleMs: 20000; almostProgress: 0.8; loopRepeats: 3 }
  puzzleParams: Record<PuzzleType, Record<Level, Record<string, number>>>   // ex.: wires.easy = { pairs: 3 }
  swapPuzzleWaitMs: 15000
  pranks: {
    blackout: { durationMs: 30000; cooldownMs: 45000 }
    doorLock: { durationMs: 20000; cooldownMs: 40000 }
    breakdown: { deadlineMs: 45000; cooldownMs: 90000; holdMs: 3000; maxPerMatch: 2; blockedLastMs: 60000 }
    secretPassage: { cooldownMs: 10000 }
  }
  repair: { fusesHoldMs: 4000; valveHoldMs: 3000 }
  presenceBoard: { viewMs: 5000; cooldownMs: 20000 }
  abilities: { peek: { viewMs: 5000; cooldownMs: 40000 }; quickHands: { repairFactor: 0.5 } }
  chat: { maxLength: 120; minIntervalMs: 1500; modes: ['free', 'phrasesOnly', 'off'] }
  awayToBotMs: 20000
  roomTtlMs: 43200000
}
interface BotData { resident: { taskPace: number; mistakeRate: number }; trickster: { scareChance: number; prankChance: number } }
```

Os dados do mapa (`MansionMap`), dos níveis por sala, das estações, dos nomes das estações (por exemplo "Fogão", "Despensa"), das frases prontas e dos textos PT-BR e EN ficam em `packages/content`. `appName` é uma constante única de i18n.

## 8. Protocolo e salas

- Reaproveitar o protocolo do `kit`: código de sala **sempre de 6 caracteres**, token de assento guardado como hash SHA-256, limite de mensagens por conexão (em tempo real, calibrar: **mais alto** que os 40 por 10 s dos jogos em turnos, por causa dos puzzles; a regra do Trama de Cinco não basta), expiração de 12 h, assento de mesa com token próprio.
- **Fluxo:** a sala é criada pela **mesa** (se `canShowTable(window.screen)`) ou pelo **celular do anfitrião** (modo sem TV). A mesa mostra código, endereço curto e **QR sempre**. Cada celular entra com o código (`join`), recebe apelido e token. O primeiro assento é o anfitrião.
- **Lobby (fase `lobby`):** `set-options` (duração, papéis especiais, modo do chat, revelação), `add-bot`, `remove-bot`, `reroll-nickname`, `start`. O servidor valida o número de pessoas e chama `newGame`. Novos assentos só entram no lobby.
- **Partida:** `action` (de qualquer assento vivo ou sombra, conforme a regra), `state` (resultado de `viewFor` mais os eventos filtrados por destinatário), `resync` (visão completa na reconexão) e eventos de desconexão (`seat-away`, `bot-took-over`, `player-returned`, `table-away`, `table-back`).
- **Agrupamento:** o servidor agrupa atualizações em janelas de **50 a 100 ms** (recomendação da Cloudflare) e só envia quando algo muda; **não há** envio periódico de posição.
- O servidor guarda o estado completo e **só envia `viewFor`**. Nenhuma mensagem, log ou erro pode conter papel, posição, tarefas ou descansos alheios, nem a semente, nem o segredo de um puzzle.
- A semente é gerada no servidor. Sem contas, só apelido gerado por listas. Nada de dado pessoal em logs.

## 9. Servidor, tempo e hospedagem

- **Um Durable Object por sala.** O estado vive em memória e é gravado no armazenamento SQLite **só em eventos-chave** e a cada cerca de 30 s (para sobreviver a reinício). A cada mudança de estado, o servidor chama `nextDeadline` e agenda o **alarme** do objeto para esse instante; ao disparar, roda `advance(now)` e envia o resultado. O relógio vem do servidor; o do cliente só serve para exibir contagens (corrigido por `serverNow` no `resync`).
- **Hibernação:** use a API de hibernação de WebSocket. **Durante uma partida a sala fica acordada** (por causa dos alarmes e das ações); no lobby parado e depois do fim, ela hiberna. Encerre a sala (apague o alarme) logo que a partida acaba ou todos saem.
- **Plano gratuito (Workers Free), conferido em 08/12/2026:** 100.000 requisições/dia; **13.000 GB-s de duração/dia**; só Durable Objects com SQLite; mensagens WebSocket recebidas contam na razão de **20 para 1** (enviadas e pings não contam); cada objeto é cobrado como 128 MB; ao passar de qualquer limite, as operações daquele tipo falham até o reinício às **00:00 UTC (21:00 em Brasília)**.
- **Estimativas (hipóteses; medir na Etapa 6):** duração ≈ 13.000 GB-s ÷ 0,128 GB ≈ 101.000 s de sala acordada por dia ≈ **80 a 110 partidas por dia**; requisições ≈ 150 a 250 por partida ≈ **400 a 600 partidas por dia**; escritas no banco desprezíveis. **O gargalo é a duração.** Plano pago do Workers (cerca de US$ 5/mês; confirmar na página de preços) resolve se o jogo crescer.
- **Plano escolhido (09/12/2026):** plano gratuito. Na Etapa 6, conferir também o **limite de CPU** por requisição, mensagem WebSocket e alarme na documentação oficial e medir no Worker o pior caso de gerar um puzzle (relatório da Etapa 3: cerca de 21 ms para um Encanamento difícil e 11 ms para um Sudoku difícil, na máquina de desenvolvimento). Se não couber, ajustar `puzzleParams` ou gerar a instância fora do caminho da ação.
- **Plano de contenção:** contador de uso; se a criação de sala falhar por limite, mostrar "servidor cheio, tente em alguns minutos" (e não um erro genérico); limitar salas simultâneas e lobbies parados.

## 10. Desconexão e bots

Máquina de estados por assento humano, do `kit`: `connected` → `away` → `bot-controlled` (após cerca de **20 s**) → `returning` → `connected` (no próximo momento seguro). Eventos `bot-took-over` e `player-returned` alimentam os avisos. Na reunião, voto ausente conta como Pular. A mesa desconectada **não** pausa a partida; `table-away` e `table-back` só geram aviso. **(a testar)**

`packages/bots`, funções puras sobre `SeatView`:

- `botMove({ view, map, skill, memory, now, rolls })`: devolve `{ action, memory }` (ação ou `null` = esperar). Pura e determinística para a mesma entrada; os números aleatórios (`rolls`) vêm de um PRNG com semente de quem roda o bot. A **memória** (`BotMemory`) guarda só o que a própria tela mostrou: onde e quando viu cada pessoa, quem estava na sala na decisão anterior (para perceber um susto visto), a suspeita sobre cada pessoa, o tempo já gasto em cada puzzle largado no meio e o destino atual. Quem roda o bot guarda a memória entre as decisões.
- **Bot Morador:** avisa o achado na hora; na Pane, quem está numa sala de válvula segura ali e os outros se dividem entre as duas válvulas pela ordem dos assentos (destino mantido até chegar); no Apagão, parte vai aos fusíveis; o Vigia espia de vez em quando; quem **viu** um susto e o culpado continua na partida vai ao Hall tocar o sino; no resto do tempo, faz a tarefa mais perto pelo caminho mais curto e resolve o puzzle com o **solucionador público**, no tempo-meta do nível (`skill.solveMs`), guardando o progresso ao sair.
- **Bot Traquinas:** dá susto só a sós com um Morador e com o descanso pronto (com `scareChance`) e depois foge para a sala mais longe (pela passagem secreta, se ela ajudar); usa travessuras por probabilidade; faz tarefas de fachada; passeia.
- **Reunião:** quem foi visto na sala do achado pouco antes (`sightingMs`) ganha suspeita. Com `skill.talk`, cada bot usa até duas **frases prontas**: o Morador conta o último avistamento na sala do achado ("Vi X na sala") e acusa quem passou do limite ("Acho que é X"); o Traquinas, às vezes (`lieChance`), acusa um Morador ao acaso. Cada acusação lida soma `trustWeight`; quem é acusado sendo Morador passa a suspeitar de quem acusou. O voto vai para a maior suspeita acima de `voteThreshold`, ou Pular. O Traquinas acompanha a acusação mais forte contra um Morador (nunca contra parceiro).
- Os bots usam **só** a própria visão. O bot é régua de equilíbrio **mecânico**: as frases prontas são o único canal de informação entre eles; **não** simulam conversa livre, confiança nem leitura de comportamento.

## 11. UI (Svelte 5)

Telas (alinhadas aos mockups em `docs/mockups/`):

- **Celular (jogador), 3 abas no rodapé: Sala · Tarefas · Casa**, com **alerta fixo no topo** (Pane, Apagão etc., com contagem). **Sala:** nome e nível da sala, quem está com você, estações (com pontos do nível), portas ("Ir ao Hall, 2 s"), habilidade. **Tarefas:** suas 6 tarefas, estado e pontos. **Casa:** barra de pontos, relógio, número de Traquinas, quem está na partida, avisos (com selo de novos). Telas: papel em segredo ("segure para ver"), tarefa-puzzle com dica, painel do Traquinas, eliminado (sombra), reunião (chat), votação, resultado, Vigia espiando, fim da partida.
- **Mesa (tela grande, opcional):** lobby (QR, código), casa em jogo (só público), reunião e resultado, fim da partida. **Nunca** mostra posições.
- **Sandbox de desenvolvimento** (só em desenvolvimento): uma página que mostra a mesa e vários celulares lado a lado, ligados ao **mesmo motor em memória** (com um relógio acelerável e pausável) e com bots, para testar sem aparelhos e para o **protótipo de sensação** (Etapa 2). Não é parte do produto. Para o protótipo com pessoas de verdade, há também um **modo em rede local** (só `vite dev`): um plugin do Vite roda o mesmo anfitrião em memória no servidor de desenvolvimento e usa o canal WebSocket do Vite; a mesa (`#/host`) recebe só a `TableView` e cada celular (`#/play`) só a própria `SeatView` e os próprios eventos. Não tem autenticação e serve só em rede de confiança; o servidor de verdade é a Etapa 6. Guia: `docs/feel-prototype.md`.

Componentes sugeridos: `PlayerToken` (forma, cor, letra), `RoomPanel`, `StationButton`, `DoorButton`, `TaskList`, `HouseBar`, `AlarmBanner`, `PartyClock`, `Roster`, `NoticeFeed`, `TabBar`, `PuzzleHost` (um componente por tipo de puzzle), `HintPanel`, `TricksterPanel`, `MeetingChat`, `QuickPhrases`, `VoteList`, `ResultCard`, `LobbyPanel`, `QrBlock`, `ToastNotice`.

Regras de UI:

- A sala mostra **só** o que a visão permite. A mesa e a aba Casa **nunca** mostram posições, papéis ou tarefas alheias.
- O nível da sala e os pontos aparecem na estação ("Médio · 2 pontos"). **Não existe nível de jogador na interface.**
- Alvos de toque de pelo menos 44 px; botões principais de 56 a 64 px; no puzzle, a área de jogo ocupa a tela e o teclado do celular não cobre os controles (campo do chat fixo no fim, testar com teclado aberto).
- Alarmes e prazos sempre com **texto + contagem + cor** (nunca só cor). Vibração só onde existir, sempre com alerta visual.
- Vez, avisos e alarmes em `aria-live`. `prefers-reduced-motion` respeitado. PT-BR e EN. Leitura fácil para 8 anos.
- Texto da mesa legível a 3 m (corpo de pelo menos 18 px na base 1280 × 720).

### 11.1 Tokens e peças dos mockups

Mockups: `docs/mockups/` (PNG e PDF) e `docs/mockups/source/` (código-fonte).

| Token | Valor |
| --- | --- |
| Fundo, painel, painel 2, borda | `#161A33`, `#232A52`, `#2E3768`, `#4A5496` |
| Porta, destaque secundário | `#7C87D6`, `#5ED3F3` |
| Texto, texto secundário | `#FFF4DC`, `#D9DDFB` e `#B9C0EE` |
| Amarelo (destaque, botão principal) | `#FFC857` |
| Verde (feito, barra) | `#7BE0A4` |
| Alarme (Pane) | `#FF7A59` (texto escuro) |
| Traquinas | rosa `#F472B6` |
| Níveis | Fácil `#7BE0A4`, Médio `#5ED3F3`, Difícil `#FF8A7A` |
| Fontes | Fredoka (títulos), Nunito (texto) |

**Fichas de pessoa** (forma + cor + letra, nunca só cor): A círculo `#FF8A7A`; B quadrado arredondado `#7FB2FF`; C triângulo `#FFD166`; D losango `#7BE0A4`; E hexágono `#F4A6D7`; F octógono `#8D96C4` (o `#6B739E` do mockup não dava contraste de 4,5:1 com a letra; o cinza `#6B739E` fica só para eliminado); G escudo `#B9A4FF`; H cruz `#5ED3F3`. Os outros 4, para 12 pessoas, entraram provisórios na Etapa 5 (I pentágono, J estrela, K coração, L divisa) e têm a arte final na Etapa 8. Eliminado: ficha em cinza, borda tracejada e texto "eliminado".

Os mockups usam `clip-path` por rapidez; a implementação usa SVG (seção 2).

## 12. Testes

- **Unidade:** `assignRoles`, `assignTasks` (2 + 2 + 2, 6 estações diferentes, fachada para Traquinas), `drawStationPuzzleTypes` (sem repetir na sala, no máximo 2 do mesmo tipo por pessoa), `canScare` (mesma sala, descanso, início protegido, alvo vivo), `visiblePeople` (Apagão, sombra), `checkWin` (todas as condições e a ordem de precedência), `tallyVotes` (empate, Pular), fim antecipado da votação (todos votaram; não encerra com sombra ainda não achada), caminhada e portas trancadas, passagens secretas, Apagão/Porta/Pane (incluindo as duas válvulas ao mesmo tempo e a falha por prazo), reunião (fases, deslocamento de relógio e prazos, voltar ao Hall, cancelar efeitos), chat (limite, ritmo, só vivos escrevem, modos, silenciar), pontos (barra, desconto de dica com mínimo de 1, "duas pessoas na mesma estação"), dica (cada tipo de ajuda), `advance` com vários prazos vencidos de uma vez.
- **Propriedades (fast-check):**
  - `transition` e `advance` nunca mutam a entrada;
  - mesma semente e mesmas ações com o mesmo relógio falso geram o mesmo resultado (replay);
  - `earned ≤ total` sempre e `earned` nunca diminui;
  - cada Morador tem exatamente 2 + 2 + 2 tarefas em 6 estações diferentes;
  - cada pessoa está em exatamente uma sala ou em caminhada;
  - ninguém vê alguém de outra sala;
  - um prazo nunca é aplicado duas vezes;
  - a soma de Traquinas e Moradores vivos nunca passa do número de assentos;
  - `viewFor` nunca vaza (ver abaixo).
- **Puzzles (fast-check):** para cada tipo e nível e para muitas sementes: `generate` sempre produz puzzle resolvível; o solucionador resolve; `verify(isSolved)` coerente; `hint` aplicada nunca piora o estado; Sudoku mini com solução única; Palavras só com palavras da lista curada. Relatório de dificuldade (passos mínimos e tempo estimado).
- **Vazamento:** construir um estado com papéis, posições, tarefas e descansos reconhecíveis; serializar `viewFor` para **cada assento** e para a **mesa**; garantir que ninguém vê papel, posição, tarefas ou descansos alheios (exceto os parceiros do Traquinas e o que a regra permite, como a lista de pessoas na própria sala); que a semente e o segredo do Cofre e das Palavras não aparecem; que a identidade de quem levou susto só aparece depois do achado; que o chat só chega a quem está na reunião. O mesmo teste roda no servidor sobre as mensagens enviadas (inclusive `events` filtrados por destinatário). **Obrigatório nos dois modos (mesa e só celulares).**
- **Simulação (`packages/sim`, fora do `pnpm test`):** 10.000 partidas por número de pessoas com bots e sementes fixas (`simulate`, em paralelo com `worker_threads`). Métricas: vitória por tipo (pontos, voto, igualdade, Pane, relógio), duração, número de reuniões, uso de cada travessura, encontros a sós (chance de susto) por fase, tempo mediano por tarefa e nível, pontos feitos por sombras. Relatório em tabela e em JSON versionado (`docs/sim-report.md` e `.json`). Cenários de calibração com valores trocados só nos dados (`calibration`, `docs/sim-calibration.md`). As metas ficam em dados (`packages/content/src/data/sim-targets.json`, regras, seção 13). Uma versão reduzida (`simulate:check`) roda na CI e **quebra o build** se uma meta sair do intervalo; as diferenças já explicadas num ponto em aberto das regras ficam em `ci.knownGaps` e aparecem no relatório sem quebrar o build.
- **E2E (Playwright):** criar sala por celular (sem TV) e por mesa (tablet); entrar com vários celulares; lobby (opções, bots); partida curta (fachada, tarefa com dica, sair e voltar, susto, achado, reunião com chat, votação, resultado); Apagão, Porta trancada e Pane; desconexão com bot assumindo e volta; mesa que cai e volta.
- **Acessibilidade (axe-core):** todas as telas. **Aparelhos reais:** celular (iPhone e Android; Wake Lock, tela apagando, reconexão), tablet, notebook e **navegador de Smart TV** (se a mesa for suportada), com 12 conexões.

## 13. Pontos de extensão (depois da v1)

- Mais **mapas** e temas (o motor lê `MansionMap`); mais **papéis especiais** (dados); **ajuda de colega**; tarefa **Xadrez** (recorte offline de base livre); "frases prontas" para jogo à distância sem chat livre; modo de rodadas simultâneas (plano B).

## 14. Segurança e privacidade

- Princípio do menor privilégio. Validar toda ação no servidor. O servidor é a única fonte da verdade (papéis, posições, tarefas, segredos de puzzle, semente).
- Token de assento só como hash. Limites de frequência por conexão e por tentativa de entrada em sala (código de 6 caracteres). Sala expira em 12 h.
- **Chat:** texto puro (renderizar sempre como texto, nunca como HTML), 120 caracteres, limite de ritmo, filtro de palavras (melhor esforço), silenciar pelo anfitrião, **sem persistência** (nem em logs). Identidade sempre do servidor.
- Sem dados pessoais (apelido por listas) e sem credenciais no repositório (variáveis de ambiente e `wrangler secret`; `.env.example` só com valores fictícios).
- Nenhum log com papel, posição, tarefas, semente ou mensagem de chat. Erros devolvidos ao cliente não citam esses dados.
- Sem rastreadores, anúncios ou compras. LGPD e ECA Digital: revisão com advogado antes da publicação (principalmente pelo chat livre).
- Em exemplos e testes, usar apenas dados fictícios (apelidos como "Raposa Atenta"; nomes de teste Ana, Bruno, Carla, Diego, Elisa, Fábio, Gabi, Hugo; endereços de exemplo `example.com`).

## 15. Marcos sugeridos

Veja `docs/ROADMAP.md`, que detalha as etapas, o critério de "pronto" de cada uma e o portão do **protótipo de sensação** antes de qualquer tela final.
