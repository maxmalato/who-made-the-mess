# Quem Bagunçou? (`who-made-the-mess`): especificação técnica para o Claude Code

Pré-requisito: ler `docs/who-made-the-mess-rules.md`. Este documento é a base para implementar a v1. Nomes de código em inglês. A stack é uma proposta que reaproveita a do Trama de Cinco (`five-weave`), a do Enchente na Vila (`village-flood`) e a do Casos da Lupa (`magnifier-cases`); confirmar antes de iniciar. Siga as documentações oficiais de cada tecnologia, arquitetura limpa e segurança por padrão.

Valores marcados **(inicial)** e regras marcadas **(a testar)** no documento de regras são hipóteses. Seus parâmetros ficam em dados de configuração (seção 7), nunca fixos no código.

## 1. Objetivos e fora de escopo (v1)

Objetivos: jogo de dedução social em **tempo real** para 5 a 12 assentos (pessoas ou bots), em um mapa de 9 salas. Papéis Morador e Traquinas, tarefas-puzzle (8 tipos × 3 níveis) com pontos, sustos, travessuras, reunião com chat e votação, papéis especiais (Vigia, Zeladora, Escorregadio), bots e simulação em lote. Modo **mesa + celulares** (TV opcional) e modo **só celulares**. PWA para celular, tablet, desktop e navegador de Smart TV (só a tela da mesa).

Fora de escopo da v1: contas, ranking, movimento contínuo em 2D, voz dentro do app, chat fora da reunião, texto livre fora do chat, vários mapas, mais papéis especiais, "ajuda de colega", tarefa "Xadrez", compras e anúncios.

## 2. Stack proposta

**Confirmada em 09/12/2026** (versões e motivos em `CLAUDE.md`, seção "Stack"). TypeScript estrito, Svelte 5, Vite, `vite-plugin-pwa` (Workbox), pnpm monorepo, Vitest, fast-check, Playwright, axe-core, Cloudflare Workers com um Durable Object por sala (armazenamento SQLite, WebSocket com **API de hibernação**, **alarmes**). Validador de schema para os dados (por exemplo Zod; confirmar). Gerador de QR: biblioteca pequena e mantida (**dependência de produção nova: pedir aprovação**). Sem engine 3D nem canvas: a UI é HTML + SVG.

**Navegadores de Smart TV são antigos** e só importam para a tela da mesa (opcional). **Alvo mínimo: Chromium 69** (TVs de cerca de 2020, como Tizen 5.5 e webOS 5; definido na Etapa 7, **a testar** em TV real). Antes disso, o navegador nem roda módulos ES com `BigInt`, que o app usa ao carregar. Como isso é garantido:

- **JS:** build com alvo `es2017` (o Vite transpila a sintaxe). O runtime do Svelte 5 e o Zod usam APIs mais novas já ao carregar (`globalThis`, `queueMicrotask`, `Object.fromEntries`, `String.prototype.replaceAll`), então `apps/web/src/lib/legacy.ts` traz **polyfills próprios** (sem dependência), importados antes de tudo em `main.ts`.
- **CSS:** o Svelte 5 escreve os seletores com escopo como `.a li:where(.svelte-x)`, que o Chromium anterior ao 88 descarta. Um plugin PostCSS no `vite.config.ts` troca por `.a li.svelte-x` (como no Svelte 4); a comparação de capturas de todas as telas da galeria antes e depois não mostrou nenhuma diferença. O foco visível usa `:focus` com `:focus:not(:focus-visible)`, porque a TV é navegada pelo controle remoto.
- **Proibido no CSS** (a regra inteira some na TV): `gap` em flexbox, `inset`, `aspect-ratio`, `:is()`/`:where()`/`:has()`, `min()`/`max()`/`clamp()`, `clip-path` para desenhar peças, `@container`, `@layer`, `color-mix()`, `translate`/`rotate`/`scale` como propriedades; `100dvh` só com fallback em `100vh` antes. Desenhe fichas de pessoa e ícones em **SVG inline**. Os mockups usam alguns desses recursos por rapidez; a implementação não deve copiá-los.
- **Conferência automática:** `scripts/check-legacy.mjs` roda depois de todo `vite build` (JS precisa ser ES2017 válido; CSS sem os recursos proibidos) e o E2E `online/tv.spec.ts` joga com a mesa num navegador sem as APIs posteriores ao Chromium 69.

Funcionalidades de navegador do celular (todas com degradação elegante): **Screen Wake Lock API** (manter a tela ligada na partida, no celular e na mesa; pedida de novo ao voltar para a página; só com HTTPS; sem ela, o lobby mostra uma dica; suportada nos principais navegadores desde 2024, **a testar** em iPhone e Android reais), `visibilitychange` e reconexão do WebSocket, **Vibration API** só onde existir (o Safari do iPhone não suporta; nunca depender dela).

## 3. Estrutura sugerida

```
apps/web            Svelte 5 PWA (tela da mesa, tela do jogador com abas, sandbox de desenvolvimento)
apps/server         Worker + Durable Object (sala)
packages/engine     regras puras, mapa, relógio injetado, papéis, reunião, PRNG (sem I/O)
packages/puzzles    geradores, solucionadores e dicas dos 8 tipos × 3 níveis (puro, com semente)
packages/content    dados do mapa, estações, nomes, textos PT-BR e EN, frases prontas, listas de apelidos (bots), de palavras e de palavras bloqueadas, conferência do nome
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
interface TableView extends PublicView {}     // sem posições, sem papéis (o mapa da mesa usa só o mapa fixo e os alarmes)
interface SeatView extends PublicView {
  me: { seat: SeatId; side: Side; special: SpecialRole | null; partners: SeatId[] /* só Traquinas */; alive: boolean }
  room: { id: RoomId; level: Level; people: PersonInRoom[] /* nomes ou 'someone' no Apagão */; doors: DoorView[]; stations: StationView[]; finding: { victim: SeatId } | null }
  tasks: TaskView[]                          // só as minhas
  puzzle: PuzzleView | null                  // só o puzzle aberto: parte pública, estado guardado, pausa e dica (sem solução nem segredo)
  abilities: AbilityView[]                   // descansos próprios
  pranks: PrankView[] | null                 // só Traquinas
  repair: RepairView | null                  // fusível ou válvula que eu seguro: { station, waiting: true } ou { station, waiting: false, startedAt, doneAt }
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

**`transition(state, seat, action, ctx)`:** (implementado assim na Etapa 1: o assento que age é um parâmetro; o `kit` adapta à `GameDefinition`.) devolve `{ ok: true, state, events } | { ok: false, reason }` e **nunca muta a entrada**. Antes de aplicar, chama `advance(state, ctx.now)`. Razões incluem: `invalid-target` (inclusive votar em si mesmo), `wrong-phase`, `not-alive`, `not-trickster`, `cooldown`, `protected-start`, `not-in-same-room`, `door-locked`, `already-moving`, `station-not-here`, `puzzle-invalid`, `puzzle-paused`, `hint-pending`, `rate-limited`, `muted`, `chat-off`, `bell-used`.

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
  partyDurationsMs: { default: 900000; options: [600000, 900000, 1200000] }
  walkMs: 2000; secretPassageMs: 1000; startProtectionMs: 45000
  scare: { cooldownMs: 30000; afterMeetingCooldownMs: 20000 }
  bell: { usesPerSeat: 1 }
  meeting: { openingMs: 3000; chatMs: 60000; voteMs: 30000; resultMs: 10000; cancelsEffects: true; endVoteWhenAllVoted: true }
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

Implementado na Etapa 6 (`packages/protocol`, `packages/kit` e `apps/server`). Valores em `packages/content/src/data/room.json` (todos **(inicial)**).

- **Código de sala:** 6 caracteres do alfabeto `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (sem 0/O, 1/I/L), sorteado no servidor com `crypto.getRandomValues` (amostragem com rejeição). A entrada aceita minúsculas e normaliza.
- **Tokens:** 32 bytes aleatórios em base64url (43 caracteres), guardados no servidor **só como hash SHA-256** e comparados em tempo constante. O token vai na **primeira mensagem** do WebSocket (`hello`), nunca na URL. No aparelho, fica no `localStorage` por sala e papel (`seat` ou `table`) e vence em 12 h.
- **Rotas (mesma origem do app):** `POST /api/rooms` cria a sala (`{ mode, locale }` → `{ code, token }`); `GET /api/rooms/:code/ws` abre o WebSocket; `GET /api/status` diz se o servidor funciona; `GET /health`. O app é servido como **arquivos estáticos do mesmo Worker** (sem CORS). As rotas de API conferem `Origin` (mesma origem) e o formato do código antes de chegar à sala.
- **Fluxo:** a sala é criada pela **mesa** (se `canShowTable(currentDevice())`: tela com menor lado ≥ 600 px e aparelho que não se declara celular; o criador recebe o token da mesa) ou pelo **celular do anfitrião** (modo só celulares; o criador já entra como assento 1). A mesa mostra código, endereço e **QR sempre** (`#/join/CODIGO`). Cada celular entra com `hello { token: null }` e recebe `welcome` com o assento e o token; no lobby, a pessoa digita o nome (`set-name`), conferido no servidor. Não dá para começar com alguém conectado sem nome; quem entrou sem nome e saiu do ar é tirado da sala no início. O primeiro assento é o anfitrião. Novos assentos só entram no lobby; depois, só quem tem token volta.
- **Mensagens do cliente:** `hello { v, token }`, `lobby { cmd }` (`set-options`, `add-bot`, `remove-bot`, `set-name`, `start`, `leave`, `play-again`; depois do fim, só `leave` e `play-again`, este só do anfitrião, que volta a sala ao lobby), `action { action }` (validada por forma em `parseAction` e depois pelo motor) e `resync`. Mensagens do servidor: `welcome`, `lobby` (`LobbyState`), `state` (resultado de `viewFor` + eventos filtrados + avisos da sala + `room` + `bot` + `serverNow`), `rejected { reason }` e `error { code }` (fatal; a conexão fecha).
- **Início:** o anfitrião começa com pelo menos `seats.min` assentos e **`minHumans` pessoas** (3, contando a partir do modo; o resto pode ser bot). O servidor sorteia a semente e chama `newGame`.
- **Agrupamento:** o servidor junta as mudanças em janelas de **75 ms** (`batchMs`) e só envia quando algo muda; **não há** envio periódico de posição.
- **Limites:** por conexão, **150 mensagens a cada 10 s** (acima disso, `rejected`; no dobro, a conexão fecha com `rate-limited`) e mensagem de no máximo 16 KB. Por IP (chave = hash do IP), o binding de rate limit da Cloudflare: **10 criações de sala e 30 entradas por minuto** (aproximado e por local, conforme a documentação). Versão do protocolo no `hello`: diferente → `error version` (o app pede para recarregar).
- O servidor guarda o estado completo e **só envia `viewFor`**. Nenhuma mensagem, log ou erro contém papel, posição, tarefas ou descansos alheios, nem a semente, nem o segredo de um puzzle, nem texto do chat. O teste de vazamento roda no servidor (Vitest com workerd) e no E2E online, nos dois modos.
- Sem contas. **Nome digitado** (decisão de 10/12/2026): `checkName` em `packages/content` (o kit recebe a função, como recebe os apelidos): limpa espaços e acentos combinados (NFC), confere o tamanho (`room.json`, `nameLength`, inicial 3 a 10), só letras latinas com acento, números e espaço (com pelo menos uma letra), palavras bloqueadas (`blocked-words.json`: `contains` vale dentro do texto, `words` só como palavra inteira; conferidas sem acento, com números trocados por letras e sem letras repetidas) e repetição na sala (sem diferença de maiúscula ou acento). Recusas: `name-short`, `name-long`, `name-chars`, `name-blocked`, `name-taken`; início com alguém sem nome: `unnamed`. Bots: apelido gerado por listas (`nicknames.json`: 24 animais × 24 características, PT-BR e EN, concordância de gênero em PT), sem repetir nome da sala. Nada de dado pessoal em logs.

## 9. Servidor, tempo e hospedagem

- **Um Durable Object `Room` por sala** (SQLite). O núcleo da sala (`RoomCore`, no `kit`) é puro e testado sem Cloudflare; o objeto só cuida de conexões, relógio e armazenamento.
- **Tempo:** durante a partida, a sala usa um `setTimeout` até `nextWake` (o menor entre `nextDeadline` do motor e a próxima jogada de bot) e roda `tick(now)`. Assim, as ações não gravam nada no banco. O relógio é sempre o do servidor (`Date.now()`); o cliente só extrapola as contagens a partir de `serverNow`.
- **Gravação:** o estado completo é gravado (uma chave) nos **eventos-chave** (início, reunião, resultado, fim, mudanças do lobby) e a cada **30 s** (`persistEveryMs`). Cada gravação reagenda um **alarme de segurança** para daqui a 60 s: se a sala reiniciar no meio da partida, o alarme a acorda e o jogo continua do último ponto gravado (quem estava conectado fica "fora do ar" até voltar). Enquanto a sala está acordada, o alarme é empurrado para frente e não dispara. **Nunca gravados:** o chat da reunião (efêmero, só em memória; se a sala reiniciar no meio de uma reunião, o chat volta vazio) e a presença (quem está no ar), refeita a partir das conexões abertas quando a sala volta. Entrar e sair do ar no lobby não grava nada.
- **Conexões:** no máximo assentos + mesa + 4 WebSockets por sala (os demais recebem 503). Uma conexão que ainda não se identificou (`hello`) não conta como "alguém na sala" para fechar a partida abandonada. Um bot que dá erro só perde a vez; a partida continua.
- **Hibernação:** WebSocket com a API de hibernação. O ping do cliente (a cada 20 s) é respondido por `setWebSocketAutoResponse`, sem acordar a sala. **No lobby e depois do fim, a sala hiberna** (não há temporizador pendente). Durante a partida, ela fica acordada por causa do temporizador.
- **Expiração:** lobby parado por 30 min, sala terminada depois de 10 min, sala abandonada (partida sem nenhuma conexão por 2 min) e, em qualquer caso, **12 h** depois de criada. Ao expirar, a sala fecha as conexões e apaga tudo (`deleteAll`).
- **Contador de uso:** um Durable Object `Usage` conta salas criadas e partidas começadas por dia UTC. Acima de `maxRoomsPerDay` ou `maxGamesPerDay`, a criação ou o início responde `server-full` e o app mostra "servidor cheio".
- **Limite diário da Cloudflare atingido (aviso de 10/12/2026):** o contador é só uma estimativa; se a cota do plano gratuito acabar antes (duração dos Durable Objects, requisições), as chamadas às salas falham até 00:00 UTC. O app continua abrindo (arquivos estáticos são grátis e sem limite) e, quando a conexão falha (ao criar, ao entrar ou durante a partida, depois de 3 tentativas seguidas), pergunta `GET /api/status`. O Worker faz uma leitura barata no `Usage`: se falhar, responde 503 `server-full`; passado o limite de requisições, a própria Cloudflare responde 429. Nos dois casos o app mostra "servidor cheio" com a hora da volta no fuso do aparelho (21:00 em Brasília), no lugar de "sala não encontrada" ou de tentar para sempre. A pergunta só acontece quando algo falha, então quase não gasta cota.

### Plano gratuito: limites (documentação oficial, conferida em 09/12/2026 e de novo em 10/12/2026, sem mudança)

| Item | Limite no Workers Free | Observação |
| --- | --- | --- |
| Requisições de Durable Object | 100.000/dia | Inclui abrir WebSocket, chamadas RPC e **alarmes**. Mensagens WebSocket **recebidas** contam na razão de **20 para 1**; as enviadas e os pings do protocolo não contam. |
| Duração | 13.000 GB-s/dia | Objeto cobrado como 128 MB. Conta o tempo acordado; o tempo em que a sala poderia hibernar não conta. Respostas automáticas (`setWebSocketAutoResponse`) não somam duração. |
| SQLite | 5 milhões de linhas lidas e 100.000 escritas/dia | Cada `put` e cada `setAlarm` contam como escrita. |
| CPU | 10 ms por invocação no Workers Free | A página de limites dos Durable Objects cita 30 s por requisição/mensagem e diz que os objetos têm "os mesmos limites por invocação dos Workers". **Não está claro** se o objeto no plano gratuito fica com 10 ms; medir na Cloudflare (abaixo). Passar do limite dá o erro 1102. |
| Arquivos estáticos | Grátis e sem limite | Só as rotas `run_worker_first` (`/api/*`, `/health`) passam pelo Worker. |
| Reinício | 00:00 UTC (21:00 em Brasília) | Acima do limite, as operações daquele tipo falham até o reinício. |

### Medições (Etapa 6, 09/12/2026)

Simulação com bots (`simulateGame`, 20 partidas por tamanho, sementes fixas; o contador `actions` é o número de ações aceitas, que é o número de mensagens de jogo enviadas pelos celulares):

| Assentos | Duração da partida, média (máx.) | Ações por partida, média (máx.) | Ações por assento por minuto |
| --- | --- | --- | --- |
| 5 | 409 s (559 s) | 260 (385) | 7,7 |
| 8 | 508 s (674 s) | 412 (601) | 6,1 |
| 12 | 721 s (921 s) | 721 (1.016) | 5,0 |

Os bots resolvem rápido e acabam a casa antes do relógio. Com pessoas, a conta usa o pior caso razoável: festa de 12 min (padrão) mais 2 reuniões de cerca de 2 min 13 s (3 + 90 + 30 + 10 s), mais 1 min de lobby acordado e 30 s no fim ≈ **18 min (cerca de 1.080 s) acordada**. Com o chat de 60 s (10/12/2026), cada reunião fica em cerca de 1 min 43 s (3 + 60 + 30 + 10 s) e a sala fica acordada cerca de 1.020 s (≈ 130 GB-s, ≈ 100 partidas por dia); as contas abaixo continuam com 1.080 s, o lado mais seguro, e o teto de 90 partidas por dia não muda. Com a festa padrão de 15 min (10/12/2026), o pior caso razoável sobe para cerca de 1.200 s (≈ 153 GB-s, ≈ 85 partidas por dia), e com 20 min para cerca de 1.500 s (≈ 68 por dia). O teto de 90 ficou como está por decisão do dono do projeto (uso esperado abaixo de 50 partidas por dia); se a cota da Cloudflare acabar antes, o app avisa "servidor cheio" (seção 8).

CPU por passo do motor no Node (máquina de desenvolvimento, 12 assentos, 10 partidas, 11.597 passos, incluindo a decisão dos bots): mediana 0,10 ms, p99 1,5 ms, **máximo 13,9 ms** (gerar um puzzle difícil ao abrir a estação). Montar as 13 visões de um passo: mediana 0,05 ms, máximo 2,5 ms.

### Estimativa por partida (12 assentos, pior caso razoável)

| Recurso | Conta | Por partida | Partidas/dia no plano gratuito |
| --- | --- | --- | --- |
| Duração | 1.080 s × 0,128 GB | ≈ 138 GB-s | ≈ **94** |
| Requisições | 13 conexões + ~10 reconexões + 1 criação + 1 alarme + (≈ 1.000 ações + ≈ 650 pings + ≈ 300 de chat e lobby) ÷ 20 | ≈ 125 | ≈ 800 |
| Linhas escritas | (≈ 36 gravações a cada 30 s + ≈ 15 eventos-chave) × 2 | ≈ 100 | ≈ 1.000 |

Os pings contam aqui como mensagens recebidas (a documentação não deixa claro se respostas automáticas contam como requisição; a conta é conservadora). **O gargalo continua sendo a duração.** Por isso, `maxGamesPerDay` passou de 150 para **90 (inicial)**: o contador recusa partidas novas antes do limite, e as partidas em andamento terminam. `maxRoomsPerDay` fica em 300 (sala que não começa hiberna e custa pouco).

### A medir na Cloudflare (precisa da conta do dono do projeto)

Automatizado na Etapa 9: o fluxo manual "Checar CPU na Cloudflare" (`.github/workflows/cpu-check.yml`) faz os passos 1 e 2 com uma partida de 12 assentos (3 celulares e 9 bots; os bots abrem estações e o servidor gera os puzzles) e resume o `cpuTime` por tipo de invocação. O resumo mostra só números (`apps/server/scripts/cpu-report.mjs`). Passo a passo em `docs/deploy.md`.

1. Publicar numa conta de teste (`pnpm --filter @who-made-the-mess/server exec wrangler deploy`) e jogar uma partida de 12 assentos (pessoas + bots), abrindo estações de nível difícil (Encanamento e Sudoku).
2. No painel (Workers & Pages → `quembaguncou` → Metrics), conferir o **tempo de CPU** por invocação e se houve erro 1102. Em paralelo, `wrangler tail --format json` mostra `cpuTime` de cada evento.
3. Em Durable Objects → Metrics, conferir a duração (GB-s), as requisições e as linhas escritas da partida e comparar com a estimativa acima.
4. Se o pior caso passar de 10 ms: reduzir `puzzleParams` do nível difícil (dados, não código) ou gerar a instância fora do caminho da ação (ver o registro de decisões). Não trocar de plano sem o dono do projeto.

## 10. Desconexão e bots

Situação de cada assento humano, no `kit` (`RoomCore`): `connected` → `away` (a conexão caiu) → `bot` (depois de **20 s**, `botTakeoverMs`; o bot joga pelo assento com a mesma política da simulação, decidindo a cada cerca de 1,5 s) → `connected` (a pessoa volta com o mesmo token e retoma na hora; enquanto o bot joga, as ações dela são recusadas com `bot-controlled`). Uma conexão nova com o mesmo token substitui a antiga (`error replaced`). Eventos `bot-took-over` e `player-returned` alimentam os avisos. Na reunião, voto ausente conta como Pular. A mesa desconectada **não** pausa a partida; `table-away` e `table-back` só geram aviso. **(a testar)**

`packages/bots`, funções puras sobre `SeatView`:

- `botMove({ view, map, skill, memory, now, rolls })`: devolve `{ action, memory }` (ação ou `null` = esperar). Pura e determinística para a mesma entrada; os números aleatórios (`rolls`) vêm de um PRNG com semente de quem roda o bot. A **memória** (`BotMemory`) guarda só o que a própria tela mostrou: onde e quando viu cada pessoa, quem estava na sala na decisão anterior (para perceber um susto visto), a suspeita sobre cada pessoa, o tempo já gasto em cada puzzle largado no meio e o destino atual. Quem roda o bot guarda a memória entre as decisões.
- **Bot Morador:** avisa o achado na hora; na Pane, quem está numa sala de válvula segura ali e os outros se dividem entre as duas válvulas pela ordem dos assentos (destino mantido até chegar); no Apagão, parte vai aos fusíveis; o Vigia espia de vez em quando; quem **viu** um susto e o culpado continua na partida vai ao Hall tocar o sino; no resto do tempo, faz a tarefa mais perto pelo caminho mais curto e resolve o puzzle com o **solucionador público**, no tempo-meta do nível (`skill.solveMs`), guardando o progresso ao sair.
- **Bot Traquinas:** dá susto só a sós com um Morador e com o descanso pronto (com `scareChance`) e depois foge para a sala mais longe (pela passagem secreta, se ela ajudar); usa travessuras por probabilidade; faz tarefas de fachada; passeia.
- **Reunião:** quem foi visto na sala do achado pouco antes (`sightingMs`) ganha suspeita. Com `skill.talk`, cada bot usa até duas **frases prontas**: o Morador conta o último avistamento na sala do achado ("Vi X na sala") e acusa quem passou do limite ("Acho que é X"); o Traquinas, às vezes (`lieChance`), acusa um Morador ao acaso. Cada acusação lida soma `trustWeight`; quem é acusado sendo Morador passa a suspeitar de quem acusou. O voto vai para a maior suspeita acima de `voteThreshold`, ou Pular. O Traquinas acompanha a acusação mais forte contra um Morador (nunca contra parceiro).
- Os bots usam **só** a própria visão. O bot é régua de equilíbrio **mecânico**: as frases prontas são o único canal de informação entre eles; **não** simulam conversa livre, confiança nem leitura de comportamento.

## 11. UI (Svelte 5)

Telas (alinhadas aos mockups em `docs/mockups/`):

- **Celular (jogador), 4 abas no rodapé: Sala · Tarefas · Casa · Mapa**, com **alerta fixo no topo** (Pane, Apagão etc., com contagem). **Sala:** nome e nível da sala, quem está com você, estações (com pontos do nível), portas ("Ir ao Hall, 2 s"), habilidade. **Tarefas:** suas 6 tarefas, estado e pontos. **Casa:** barra de pontos, relógio, número de Traquinas, quem está na partida, avisos (com selo de novos). **Mapa** (`MapTab`, a partir de `houseMap(view, map)` em `apps/web/src/lib/house-map.ts`): as 9 salas em SVG, em pé e só para ver, com a própria sala, as salas das próprias tarefas que faltam, os níveis, as portas trancadas vistas da própria sala e as passagens secretas (todos veem; só os Traquinas usam); nunca a posição de outra pessoa. Telas: papel em segredo ("segure para ver"), tarefa-puzzle com dica, painel do Traquinas, eliminado (sombra), reunião (chat), votação, resultado, Vigia espiando, fim da partida.
- **Mesa (tela grande, opcional):** lobby (QR, código), casa em jogo (só público), reunião e resultado, fim da partida. **Nunca** mostra posições.
- **Sandbox de desenvolvimento** (só em desenvolvimento): uma página que mostra a mesa e vários celulares lado a lado, ligados ao **mesmo motor em memória** (com um relógio acelerável e pausável) e com bots, para testar sem aparelhos e para o **protótipo de sensação** (Etapa 2). Não é parte do produto. Para o protótipo com pessoas de verdade, há também um **modo em rede local** (só `vite dev`): um plugin do Vite roda o mesmo anfitrião em memória no servidor de desenvolvimento e usa o canal WebSocket do Vite; a mesa (`#/host`) recebe só a `TableView` e cada celular (`#/play`) só a própria `SeatView` e os próprios eventos. Não tem autenticação e serve só em rede de confiança; o servidor de verdade é a Etapa 6. Guia: `docs/feel-prototype.md`.

Componentes sugeridos: `PlayerToken` (forma, cor, letra), `RoomPanel`, `StationButton`, `DoorButton`, `TaskList`, `HouseBar`, `AlarmBanner`, `PartyClock`, `Roster`, `NoticeFeed`, `TabBar`, `PuzzleHost` (um componente por tipo de puzzle), `HintPanel`, `TricksterPanel`, `MeetingChat`, `QuickPhrases`, `VoteList`, `ResultCard`, `LobbyPanel`, `QrBlock`, `ToastNotice`.

Regras de UI:

- A sala mostra **só** o que a visão permite. A mesa e a aba Casa **nunca** mostram posições, papéis ou tarefas alheias.
- O nível da sala e os pontos aparecem na estação ("Médio · 2 pontos"). **Não existe nível de jogador na interface.**
- Alvos de toque de pelo menos 44 px; botões principais de 56 a 64 px; no puzzle, a área de jogo ocupa a tela e o teclado do celular não cobre os controles (campo do chat fixo no fim, testar com teclado aberto).
- Alarmes e prazos sempre com **texto + contagem + cor** (nunca só cor). Vibração só onde existir, sempre com alerta visual.
- Vez, avisos e alarmes em `aria-live`. `prefers-reduced-motion` respeitado. PT-BR e EN. Leitura fácil para 8 anos.
- Texto da mesa legível a 3 m (corpo de pelo menos 18 px na base 1280 × 720; conferido pelo E2E da galeria em todas as telas da mesa).
- **Endereço curto:** `site/CODIGO` abre a entrada na sala (o app troca para `#/join/CODIGO`). É o que vai no QR (menos denso) e o que a mesa mostra em destaque, junto do código. A mesa aberta num celular (`#/table/CODIGO` em tela pequena) vira entrada como jogador, com aviso.
- **PWA:** manifesto com `id`, escopo e ícones de 192 e 512 px; o service worker guarda o app (abre sem rede depois da primeira visita); `/api` nunca passa pelo cache. Roteiro de teste em aparelhos reais: `docs/device-test.md`.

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

**Fichas de pessoa** (forma + cor + letra, nunca só cor): A círculo `#FF8A7A`; B quadrado arredondado `#7FB2FF`; C triângulo `#FFD166`; D losango `#7BE0A4`; E hexágono `#F4A6D7`; F octógono `#8D96C4` (o `#6B739E` do mockup não dava contraste de 4,5:1 com a letra; o cinza `#6B739E` fica só para eliminado); G escudo `#B9A4FF`; H cruz `#5ED3F3`. Os outros 4, para 12 pessoas: I pentágono `#FFB067`, J estrela `#E8E1C4`, K coração `#FF6FA8` e L divisa `#B8E05E` (provisórios na Etapa 5, arte final na Etapa 8, mockup 19). Letra em Nunito 800, centrada pelo meio visual de cada forma. Desenhos e cores em `apps/web/src/lib/badges.ts`; o contraste é conferido em teste (`apps/web/test/badges.test.ts`). Eliminado: ficha vazada (fundo `#2E3768`, borda tracejada `#B9C0EE` e letra `#D9DDFB`) e texto "eliminado".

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
- Nome digitado só enquanto a sala existe, nunca em logs, e sem credenciais no repositório (variáveis de ambiente e `wrangler secret`; `.env.example` só com valores fictícios).
- Nenhum log com papel, posição, tarefas, semente ou mensagem de chat. Erros devolvidos ao cliente não citam esses dados.
- Sem rastreadores, anúncios ou compras. LGPD e ECA Digital: revisão com advogado antes da publicação (principalmente pelo chat livre).
- Em exemplos e testes, usar apenas dados fictícios (apelidos como "Raposa Atenta"; nomes de teste Ana, Bruno, Carla, Diego, Elisa, Fábio, Gabi, Hugo; endereços de exemplo `example.com`).

## 15. Marcos sugeridos

Veja `docs/ROADMAP.md`, que detalha as etapas, o critério de "pronto" de cada uma e o portão do **protótipo de sensação** antes de qualquer tela final.
