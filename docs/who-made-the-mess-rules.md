# Quem Bagunçou? (`who-made-the-mess`): regras v1

Status: decisões aprovadas em conversa (08/12/2026). Valores marcados como **(inicial)** e regras marcadas como **(a testar)** são pontos de partida: serão calibrados por simulação de bots e por partidas reais e **podem mudar**. Identificadores de código em inglês (glossário na seção 17). Tudo (nome, arte, textos, sons, mapa) é original. O nome público "Quem Bagunçou?", o tema "A Mansão" e o logo estão decididos (nome e logo aprovados pelo dono do projeto em 10/12/2026), mas **dependem de consulta ao INPI e de revisão jurídica**; por isso o nome vive em uma única constante de i18n (`appName`) e nunca fica espalhado pelo código.

Origem da mecânica: jogos de dedução social em tempo real com tarefas e sabotagens (a família de Among Us, Goose Goose Duck, Project Winter e First Class Trouble). As regras de um jogo não são protegidas por direito autor, mas nome, personagens, falas, arte e sons podem ser. Por isso o jogo não usa nada dos originais (seção 15).

## 1. Resumo

Uma festa vai começar na **mansão**, mas alguém anda bagunçando tudo. Cada pessoa é **Morador** ou **Traquinas**. Os Moradores andam pelas **salas** fazendo **tarefas** (puzzles curtos) para deixar a **casa arrumada**. Os Traquinas fingem fazer tarefas, dão **sustos** em quem estiver sozinho com eles e aprontam **travessuras** (apagão, porta trancada, pane). Quando alguém acha uma **sombra** (quem levou um susto) ou toca o **sino**, começa uma **reunião**: todos conversam num **chat** com tempo fixo e depois **votam** em quem acham que é Traquinas. Quem for mais votado é **eliminado**.

Os Moradores vencem arrumando 100% da casa (barra de **pontos**) ou eliminando todos os Traquinas. Os Traquinas vencem igualando ou superando o número de Moradores, deixando uma Pane sem conserto ou deixando o relógio da festa zerar.

O jogo é **em tempo real** (não por turnos). Cada celular mostra só a **sala em que a pessoa está**. A **TV é opcional**: sem ela, a informação pública vai para a aba **Casa** do celular. De 5 a 12 pessoas (ou bots). Duração prevista: 8 a 14 minutos (inicial). Para todas as idades (8+).

## 2. Decisões fechadas

| Tema | Decisão |
| --- | --- |
| Jogadores | 5 a 12 assentos (pessoa ou bot), com pelo menos 3 pessoas (**a testar**). Seção 4. |
| Traquinas | 1 (5 a 7 jogadores), 2 (8 a 10), 3 (11 a 12) **(inicial)**. O número é mostrado a todos. |
| Tempo | **Tempo real.** Andar entre salas leva cerca de 2 s. Relógio da festa de cerca de 15 minutos. Cronômetros (descansos, travessuras, reunião) pelo relógio do servidor. |
| Mapa | **A Mansão:** 9 salas em grade 3 × 3, 10 portas e 2 passagens secretas. Cada pessoa vê **só quem está na própria sala**. Seção 3. |
| Informação escondida | Papéis, posições, tarefas de cada pessoa, descansos e a identidade de quem levou susto (até ser achado). O que é público: barra de pontos, relógio, alarmes, avisos da casa, quem já foi eliminado (conhecido) e a reunião. |
| Tarefas | 6 por Morador: **2 fáceis, 2 médias, 2 difíceis**. O **nível pertence à sala**. O tipo de puzzle é **sorteado a cada partida**. Seção 6. |
| Pontos | Fácil 1, médio 2, difícil 3 **(inicial, a calibrar)**. A barra "Casa arrumada" soma pontos. Cada pessoa tem **a sua própria instância** da estação; os pontos contam por tarefa atribuída. |
| Dicas | **Dica sob medida:** o servidor escolhe a ajuda segundo o que a pessoa faz; a 1ª é grátis, as seguintes custam uma espera de 10 s (sem perder pontos). Pode **sair** do puzzle sem perder o progresso. Seção 6.4. |
| Susto | Só na mesma sala, com descanso de 30 s. Quem estiver na sala vê quem foi. Quem leva o susto vira **sombra**. Seção 5. |
| Reunião | Sino (Hall, 1 uso por pessoa) ou achado de sombra. **Chat com tempo fixo (60 s) e depois votação (30 s).** Seção 8. |
| Eliminado | Vira **sombra**: ninguém o vê, continua fazendo as tarefas (contam para a casa), **não vota, não fala e não escreve** nas reuniões (só lê), não conserta, não usa o quadro de presença nem espia **(a testar na simulação)**. Seção 9. |
| Revelação | Quem for eliminado na votação tem o papel revelado ("Era Traquinas!" ou "Era Morador"), com opção de desligar no lobby. |
| Papéis especiais | Opcionais, ligados no lobby: **Vigia** e **Zeladora** (Moradores) e **Escorregadio** (Traquinas). Cada um no máximo 1 vez por partida. Seção 11. |
| Chat | Só na reunião, por tempo fixo, **efêmero** (nada é guardado), texto puro, até 120 caracteres, com frases prontas e modos no lobby. Seção 8.2. |
| TV | **Opcional.** Mesa + celulares (a TV mostra só o público) ou **só celulares** (aba Casa). Seção 12. |
| Desconexão | Bot assume após cerca de 20 s e todos são avisados. A pessoa volta quando quiser. |
| Bots | Completam assentos, substituem quem desconecta e são a régua das simulações. O lado social **não** é simulável. |
| Desfazer | Não existe. Toda ação confirmada vale. |
| Dados pessoais | Sem conta. Cada pessoa **digita o nome ou apelido** no lobby (3 a 10 caracteres, **inicial**), conferido pelo servidor (decidido em 10/12/2026). Bots usam apelido montado por listas (adjetivo + animal). Chat efêmero, sem histórico. |
| Público | Todas as idades (8+), gratuito, sem compras, sem anúncios, sem rastreadores. |

## 3. Mapa: A Mansão

Nove salas em grade 3 × 3 (linha A de cima para baixo, coluna 1 da esquerda para a direita):

| | 1 | 2 | 3 |
| --- | --- | --- | --- |
| **A** | Sótão (`attic`) | Biblioteca (`library`) | Quarto de hóspedes (`guestRoom`) |
| **B** | Cozinha (`kitchen`) | Hall (`hall`, início) | Sala de jantar (`diningRoom`) |
| **C** | Porão (`basement`) | Jardim de inverno (`conservatory`) | Garagem (`garage`) |

**Portas (10):** Sótão–Biblioteca, Biblioteca–Quarto, Cozinha–Hall, Hall–Sala de jantar, Porão–Jardim, Jardim–Garagem, Biblioteca–Hall, Hall–Jardim, Quarto–Sala de jantar, Cozinha–Porão. **Não há porta** entre Sótão–Cozinha nem entre Sala de jantar–Garagem: Sótão e Garagem têm **uma só porta** (ótimos esconderijos e armadilhas).

**Passagens secretas (só Traquinas):** Sótão ↔ Porão e Quarto de hóspedes ↔ Garagem. Usar leva cerca de 1 s e **quem estiver na sala vê quem usou**.

**Estações.** Cada sala tem 1 ou 2 estações de puzzle e, em algumas, uma estação especial:

| Sala | Nível | Pontos | Estações de puzzle | Estação especial |
| --- | --- | --- | --- | --- |
| Hall | Fácil | 1 | 1 | **Sino** (chama reunião) |
| Biblioteca | Fácil | 1 | 2 | **Quadro de presença** |
| Jardim de inverno | Fácil | 1 | 2 | n/a |
| Cozinha | Médio | 2 | 2 | n/a |
| Quarto de hóspedes | Médio | 2 | 2 | n/a |
| Sala de jantar | Médio | 2 | 2 | n/a |
| Sótão | Difícil | 3 | 2 | **Válvula** |
| Porão | Difícil | 3 | 1 | **Fusíveis** |
| Garagem | Difícil | 3 | 1 | **Válvula** |

São 15 estações de puzzle (5 fáceis, 6 médias, 4 difíceis). O nível acompanha o risco: as salas difíceis são as mais isoladas (Sótão e Garagem têm uma só porta; o Porão tem passagem secreta). Mais pontos, mais risco.

- **Sino (Hall):** cada pessoa viva pode tocar 1 vez por partida e chama uma reunião.
- **Quadro de presença (Biblioteca):** mostra por 5 s **quantas pessoas há em cada sala**, sem nomes. Quem usa fica parado na estação. Descanso de 20 s **(inicial)**.
- **Fusíveis (Porão):** conserta o Apagão. Segurar "Religar" por 4 s **(inicial)**.
- **Válvulas (Sótão e Garagem):** consertam a Pane (seção 7).

Os dados do mapa (níveis, estações, portas, passagens) ficam em arquivo de dados, não no código. Um mapa e um tema na v1; outros mapas depois da v1.

## 4. Preparação

- **Pessoas:** 5 a 12 assentos, com pelo menos 3 pessoas (os bots completam até 5; **a testar**: jogos com muitos bots perdem a graça social).
- **Traquinas** **(inicial, a testar por simulação)**:

| Pessoas | Traquinas | Moradores |
| --- | --- | --- |
| 5 a 7 | 1 | 4 a 6 |
| 8 a 10 | 2 | 6 a 8 |
| 11 a 12 | 3 | 8 a 9 |

  O número de Traquinas é mostrado a todos na tela de papel ("6 Moradores e 2 Traquinas"), na aba Casa (ou na TV) e, se a revelação do papel estiver ligada, depois de cada reunião ("Ainda há 1 Traquinas na casa"). Com 5 a 7 pessoas, 1 Traquinas é frágil (uma reunião errada decide): vigiar nas simulações.
- **Papéis:** sorteados pelo servidor com a semente. Cada pessoa vê o próprio papel segurando e soltando (privacidade). **Os Traquinas se conhecem.** Papéis especiais, se ligados, são sorteados depois (seção 11).
- **Tarefas:** cada Morador recebe 6 tarefas em 6 estações diferentes: **2 de sala fácil, 2 de sala média e 2 de sala difícil** (sorteadas). O total de pontos da casa é a soma dos pontos das tarefas de todos os Moradores (com 8 pessoas e 6 Moradores: 6 × 12 = **72** pontos). Os Traquinas recebem 6 **tarefas de fachada** (seção 5.5), que não contam.
- **Estações e puzzles:** para cada estação, o servidor sorteia o **tipo de puzzle** (seção 6.2). O tipo vale para todos naquela estação, mas **cada pessoa recebe a sua própria instância** (semente própria).
- **Início:** todos começam no Hall. Há **45 s de início protegido** em que nenhum susto é possível **(inicial)**.
- **Relógio da festa:** cerca de 15 minutos (10, 15 ou 20 no lobby) **(inicial)**. O relógio para durante as reuniões, então a partida dura um pouco mais que a festa.

## 5. A casa em tempo real

### 5.1 Andar e ver

- Na tela da sala, a pessoa toca uma **porta**; leva cerca de 2 s e chega à sala vizinha (durante a caminhada ela não faz outra ação e não está em nenhuma das duas salas). Não existe movimento contínuo.
- A pessoa vê **só quem está na própria sala**, em tempo real, com o apelido e o símbolo de cada um (forma, cor e letra). Quem não está na sala não aparece, nem na TV, nem em nenhuma tela.
- As **portas trancadas** aparecem como indisponíveis para quem está nas duas salas ligadas por elas.

### 5.2 Tarefas e pontos

- Uma tarefa se faz **na estação** (a pessoa toca a estação na sala e o puzzle abre). Fazer tarefa **não** é invisível: quem estiver na sala vê quem está "trabalhando".
- Ao concluir, a pessoa ganha os pontos do nível da sala (a dica não tira pontos, seção 6.4) e a barra "Casa arrumada" sobe. Cada tarefa vale uma única vez para cada pessoa, mesmo que duas pessoas tenham tarefa na mesma estação.
- A barra mostra **pontos feitos ÷ total** e é pública.

### 5.3 O susto

- Só um **Traquinas vivo** pode dar um susto, e só em um **Morador vivo que esteja na mesma sala**. Descanso de **30 s**. Depois de cada reunião, o descanso volta a 20 s **(inicial)**.
- **Testemunhas:** quem estiver na sala vê "Fulano deu um susto em Beltrana" (com os nomes, ou "Alguém" durante o Apagão para os Moradores).
- Quem leva o susto vira **sombra** na hora (seção 9). Cria-se um **achado** (`finding`) na sala: uma marca "há uma sombra aqui: Beltrana" visível para quem estiver ou entrar nela.
- A eliminação por susto **não** é pública até alguém achar a sombra. Até lá, na TV e na aba Casa, a pessoa continua "na partida". (Se a igualdade de Traquinas e Moradores acontecer antes, a partida termina na hora.)

### 5.4 Achar uma sombra e chamar reunião

- Qualquer pessoa **viva** na sala do achado pode tocar "Avisar achado". Isso abre uma **reunião** (seção 8). O aviso público diz quem achou e onde ("Carla achou uma sombra na Cozinha"), e a sombra passa a ser conhecida como eliminada.
- O **sino** (Hall) também abre reunião: 1 uso por pessoa viva, por partida. Não é possível durante o início protegido.
- Durante uma **Pane**, o sino fica desativado (**a testar**); achar uma sombra continua valendo.

### 5.5 Tarefas de fachada (Traquinas)

Cada Traquinas tem 6 tarefas de fachada nas mesmas estações das tarefas reais (para parecer ocupado). "Fingir" leva cerca de 3 s, mostra para quem está na sala que a pessoa está trabalhando e **não** vale ponto. Os Traquinas não abrem puzzle de verdade.

## 6. Tarefas e puzzles

### 6.1 Nível e pontos

O **nível é da sala** (fácil, médio, difícil), fixo na partida. A pessoa **não escolhe nível**; ela enfrenta o nível de cada sala. Pontos: fácil 1, médio 2, difícil 3 **(inicial)**. Em aberto: calibrar os pontos pelo **tempo mediano** medido nos testes (por exemplo, 1 ponto a cada ~20 s de tarefa). Metas de duração por nível **(inicial)**: fácil ~20 s, médio ~40 s, difícil ~60 s.

### 6.2 Tipos de puzzle e sorteio

Oito tipos, cada um com os três níveis (todos os números são **(inicial)** e vivem em dados):

| Tipo | Fácil | Médio | Difícil | Resolução |
| --- | --- | --- | --- | --- |
| Fios | 3 pares | 4 pares | 5 pares | o cliente joga; o servidor confere o estado final |
| Luzes (apaga-tudo) | 3×3 | 4×4 | 5×5 | idem |
| Deslizante | 3×3, poucos movimentos | 3×3, médio | 4×4 | idem |
| Encanamento | 3×3 | 4×4 | 5×5 | idem |
| Sudoku mini | 4×4 | 6×6 | 6×6 com menos dados | idem |
| Sequência (memória) | 4 passos | 6 passos | 8 passos | idem |
| Cofre (código) | 3 dígitos | 4 dígitos | 5 dígitos | **segredo no servidor**: cada tentativa é conferida pelo servidor |
| Palavras (anagrama) | 4 letras | 5 letras | 6 letras | **segredo no servidor**; lista PT-BR curada e adequada a crianças |

- **Sorteio por partida:** para cada estação, sorteia-se um tipo entre os oito. Regras do sorteio **(inicial)**: duas estações da mesma sala não repetem o tipo; uma pessoa não recebe o mesmo tipo mais de 2 vezes entre as suas 6 tarefas. Na partida seguinte o sorteio muda.
- **Instância por pessoa:** a semente da instância vem de (semente da partida, estação, assento). Dois assentos na mesma estação têm puzzles diferentes do mesmo tipo e nível.
- **Resolvível por construção:** os puzzles são gerados a partir da solução e têm solucionador (seção 6.4 e spec, seção 6). Nunca há puzzle impossível.
- **Sem API externa:** chave, limites comerciais, resposta exposta, disponibilidade e duração incontrolável tornam a opção ruim. Possível extra depois da v1: tarefa "Xadrez" com recorte offline de uma base com licença livre (por exemplo, a base de puzzles do Lichess, CC0).

### 6.3 Sair, trocar e voltar

- **Sair:** a pessoa pode sair do puzzle quando quiser, sem penalidade. O progresso **fica guardado para ela naquela estação** até o fim da partida. Enquanto está no puzzle, ela continua "na sala" e visível.
- **Trocar puzzle:** troca por outro do mesmo nível, na mesma estação, com nova instância e **espera de 15 s** **(inicial)**. As dicas usadas voltam a zero.

### 6.4 Dica sob medida

Um botão só, "Preciso de ajuda". O **servidor** escolhe a ajuda segundo o que a pessoa está fazendo e usa o solucionador do tipo:

| O que o jogo percebe | Ajuda |
| --- | --- |
| Parada há mais de 20 s | Lembra a regra e destaca a região do puzzle |
| Vários erros seguidos | Revela um acerto de posição (ex.: "o 3º dígito é 5") |
| Está perto de resolver | "Falta um passo", sem dizer qual |
| Repete a mesma jogada em laço | Sugere limpar e recomeçar de um ponto bom |

- **Custo (inicial, a testar):** a **1ª dica é grátis**; da 2ª em diante, a dica chega depois de uma **espera de 10 s** (o puzzle fica parado). A tarefa **não perde pontos** (decidido em 09/12/2026): assim, 100% da casa quer dizer "todas as tarefas feitas", e o custo da dica é o tempo, que é o que decide contra o relógio da festa. O desconto em pontos continua nos dados (`hints.pointPenalty`, hoje 0) e só pode voltar se antes for definido como fica o total da casa.
- **Quando o botão pisca:** depois de 3 erros (a definição de "erro" é de cada tipo: tentativa sem acerto total no Cofre, toques desperdiçados no Luzes, tempo parado no Deslizante).
- A dica vem sempre do servidor; o cliente nunca recebe a solução.
- **Ideia para depois da v1, "ajuda de colega":** quem está na mesma sala vê o puzzle e faz 1 jogada. Um Traquinas pode "ajudar" errado; é bom drama social, mas precisa de teste.

## 7. Travessuras

Só **Traquinas vivos** usam travessuras. Todos os valores são **(inicial)**.

| Travessura | Efeito | Conserto | Duração / descanso |
| --- | --- | --- | --- |
| **Apagão** | Para os Moradores, quem está na sala aparece como "Alguém" (sem nome e sem símbolo). Os Traquinas continuam vendo. Aviso público: "Apagão! Fusíveis no Porão." | **Fusíveis** no Porão: segurar "Religar" por 4 s | dura 30 s ou até ser consertado / descanso de 45 s |
| **Porta trancada** | Uma porta fica fechada. Quem está nas duas salas ligadas por ela vê a tranca. Aviso público genérico | passa sozinha | 20 s / descanso de 40 s |
| **Pane** | Duas **Válvulas** (Sótão e Garagem) precisam ser consertadas **ao mesmo tempo**: duas pessoas, uma em cada sala, segurando "Consertar" por 3 s juntas | no máximo **45 s**; se falhar, **vencem os Traquinas** | descanso de 90 s; no máximo 2 por partida (a testar) |
| **Passagem secreta** | Atalho entre salas (seção 3) | n/a | 1 s / descanso de 10 s |

- Aviso público da Pane: "Pane! Corram para o Sótão e a Garagem." com contagem regressiva.
- Quem segura uma válvula sozinho vê no próprio celular "Esperando alguém segurar a válvula na Garagem (ou no Sótão) ao mesmo tempo."; quando as duas estão seguras, vê a contagem até o conserto (decidido em 10/12/2026). A mesa e as outras pessoas não veem isso.
- Uma **reunião cancela** Apagão, Porta trancada e Pane em andamento **(a testar)**.
- Não é possível acionar Pane nos últimos 60 s do relógio nem durante o início protegido **(a testar)**.

## 8. Reunião

### 8.1 Fases

1. **Abertura (3 s):** o aviso mostra quem chamou (sino ou achado). Todos os vivos voltam ao **Hall** ao fim da reunião; o relógio da festa e todos os cronômetros **pausam** durante a reunião (os cronômetros são deslocados pelo tempo da reunião).
2. **Discussão com chat (60 s)** **(inicial)**: todos os vivos escrevem no chat; os eliminados só leem. A turma também pode falar em voz alta, se estiver junta.
3. **Votação (30 s):** entra **automaticamente** quando o tempo do chat acaba. Cada pessoa viva vota em alguém ou em **Pular**; o voto não pode ser trocado. **Ninguém vota em si mesmo** (decidido em 10/12/2026). Dá para votar em qualquer pessoa que aparece "na partida" (inclusive uma sombra ainda não achada, para não revelar quem está eliminado). Quem não votar conta como Pular. **A votação acaba antes dos 30 s quando todos que aparecem "na partida" já votaram** (decidido em 09/12/2026). Se houver uma sombra ainda não achada, ela não vota e a votação vai até o fim do prazo: acabar com "7 de 8" revelaria a eliminação.
4. **Resultado (10 s):** mostra os totais (quem votou em quem aparece só no celular de cada um; a TV mostra só o total). O mais votado é **eliminado**. **Pular conta como candidato:** se Pular for o mais votado, ou se houver empate no topo, ninguém é eliminado. Se a revelação estiver ligada, o papel aparece ("Era Traquinas!") e o número de Traquinas restantes.
5. **Volta ao jogo:** todos no Hall, descansos de susto em 20 s, travessuras em andamento canceladas **(a testar)**.

### 8.2 Chat

- **Só na reunião** e só enquanto dura a fase de discussão. Eliminados leem, não escrevem.
- **Identidade vem do servidor** (o assento), nunca do cliente.
- **Texto puro** (nunca HTML), até **120 caracteres**, 1 mensagem a cada 1,5 s por pessoa **(inicial)**.
- **Efêmero:** as mensagens existem só na memória da sala durante a reunião e são descartadas no fim. Não há histórico nem registro. Contrapartida: não há prova para denúncia.
- **Frases prontas** (botões): "Eu estava na [sala]", "Vi [pessoa] na [sala]", "Acho que é [pessoa]", "Não vi nada". Ajudam em celular e com crianças.
- **Modos no lobby:** chat livre, **só frases prontas** (modo família, recomendado quando houver crianças) ou **desligado** (só voz).
- **Moderação mínima:** lista de palavras bloqueadas em PT-BR (melhor esforço, não é infalível) e o anfitrião pode silenciar alguém.
- **TV:** opcionalmente mostra o chat em tela grande (na reunião tudo é público).
- **Conformidade:** chat livre com menores exige revisão jurídica (LGPD, ECA Digital) antes de liberar. Este documento não é parecer jurídico.

## 9. Eliminado e sombra

- **Quem é eliminado** (por susto achado, por voto ou por susto não achado) vira **sombra**: ninguém o vê andando; ele continua podendo **andar, assistir ao jogo e terminar as próprias tarefas** (os pontos contam para a casa); **não vota, não escreve e não fala** nas reuniões (só lê), não usa sino nem achado, **não conserta** fusíveis nem válvulas, **não usa o quadro de presença e não espia** (confirmado em 09/12/2026). **A testar na simulação (Etapa 4):** se as tarefas da sombra derem vantagem demais aos Moradores, ajusta-se nos dados (descanso do susto, número de Traquinas, duração da festa); a alternativa seguinte seria a tarefa da sombra valer menos pontos. Combinação de honra: não soprar dicas por voz.
- A sombra vê só o que um vivo veria na sala onde está, sem spoilers extras.
- **Moradores vivos** (que contam na igualdade) são os que não foram eliminados.
- Um Traquinas eliminado perde o susto e as travessuras e passa a ser sombra como qualquer outro (as tarefas de fachada continuam sem valer ponto).
- Se a pessoa eliminada ainda tem tarefas, os pontos delas continuam no total da casa.

## 10. Fim da partida

- **Moradores vencem** quando a casa chega a 100% dos pontos **ou** quando todos os Traquinas foram eliminados.
- **Traquinas vencem** quando o número de Traquinas vivos é **maior ou igual** ao de Moradores vivos, **ou** uma Pane não é consertada a tempo, **ou** o relógio da festa zera com a casa abaixo de 100%.
- **Ordem de precedência (decidida em 09/12/2026):** (1) num mesmo instante, os prazos vencidos são aplicados antes de qualquer ação; (2) os prazos são aplicados um de cada vez, em ordem de tempo (no mesmo ms, a Pane antes do relógio da festa), e a vitória é conferida depois de cada um; (3) dentro da conferência, a ordem é: todos os Traquinas eliminados, casa 100%, igualdade, Pane, relógio. Se as condições dos dois lados valessem juntas, venceriam os Moradores (não deve acontecer; há teste de propriedade).
- A tela final mostra os papéis de todos, os pontos, as eliminações e o que cada um fez (linha do tempo simples). **Revanche ("Jogar de novo", decidido em 10/12/2026):** na tela final, o anfitrião leva todos de volta ao lobby da mesma sala, com os mesmos assentos, nomes, opções e bots; quem tinha um bot jogando no lugar volta como fora do ar. Cada pessoa pode **sair da sala** na tela final. No lobby, o anfitrião pode mudar as opções, e gente nova pode entrar. A partida nova tem novos papéis e sorteios.

## 11. Papéis especiais (v1)

Opcionais, ligados no lobby. Cada papel aparece no máximo 1 vez por partida. Distribuição **(inicial)**: com 6 ou mais pessoas entram Vigia e Zeladora (Moradores) e, se houver pelo menos **2 Traquinas** (decidido em 09/12/2026; valor em dados, a testar com 1 na simulação), o Escorregadio; com 5 pessoas, só o Vigia. Habilidades são **dados** (`AbilityDef`: lado, descanso, usos, efeito), então novos papéis entram sem mexer no motor.

| Papel | Lado | Habilidade (inicial) |
| --- | --- | --- |
| **Vigia** | Morador | **Espiar:** escolhe uma sala e vê quem está lá por 5 s; descanso de 40 s. Só mostra quem está, não os papéis. Quem é espiado não é avisado (**a testar**). Durante o Apagão, mostra "Alguém". |
| **Zeladora** | Morador | **Mãos rápidas** (passiva): conserta Apagão e Pane na metade do tempo. |
| **Escorregadio** | Traquinas | **Passagem sem espera:** usa as passagens secretas sem o descanso de 10 s. |

Depois da v1: Curiosa (pergunta "X esteve em Y?"), Guardião (protege alguém uma vez), Mímico (aparece com o nome de outro por 15 s), Cozinheira (tarefas mais rápidas), outros. Cada um com teste de equilíbrio.

## 12. Modos de jogo e sala

- **Mesa + celulares:** a TV (ou notebook ou tablet) cria a sala e mostra código, endereço curto e **QR sempre**. Mostra **só o público**: barra "Casa arrumada" (pontos), relógio, alarmes (Pane, Apagão, porta trancada), avisos da casa (no máximo os 5 mais novos, só os que cabem inteiros), quem está na partida (sem posições), o **mapa da casa** (salas, níveis, portas e passagens secretas, sem pessoas e sem a porta trancada; na Pane e no Apagão, a sala do conserto fica em destaque) e a reunião (totais de votos e resultado). **Nunca mostra posições.** A tela da mesa só é oferecida quando `Math.min(screen.width, screen.height) ≥ 600` e o aparelho não é celular (nunca em celular, em pé ou deitado).
- **Só celulares (TV opcional):** a criação da sala é feita por um celular (anfitrião) e a informação pública vai para a **aba Casa**. O celular tem 4 abas no rodapé: **Sala · Tarefas · Casa · Mapa**. O **alerta (Pane, Apagão etc.) fica fixo no topo de todas as telas**, com contagem regressiva. A aba Casa mostra pontos, quem está na partida, número de Traquinas e avisos (com selo de avisos novos). Reunião, votação e resultado aparecem no próprio celular. A aba **Mapa** (nos dois modos) mostra a casa em 3 × 3 salas, em pé e só para ver: a sala onde a pessoa está (ou para onde anda), as salas das tarefas dela que faltam, o nível de cada sala, as portas trancadas vistas da própria sala e as passagens secretas (todos veem; só os Traquinas usam). **Nunca** mostra onde estão as outras pessoas.
- **Lobby:** o anfitrião escolhe duração da festa (10, 15 ou 20 min; padrão 15), papéis especiais (ligado ou desligado), modo do chat (livre, só frases prontas ou desligado), revelação do papel ao eliminar (ligada ou desligada) e adiciona bots. Entrar só é possível antes da partida; depois, só volta quem já tinha assento.
- **Código da sala:** sempre **6 caracteres** (maiúsculas e números, sem os ambíguos 0/O e 1/I/L; confirmar com o `kit`) e, na mesa, QR sempre. Sem senha separada. O servidor limita tentativas de entrada. Sala expira em 12 h.
- **Presencial e à distância:** a v1 funciona presencial (voz + chat) e à distância (chat; voz fora do app, por conta do grupo).
- **Desconexão:** quando alguém fica sem conexão por cerca de **20 s**, um **bot assume** (com aviso a todos). A pessoa volta quando quiser e retoma no início do próximo momento seguro (nunca no meio de uma votação já enviada). Na reunião, voto ausente conta como Pular. O assento não é removido por inatividade.
- **Mesa desconectada:** a partida continua e os celulares mostram "a mesa saiu do ar". **(a testar)**
- **Bots:** só usam a informação pública e a própria visão (nunca papéis alheios nem posições). Bot Morador faz tarefas e anda; bot Traquinas dá susto quando está a sós com alguém e usa travessuras; ambos votam de forma simples. O bot é régua de equilíbrio, **não** substitui testes com pessoas.
- **Nome no lobby (decidido em 10/12/2026):** cada pessoa digita o nome ou apelido ao entrar; não dá para começar enquanto alguém conectado estiver sem nome (quem entrou sem nome e saiu do ar é tirado da sala no início). Regras **(inicial)**: de 3 a 10 caracteres, só letras do alfabeto latino (com acento), números e espaço, com pelo menos uma letra; sem repetir na sala (sem diferença de maiúscula ou acento); sem palavrão, palavra nojenta ou nome que confunda (como "bot" ou "mesa"), por uma lista de palavras bloqueadas em PT-BR e EN, conferida depois de tirar acentos, trocar números parecidos com letras e juntar letras repetidas (melhor esforço, não é infalível). O servidor confere sempre; o celular confere antes, só para avisar. O nome existe só enquanto a sala existe e nunca vai para logs; o celular guarda o último nome digitado só no próprio aparelho, para preencher a próxima sala.
- **Apelidos dos bots:** montados por listas (adjetivo + animal, em PT-BR e EN), sem repetir o nome de ninguém da sala.

## 13. Metas de dificuldade e simulação

As metas abaixo são **hipóteses** a validar (Etapa 4 do roadmap). Medem-se em 10.000 partidas por número de pessoas, com sementes fixas e bots. **Importante:** a simulação mede ritmo e equilíbrio mecânico, não a graça social.

| Medida | Meta (inicial) |
| --- | --- |
| Vitória dos Moradores (8 pessoas, bots equivalentes) | entre 45% e 55% |
| Duração | mediana entre 8 e 14 minutos |
| Reuniões | pelo menos 1 reunião em 90% das partidas |
| Travessuras | cada uma usada em pelo menos 1 a cada 3 partidas |
| Encontros a sós (chance de susto) | registrar por fase; ajustar o mapa se for raro ou frequente demais |
| Tarefas | registrar tempo mediano por nível (base para calibrar os pontos) |
| Pontos por minuto | a casa fica 100% antes do relógio só em parte das partidas (meta a definir na Etapa 4) |
| Vitória por tipo | registrar vitórias por igualdade, pontos, voto e Pane |
| 5 a 7 pessoas | taxa de vitória dos Moradores dentro de 40% a 60% |

Se uma meta falhar, a calibração mexe **nos dados** (pontos, descansos, durações, número de Traquinas) e nunca no código das regras.

## 14. Acessibilidade

- Nada depende só de cor: cada pessoa tem **forma, cor e letra**; o alarme tem texto, contagem e cor; níveis têm texto ("Fácil · 1 ponto").
- Alvos de toque de pelo menos 44 px, contraste mínimo 4,5:1, foco visível, rótulos para leitores de tela, avisos e alarmes em `aria-live`, `prefers-reduced-motion` respeitado. Leitura fácil para 8 anos.
- Na TV, textos legíveis a 3 m. Sem informação passada só por som. Vibração apenas onde o navegador permitir (o Safari do iPhone não permite), sempre com alerta visual e só em aviso público (travessura e reunião), nunca no susto.
- Os 12 símbolos de pessoa precisam ser distinguíveis por forma e letra (as 12 fichas finais entraram na Etapa 8, mockup 19). A ficha de quem foi eliminado fica vazada, com borda tracejada e o texto "eliminado".

## 15. Originalidade e propriedade intelectual

- **Não usar:** "Among Us", "Impostor", "Crewmate", "Emergency Meeting", "sus", o astronauta ou o feijão; nomes, papéis, arte e falas de Goose Goose Duck, Project Winter e First Class Trouble; "Ganso" e "Pato" como papéis.
- **Mansão:** evitar "assombrada" e "fantasma" e personagens de jogos de mansão conhecidos (a série *Luigi's Mansion*, a atração *Haunted Mansion*); evitar o visual e os nomes do jogo de detetive *Clue/Cluedo*.
- Nome, tema, papéis, mapa, textos, sons e interface são originais. A política de criações de fãs da Innersloth trata como propriedade intelectual do Among Us personagens, nomes, falas, cenas, logotipos e arte e não aceita pedidos de licença: padrão do projeto é originalidade total.
- O nome "Quem Bagunçou?" e o tema dependem de consulta ao INPI (jogos, software e entretenimento) e de revisão jurídica. Este documento não é parecer jurídico.

## 16. Público, privacidade e conformidade

- Todas as idades (8+), gratuito. Sem conta, sem compras, sem anúncios, sem rastreadores, sem analytics. Chat só na reunião, efêmero, sem histórico. Nada de dado pessoal em logs.
- **Nome digitado:** pode ser o nome real de uma criança, que aparece na tela de todos da sala e na TV. É dado pessoal: fica só na memória e no armazenamento da sala (que expira em 12 h), nunca em log. O texto do campo sugere "nome ou apelido". Entra na revisão jurídica junto com o chat.
- Como o jogo pode ser acessado por crianças, a LGPD (art. 14, tratamento de dados de crianças e adolescentes) e o ECA Digital (Lei 15.211/2025) devem ser revisados pelo dono do projeto com um advogado antes da publicação, **principalmente por causa do chat livre**. Recomendação: partidas com crianças usam o modo "só frases prontas".
- Tom leve: "eliminado" e "susto", sem violência explícita e sem palavras de morte. A sombra continua jogando.
- Privacidade de tela: "segure para ver" o papel, com aviso. Espiar a tela do vizinho é inerente ao gênero presencial.

## 17. Glossário PT para EN (nomes no código)

| PT | EN |
| --- | --- |
| Quem Bagunçou? | `who-made-the-mess` |
| A Mansão | `mansion` |
| Mesa, assento, anfitrião | `table`, `seat`, `host` |
| Sala, porta, passagem secreta | `room`, `door`, `secretPassage` |
| Sótão, Biblioteca, Quarto de hóspedes | `attic`, `library`, `guestRoom` |
| Cozinha, Hall, Sala de jantar | `kitchen`, `hall`, `diningRoom` |
| Porão, Jardim de inverno, Garagem | `basement`, `conservatory`, `garage` |
| Estação, tarefa, puzzle | `station`, `task`, `puzzle` |
| Nível (fácil, médio, difícil) | `level` (`easy`, `medium`, `hard`) |
| Pontos, casa arrumada | `points`, `houseProgress` |
| Festa (relógio) | `party` (`partyClock`) |
| Morador, Traquinas | `resident`, `trickster` |
| Susto | `scare` |
| Eliminado, sombra, achado | `eliminated`, `shade`, `finding` |
| Reunião, sino, votação, pular | `meeting`, `bell`, `vote`, `skip` |
| Travessura | `prank` |
| Apagão, porta trancada, pane | `blackout`, `doorLock`, `breakdown` |
| Fusíveis, válvula | `fuses`, `valve` |
| Quadro de presença | `presenceBoard` |
| Tarefa de fachada | `decoyTask` |
| Dica (sob medida) | `hint` |
| Papel especial, habilidade, descanso | `specialRole`, `ability`, `cooldown` |
| Vigia, Zeladora, Escorregadio | `watcher`, `caretaker`, `sneaky` |
| Espiar, Mãos rápidas | `peek`, `quickHands` |
| Chat da reunião, frase pronta | `meetingChat`, `quickPhrase` |
| Aviso (da casa) | `notice` |
| Visão do assento, visão da mesa | `SeatView`, `TableView` |
| Revanche | `rematch` |

## 18. Pontos em aberto e hipóteses a validar

1. **Graça do modelo em salas.** Era a maior incerteza: sem movimento contínuo, o jogo poderia parecer morno. **Portão da Etapa 2 aprovado pelo dono do projeto em 09/12/2026:** o modelo em salas segue; o plano B (rodadas simultâneas) fica guardado. Os valores continuam (inicial) e podem ser ajustados nos dados a cada novo teste com pessoas.
2. **Valores dos pontos** (1/2/3) e do total: calibrar por tempo mediano medido. Simulação (Etapa 4): com os tempos-meta, 22, 42 e 62 s por tarefa, coerente com 1/2/3; recomendação de manter até medir os tempos reais (`docs/sim-analysis.md`).
3. **Dica sob medida:** confirmar o custo (1ª grátis; depois espera de 10 s, sem perder pontos) e a "ajuda de colega" (depois da v1). A simulação não mede (os bots não pedem dica): fica para o teste com pessoas.
4. **Susto não achado e igualdade:** se o jogo acaba por igualdade sem ninguém achar a sombra, a tela final precisa explicar a linha do tempo.
5. **Mínimo de 3 pessoas** e jogos com muitos bots (a testar).
6. **Reunião cancela travessuras** e sino desativado na Pane (a testar).
7. **Quem é espiado não é avisado** (a testar).
8. **Celular que dorme ou perde conexão**, principalmente iPhone: Wake Lock, reconexão e bot assume (a testar em aparelhos reais).
9. **Nome digitado com menores:** revisão jurídica (LGPD art. 14, ECA Digital) antes da publicação; o dono do projeto revisa a lista de palavras bloqueadas (`packages/content/src/data/blocked-words.json`).
9. **Chat livre com menores:** revisão jurídica (seção 16). **Adiada pelo dono do projeto em 10/12/2026** (registro de decisões): continua pendente.
10. **Nome e tema:** consulta ao INPI e revisão jurídica (seção 15). **Adiadas pelo dono do projeto em 10/12/2026**: continuam pendentes.
11. ~~**Os 12 símbolos de pessoa:** definir os 4 que faltam (Etapa 8).~~ **Decidido em 10/12/2026** (mockup 19, registro de decisões).
12. **Hospedagem gratuita:** **decidido em 09/12/2026:** a publicação será na Cloudflare, no **plano gratuito** (registro de decisões). Continua a medir na Etapa 6: a duração das salas acordadas, que é o gargalo do plano (spec, seção 9), e o limite de CPU por requisição, mensagem e alarme (ponto 25).
13. ~~Votação, "maioria de Pular"~~ **Decidido em 09/12/2026** (registro de decisões).
14. ~~Ordem de precedência da vitória~~ **Decidido em 09/12/2026** (seção 10 e registro de decisões).
15. ~~Nome do símbolo da pessoa~~ **Decidido em 09/12/2026:** `badge` (registro de decisões).
16. ~~Válvulas no tipo da Pane~~ **Decidido em 09/12/2026:** chave por `StationId` (registro de decisões).
17. ~~Mínimo de 3 pessoas e partidas só com bots~~ **Decidido em 09/12/2026:** validado no lobby (`kit`), não no motor.
18. ~~Escorregadio "se houver Traquinas suficientes"~~ **Decidido em 09/12/2026:** mínimo de 2 Traquinas, em dados (seção 11).
19. **`kit` dos outros projetos (Etapa 6):** a spec diz que o `kit` vem do `five-weave`, do `senhorio-web` e do `village-flood`, mas esses repositórios não estão acessíveis nas sessões deste projeto. Decidir entre dar acesso de leitura a eles ou escrever o `kit` a partir da spec.
20. **TV mínima suportada (Etapa 7):** o build tem alvo `es2017`, mas o runtime do Svelte 5 usa `Proxy`, que não tem polyfill: TVs muito antigas não rodam a mesa. Definir a TV (sistema e versão do navegador) mínima e os aparelhos de teste.
21. **Textos a alinhar na viabilidade:** "Partida: 10 a 15 minutos" (viabilidade) e "8 a 14 minutos" (regras, duração mediana); "ajuda de colega" como "v1.1" (viabilidade) e "depois da v1" (regras).
22. **Escolhas técnicas recomendadas, a aprovar quando forem usadas:** validador de schema Zod 4 (Etapa 1); PRNG `sfc32` (Etapa 1); QR com `qrcode-generator` (Etapas 6 e 7); fontes Fredoka e Nunito hospedadas com o app via @fontsource (Etapa 5); alfabeto do código da sala `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (Etapa 6).
23. ~~Desconto de dica e casa 100%~~ **Decidido em 09/12/2026:** a dica paga custa só a espera de 10 s, sem tirar pontos (`hints.pointPenalty: 0`). 100% da casa = todas as tarefas feitas (seção 6.4).
24. ~~Escolhas de implementação da Etapa 1~~ **Decidido em 09/12/2026** (registro de decisões). Continuam **a testar**:
    - **Sombra faz as próprias tarefas** (e não conserta, não usa o quadro de presença nem espia): medir na simulação (Etapa 4) se dá vantagem demais aos Moradores (seção 9). **Medido:** as sombras fazem de 21% a 29% dos pontos da casa; se o teste com pessoas mostrar Moradores fortes demais, a alternativa "tarefa da sombra vale menos" é a candidata (`docs/sim-analysis.md`).
    - **Sensação no protótipo (Etapa 2):** quadro de presença ao vivo e "fica parado"; uma travessura de cada tipo por vez, descanso de cada Traquinas e Traquinas podendo segurar fusíveis e válvulas; Zeladora na Pane (tempo de segurar pela metade); votação (voto definitivo, encerramento quando todos votam, voto em qualquer pessoa "na partida").
    - Ficam como estão: andar fecha o puzzle aberto (progresso guardado a partir da Etapa 3), solta o conserto e interrompe a tarefa de fachada; com o chat desligado, a fase de discussão continua (conversa por voz); o anfitrião silencia até o fim da partida; na reunião, quem andava para, os vivos voltam ao Hall, as sombras ficam onde estavam e os achados não avisados continuam nas salas; o descanso inicial do susto termina junto com o início protegido; o filtro de palavras do chat fica no servidor (Etapa 6); a ação `ready` e a fase `lobby` ficam no `kit` (Etapa 6).
25. **Escolhas da Etapa 3 (puzzles), aprovadas pelo dono do projeto em 09/12/2026** (registro de decisões). Continuam **a testar com pessoas**, com ajustes só nos dados (spec, seção 6; relatório em `docs/puzzle-report.md`):
    - **Cofre:** cada tentativa diz, por dígito, "certo", "é maior" ou "é menor". É generoso: o solucionador acha qualquer código em 4 tentativas, com 3, 4 ou 5 dígitos (mais dígitos só dão mais trabalho). Alternativas, se ficar fácil demais: só "certo/errado" por dígito, ou só contar quantos estão certos.
    - **Palavras:** a tentativa usa as mesmas letras em outra ordem; a resposta diz, por posição, se a letra está certa. Lista inicial com 95 palavras (35 de 4 letras, 30 de 5, 30 de 6), sem acento, sem cedilha e sem duas palavras anagramas entre si. Lista aprovada pelo dono do projeto; palavras com anagrama comum fora da lista (por exemplo, BOLO e LOBO) seguem a observar no teste com pessoas.
    - **Sequência:** errar um botão recomeça a entrada; a sequência aparece ao abrir e o botão "Ver a sequência" mostra de novo.
    - **Escolha da ajuda:** ordem laço → recomeçar; erros seguidos → revela um acerto; progresso a partir de 80% → "falta pouco"; parada → lembra a regra; sem sinal → revela um acerto. Limites em dados: `hints.almostProgress` 0,8 e `hints.loopRepeats` 3 **(inicial)**.
    - **Duração por tipo e nível (hipótese do relatório):** o Sudoku mini passa das metas (cerca de 39, 72 e 97 s contra 20, 40 e 60 s); Fios, Sequência e Encanamento difícil ficam abaixo. Ajustar só nos dados (`puzzleParams`), depois do teste com pessoas e da simulação (Etapa 4).
    - **CPU no servidor:** no pior caso medido, gerar um Encanamento difícil levava cerca de 21 ms e um Sudoku difícil cerca de 11 ms; depois da otimização das buscas (10/12/2026, mesmos puzzles gerados), cerca de 3 ms cada (na máquina de desenvolvimento, `docs/puzzle-report.md`). Como a hospedagem será o plano gratuito da Cloudflare, a Etapa 6 confere o limite de CPU desse plano na documentação oficial (não foi possível consultá-la nesta etapa) e mede o pior caso no próprio Worker. Se passar do limite: reduzir os tamanhos em `puzzleParams` ou o orçamento de busca do Encanamento, ou gerar o puzzle antes de a pessoa abrir a estação, fora do caminho de uma ação.
26. **Equilíbrio na simulação (Etapa 4)** (`docs/sim-analysis.md`; relatório em `docs/sim-report.md`; cenários em `docs/sim-calibration.md`):
    - **Vitória dos Moradores fora da meta de 5 a 8 assentos** com os dados atuais: 70%, 90%, 98% e 32% (metas: 40% a 60% de 5 a 7; 45% a 55% com 8). O equilíbrio segue o número de eliminações que cada Traquinas precisa até a igualdade, que dá saltos porque o número de Traquinas é inteiro. Nenhum valor global testado (descanso do susto de 15 a 60 s, 2 Traquinas com 6 e 7 assentos, duração da festa) põe todas as faixas na meta. Com 6 assentos, nenhum cenário ficou entre 40% e 60%.
    - **Opções:** (a) medir primeiro o tempo real das pessoas nos puzzles (recomendado: com os bots 1,5× mais lentos, a vitória dos Moradores cai de 20 a 30 pontos) e rodar a simulação de novo; (b) descanso do susto por número de assentos (`scare.cooldownMsByPlayers`), que pede uma mudança pequena no motor; (c) aceitar que salas pequenas favoreçam os Moradores e confirmar com pessoas.
    - **Duração com 5 assentos:** 7,0 min (meta 8 a 14), porque os bots fazem tudo no tempo-meta; com bots 1,5× mais lentos, 8,9 min.
    - **Duração de 5 a 8 assentos com o chat de 60 s (10/12/2026):** 6,4, 7,4, 7,7 e 7,8 min (meta 8 a 14; com 90 s eram 7,0, 8,5, 8,7 e 8,9). As reuniões dos bots ficaram 30 s mais curtas e os bots continuam fazendo tudo no tempo-meta. A meta não mudou: rever com o tempo real das pessoas.
    - Essas diferenças estão em `ci.knownGaps` (`sim-targets.json`): a CI mostra, mas não quebra por elas.
27. ~~**Vibração de quem levou um susto (achado na revisão de acessibilidade, Etapa 8).**~~ **Decidido em 10/12/2026:** o celular vibra só na travessura e na reunião (registro de decisões).

## 19. Registro de decisões

Decisão nova entra no topo, com data e motivo.

- **10/12/2026 — Ninguém vota em si mesmo (decisão do dono do projeto).** O motor recusa o voto no próprio assento (`invalid-target`) e a tela não oferece essa opção. Motivo: votar em si mesmo não faz sentido no jogo. Os bots já não faziam isso, então a simulação não muda.
- **10/12/2026 — Aviso "esperando a outra válvula" na Pane (decisão do dono do projeto).** Quem segura uma válvula sozinho vê no celular que falta alguém na outra válvula; com as duas seguras, vê a contagem até o conserto. A `SeatView` ganhou `repair` (só do próprio assento: a estação que a pessoa segura, se está esperando e, quando as duas estão seguras, o início e o fim do conserto). Motivo: o conserto exige duas pessoas ao mesmo tempo e, sem o aviso, quem segura sozinho não sabe por que nada acontece. Revela só se há alguém na outra válvula, o que as duas pessoas já combinam de fazer; não revela quem é. O tempo até o fim já mostrava, antes, se a outra pessoa era a Zeladora (conserto mais rápido).
- **10/12/2026 — Revisão jurídica e consulta ao INPI adiadas (decisão do dono do projeto, Etapa 9).** As duas não serão feitas agora e não bloqueiam a publicação. Continuam registradas como pendentes (seção 18, itens 9 e 10). Os riscos ficam aceitos pelo dono do projeto até a revisão. Nenhum documento afirma conformidade jurídica. Os riscos são:
  - **Chat livre com menores** (LGPD art. 14, ECA Digital): hoje a sala começa com o chat **livre**. As mitigações já existentes são o chat efêmero, só texto, a lista de palavras e o "silenciar" do anfitrião. O lobby também sugere "Só frases prontas" com crianças.
  - **Nome digitado**, que pode ser o nome real de uma criança. Some com a sala e nunca vai para log.
  - **Nome "Quem Bagunçou?"**, ainda sem consulta de marca.
- **10/12/2026 — Publicação pelo GitHub Actions, à mão e só a partir da `main` (Etapa 9).** O fluxo "Publicar" (`deploy.yml`) repete as checagens da CI e roda `wrangler deploy`. As credenciais (`CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`) ficam como segredos do ambiente `production` do GitHub, liberado só para a `main`. O token tem as menores permissões que bastam. A CI comum continua só lendo, sem publicar. Passo a passo em `docs/deploy.md`.
  Motivo: publicar de um lugar só, rastreável e sem credencial em computador ou no repositório.
- **10/12/2026 — O celular vibra só em aviso público (ponto em aberto 27, decidido pelo dono do projeto).** A vibração fica só na travessura e na reunião, sempre junto do aviso na tela e só onde o navegador permite. O celular de quem levou um susto não vibra mais.
  Motivo: com todos na mesma sala de verdade, quem está ao lado sentiria ou ouviria a vibração e saberia da eliminação antes de alguém achar a sombra.
- **10/12/2026 — Nome e logo aprovados pelo dono do projeto.** "Quem Bagunçou?" e o logo "Casa torta" (`docs/brand/`) deixam de ser provisórios para o projeto. Continuam dependendo da consulta ao INPI e da revisão jurídica, na Etapa 9, antes da publicação; por isso o nome segue em uma única constante (`appName`).
- **10/12/2026 — Sons originais só para avisos públicos (Etapa 8, aprovado pelo dono do projeto).** Três sons curtos, gerados no próprio navegador (WebAudio, sem arquivos de áudio): travessura começou, reunião começou e fim da partida. Com mesa, o som toca na TV e os celulares ficam quietos; sem mesa, toca nos celulares. Botão "Som" (ligado ou desligado, guardado no aparelho) no lobby do celular, no lobby da mesa e na aba Casa. Nenhum som é o único aviso: cada um vem junto de um alarme ou de uma tela.
  Motivo: um som de tarefa feita, de dica ou de susto no celular seria ouvido por quem está perto e contaria algo privado.
- **10/12/2026 — Fichas finais e ícone maskable (mockup 19, aprovado pelo dono do projeto).** As 4 fichas que faltavam ganham a arte final: I pentágono e L divisa com cantos arredondados, J estrela mais gorda e K coração redondo. A cruz (H) ganha braços mais grossos. A letra de todas usa Nunito 800, centrada pelo meio visual de cada forma. As cores não mudam. As formas de cantos arredondados ganham um contorno da mesma cor e ficam um pouco menores, para parecerem do mesmo tamanho que as outras. A ficha de quem foi eliminado fica vazada (fundo azul-escuro, borda tracejada clara e letra clara), em vez de cinza. Os contrastes são conferidos em teste: letra com pelo menos 4,5:1 e contorno com pelo menos 3:1. O PWA ganha o ícone maskable (512 e 192 px, com a casa dentro da área segura).

- **10/12/2026 — Mapa da casa na mesa (mockup 18, aprovado pelo dono do projeto).** O mapa entra no lugar do cartão "A TV não mostra onde ninguém está" (a frase vira legenda do mapa). Mostra só o público: as 9 salas, o nível, as portas e as passagens secretas. Nenhuma pessoa aparece, e a porta trancada também não (o alarme público não diz qual porta é). Na Pane e no Apagão, a sala do conserto fica em destaque (borda tracejada, ícone e "Conserte aqui", nunca só cor). As travessuras ganham um espaço fixo acima do mapa (com duas ou três, viram linhas baixas), para o mapa não pular de lugar; a lista de pessoas vira uma linha por pessoa e os avisos vão para a esquerda. **Avisos da casa na mesa:** no máximo os 5 mais novos, e só os que cabem inteiros no cartão (o que não cabe some, nunca aparece cortado). A tela da reunião não muda. Sem mudança no motor: a mesa lê o mapa fixo e os alarmes da `TableView`.
- **10/12/2026 — Passagens secretas visíveis para todos no mapa.** Onde ficam as passagens (Sótão ↔ Porão, Garagem ↔ Quarto de hóspedes) passa a ser informação pública: aparece no mapa de todos os celulares e no mapa da mesa; só os Traquinas continuam podendo usá-las. Aprovado pelo dono do projeto.
  Motivo: o "Como jogar" já contava a todos onde ficam as passagens; e saber que existe um atalho ajuda os Moradores a desconfiar de quem aparece rápido demais numa sala distante.
- **10/12/2026 — Aba Mapa no celular (quarta aba, depois de Casa).** Pedido do dono do projeto. O mapa fica em pé (a casa tem 3 × 3 salas e cabe na tela; o iPhone não deixa o site travar a tela deitada) e é só para ver (andar continua na aba Sala). Mostra só o que a própria pessoa já sabe: o mapa fixo, a própria sala, as salas das próprias tarefas, os níveis, as portas trancadas vistas da própria sala e as passagens secretas (de início só para os Traquinas; para todos desde a decisão seguinte). Nunca mostra a posição de ninguém; a tela lê só a `SeatView` da própria pessoa, sem mudança no motor.
  Motivo: no teste em aparelhos, faltava ver a casa inteira para planejar o caminho até as tarefas.
- **10/12/2026 — Festa de 10, 15 ou 20 min, com 15 min como padrão (antes 10, 12 ou 15, padrão 12).** Pedido do dono do projeto (`partyDurationsMs` em `rules.json`, ainda **(inicial)**). Simulação com 1.000 partidas por número de assentos e cada duração como padrão: resultados iguais com 10, 15 e 20 min, porque os bots terminam antes do relógio (o relógio para nas reuniões); a escolha só pesa com pessoas. No plano gratuito, a partida mais longa gasta mais cota (pior caso razoável: cerca de 85 partidas por dia com 15 min e 68 com 20 min, spec, seção 9). O teto de 90 partidas por dia não mudou: o uso esperado é de menos de 50 partidas por dia, e se a cota da Cloudflare acabar antes, o app mostra "servidor cheio" com a hora da volta (21:00 em Brasília) em vez de "sala não encontrada" ou de tentar reconectar para sempre.
  Motivo: mais tempo para as tarefas e a conversa com pessoas; 20 min para grupos maiores ou mais calmos.
- **10/12/2026 — Chat da reunião de 90 s para 60 s.** Pedido do dono do projeto depois do teste em aparelhos (`meeting.chatMs` em `rules.json`, ainda **(inicial)**). Simulação antes e depois (2.000 partidas por número de assentos, mesmas sementes): a vitória dos Moradores não muda além do ruído (de 5 a 12 assentos: 70/90/98/33/56/75/18/34% com 90 s e 68/90/98/34/57/74/18/35% com 60 s), nem o número de reuniões, sustos e travessuras. A duração mediana cai de 0,6 a 2 min (por exemplo, 8 assentos: de 8,9 para 7,8 min; 12 assentos: de 12,3 para 10,3 min), e de 6 a 8 assentos fica abaixo da meta de 8 min (ponto em aberto 26; `ci.knownGaps`). No plano gratuito, o pior caso razoável de uma sala acordada cai de cerca de 1.080 s para 1.020 s (spec, seção 9). A reunião inteira fica em cerca de 1 min 43 s (3 + 60 + 30 + 10 s).
  Motivo: 90 s de chat parecia longo na partida de teste; a votação continua com 30 s.
- **10/12/2026 — "Jogar de novo" e "Sair" na tela final.** O anfitrião leva todos de volta ao lobby (mesmos assentos, nomes, opções e bots); cada pessoa pode sair. A mesa avisa que o anfitrião começa a revanche pelo celular. Cada nova partida conta de novo no teto diário de partidas do servidor.
  Motivo: no teste em aparelhos, a partida acabava e nada acontecia; a revanche já estava prevista (seção 10), mas sem botão.
- **10/12/2026 — Nome digitado no lobby, no lugar do apelido sorteado.** Pedido do dono do projeto depois do primeiro teste em aparelhos: cada pessoa digita o nome ou apelido (3 a 10 caracteres, inicial, em `room.json`), sem nome vazio, sem repetir na sala e sem palavrão ou palavra nojenta (lista em `blocked-words.json`, melhor esforço). O botão "Trocar" do apelido sorteado saiu; os bots continuam com apelido de listas. Substitui a regra "apelido montado por listas, sem texto livre fora do chat". Risco aceito: o nome pode ser o nome real de uma criança (dado pessoal); mitigação: some com a sala, nunca vai para logs, e o texto do campo sugere apelido. Revisão jurídica antes da publicação (seção 18, item 9).
  Motivo: em grupo, nomes conhecidos deixam a dedução e a conversa mais fáceis do que apelidos sorteados.
- **10/12/2026 — Alvo de Smart TV e endereço curto (Etapa 7).**
  - **TV mínima: navegador com Chromium 69** (TVs de cerca de 2020). O app usa módulos ES e `BigInt` ao carregar, então TVs mais antigas não abrem o jogo de qualquer forma. Polyfills próprios cobrem o que o Svelte 5 e o Zod pedem acima disso; o CSS do Svelte é reescrito sem `:where()`. Alternativa descartada: um build separado para navegadores antigos (`@vitejs/plugin-legacy`, com SystemJS e core-js), mais pesado e com dependência nova, para ganhar TVs anteriores a 2020. Rever se o teste em TV real mostrar que o público usa TVs mais velhas. **(a testar)**
  - **Endereço curto `site/CODIGO`** no QR e na mesa: mais fácil de ler na TV e de digitar, e um QR menos denso (melhor leitura de longe).
  - **Mesa aberta num celular** vira entrada como jogador, com aviso (em vez de uma tela de erro).
  - **Tela acesa:** Wake Lock no celular e na mesa durante a partida; sem a API (ou sem HTTPS), uma dica no lobby. A TV pode ter proteção de tela própria, que a página não controla; a dica da mesa manda desligá-la. Uma alternativa com vídeo escondido em loop (técnica do NoSleep.js) fica para depois do teste em TV real, se for preciso.
  Motivo: o roadmap da Etapa 7 e a regra de que a mesa é legível de 3 m e o QR fica sempre visível.
- **10/12/2026 — Etapa 6 aprovada; publicação adiada.** O dono do projeto aprovou a Etapa 6 (servidor e salas) e decidiu **ainda não publicar** o jogo. O teste de CPU na Cloudflare (tech spec, seção 9), item do "pronto quando" da etapa, passa a ser **condição para a primeira publicação**: antes do primeiro `wrangler deploy` público, publicar numa conta de teste, medir o pior caso de gerar puzzle e, se passar do limite, ajustar `puzzleParams`. Motivo: o teste depende da conta da Cloudflare, e o desenvolvimento segue sem publicar.
- **09/12/2026 — Servidor e salas (Etapa 6).** Escolhas técnicas, todas em dados quando são valores (`packages/content/src/data/room.json`, **(inicial)**):
  - **Partida acordada, lobby hibernando.** Durante a partida, a sala usa um temporizador até o próximo prazo ou jogada de bot e grava o estado só nos eventos-chave e a cada 30 s; um alarme de segurança, sempre empurrado para frente, retoma a partida se a sala reiniciar. Alternativa descartada: um alarme por prazo, que gravaria uma linha no banco a cada ação ou prazo (o limite gratuito é de 100.000 linhas escritas por dia) sem economizar duração, porque a sala acorda a cada poucos segundos de qualquer forma. No lobby e depois do fim, a sala hiberna e só um alarme de expiração fica agendado.
  - **Prazos da sala:** bot assume 20 s depois da queda; o bot decide a cada 1,5 s; lobby parado expira em 30 min; sala terminada, em 10 min; partida sem nenhuma conexão por 2 min é encerrada; tudo expira em 12 h. Agrupamento das mensagens em 75 ms.
  - **Começar exige 3 pessoas** (`minHumans`); o resto pode ser bot. Motivo: jogo social; partidas só com bots ficam no sandbox e na simulação.
  - **Limites:** 150 mensagens por 10 s por conexão (o dobro fecha a conexão), mensagem de até 16 KB; por IP, 10 criações de sala e 30 entradas por minuto (binding de rate limit da Cloudflare, chave = hash do IP). O código de 6 caracteres tem cerca de 887 milhões de combinações e as salas vivem no máximo 12 h, então adivinhar por tentativa não compensa.
  - **Contador de uso:** 300 salas e **90 partidas por dia UTC**. A medição (tech spec, seção 9) dá cerca de 94 partidas por dia no pior caso razoável de duração. Por isso o teto de partidas desceu de 150 (valor do primeiro rascunho, nunca publicado) para 90: as partidas novas são recusadas com "servidor cheio" antes do limite, e as que estão em andamento terminam.
  - **Token na primeira mensagem do WebSocket**, nunca na URL (URLs aparecem em logs). O token fica no aparelho por 12 h.
  - **Apelidos:** 24 animais × 24 características (576 combinações), originais, PT-BR com concordância de gênero e EN.
  - **Testes do Worker** com `@cloudflare/vitest-plugin` (dependência de desenvolvimento), porque o `@cloudflare/vitest-pool-workers` foi descontinuado pela Cloudflare.
  - **Celular que volta** vê de novo a tela do papel (segurar para ver) antes da sala. É estado só da tela, e mostrar o papel de novo é seguro.
  - **CPU no plano gratuito:** a documentação não deixa claro se os Durable Objects do plano gratuito têm 10 ms por invocação. O pior passo medido no Node foi de 13,9 ms (gerar um puzzle difícil). O teste na Cloudflare (tech spec, seção 9) fica com o dono do projeto antes de publicar.
  Motivo: caber com folga no plano gratuito sem perder partidas em andamento, e manter os números em dados para calibrar com uso real.
- **09/12/2026 — Fontes hospedadas junto do app.** O dono do projeto aprovou Fredoka e Nunito como dependências de produção (`@fontsource/fredoka` e `@fontsource/nunito`, licença OFL), só com os pesos usados (Fredoka 600 e 700; Nunito 400, 700 e 800) e só o alfabeto latino: cerca de 81 KB em woff2, baixados uma vez e guardados pelo PWA. Nada vem de terceiros. A fonte variável (cerca de 69 KB) foi descartada por risco em navegadores antigos de Smart TV. Motivo: fidelidade aos mockups com peso pequeno e sem chamar serviços externos.
- **09/12/2026 — Telas da Etapa 5 aprovadas; QR com gerador próprio.** O dono do projeto aprovou as telas da Etapa 5, inclusive as que faltavam nos mockups. O QR da sala usa um **gerador próprio** (`apps/web/src/lib/qr.ts`: modo byte, versões 1 a 10, correção M no lobby, desenho em SVG), sem dependência de produção: cerca de 5 KB minificado (2,4 KB com gzip), contra cerca de 21 KB (7,8 KB) da biblioteca `qrcode-generator`. O teste compara o desenho, módulo a módulo, com 55 matrizes de referência de outra implementação (python-qrcode, lidas por um leitor real, ZXing), geradas por um script fora das dependências do projeto. A sala Jardim de inverno passa a ter esse nome também no jogo (o texto dizia "Estufa"). Motivo: peso pequeno, sem dependência nova e o mesmo resultado de uma implementação conhecida.
- **09/12/2026 — Etapa 4 (bots e simulação) aprovada.** O dono do projeto aprovou os bots de régua, a simulação, o relatório e as escolhas técnicas da etapa (registro abaixo), com a passagem para a Etapa 5 (telas). Nenhum valor das regras mudou. O equilíbrio de 5 a 8 assentos continua no ponto em aberto 26; a recomendação registrada é medir primeiro o tempo real das pessoas nos puzzles e rodar a simulação de novo antes de mexer nos dados. Motivo: portão do roadmap.
- **09/12/2026 — Bots e simulação (Etapa 4), escolhas técnicas.** (a) Os bots guardam na memória só o que a própria tela mostrou (quem viu, onde e quando; quem estava na sala; tempo já gasto em cada puzzle). (b) Na reunião, os bots usam **só frases prontas** ("Vi X na sala", "Acho que é X") como canal de informação, e o Traquinas às vezes acusa um Morador ao acaso; sem conversa livre. (c) Na Pane, os Moradores se dividem entre as válvulas pela ordem dos assentos (o que cada um faria sozinho, sem combinar). (d) A simulação é determinística (sementes fixas) e roda em paralelo; as metas ficam em dados (`sim-targets.json`) e uma versão reduzida roda na CI, com as diferenças já explicadas num ponto em aberto (`ci.knownGaps`) sem quebrar o build. (e) A cópia do estado a cada passo divide (sem copiar) regras, mapa e a instância do puzzle, que nunca mudam depois de criados. Motivo: régua mecânica reproduzível, sem vazar informação, e simulação de 80.000 partidas em cerca de 40 min. Nenhum valor das regras foi mudado; a calibração espera a decisão do ponto em aberto 26.
- **09/12/2026 — Hospedagem no plano gratuito da Cloudflare.** O jogo será publicado na Cloudflare (Workers + Durable Objects), no plano gratuito. Os limites do plano (duração diária, requisições e CPU) passam a ser restrição de projeto: a Etapa 6 confere os números na documentação oficial, mede a partida real e ajusta os dados (por exemplo, `puzzleParams`) se o pior caso de CPU não couber. Motivo: decisão do dono do projeto; custo zero na fase de testes.
- **09/12/2026 — Escolhas da Etapa 3 aprovadas.** O dono do projeto aprovou as escolhas de jogo do ponto em aberto 25: retorno do Cofre por dígito (certo, é maior, é menor), lista inicial de 95 palavras, Sequência que recomeça ao errar, ordem de escolha da dica e ajuste das durações só nos dados, depois do teste com pessoas e da simulação. Motivo: fechamento da Etapa 3; os itens seguem a testar com pessoas.
- **09/12/2026 — Puzzles (Etapa 3), escolhas técnicas.** (a) O motor não depende do pacote `puzzles`: define só o contrato e recebe os 8 tipos em `ctx.puzzles`. (b) A instância de cada pessoa nasce ao abrir a estação, com semente de (partida, estação, assento, troca), fica só no servidor e é apagada ao concluir. (c) Cada tipo tem um **solucionador público** (só com o que o celular vê), usado pelos bots e pelos testes; a dica "revela um acerto" usa a instância no servidor. (d) O Encanamento só aceita desenhos que esse solucionador resolve com pouca busca, para garantir bots que sempre terminam e custo de CPU limitado. (e) A dica paga fica guardada no servidor e só aparece quando a espera acaba; o puzzle fica parado nesse tempo. Motivo: informação escondida, testabilidade e custo no servidor. Escolhas de jogo da etapa ficam a testar no ponto em aberto 25.

- **09/12/2026 — Protótipo de sensação aprovado (Etapa 2).** O dono do projeto aprovou o protótipo e a passagem para a Etapa 3 (puzzles), sem ajustes de valores por enquanto. O modelo em salas segue; o plano B (rodadas simultâneas) fica guardado. Os itens "a testar" do ponto em aberto 24 continuam valendo para os próximos testes com pessoas, e o equilíbrio é medido na simulação (Etapa 4). Motivo: portão do roadmap.
- **09/12/2026 — Pontos em aberto 23 e 24 (Etapa 1).** (23) A dica paga custa só a espera de 10 s, sem tirar pontos (`hints.pointPenalty: 0`), para que 100% da casa seja "todas as tarefas feitas"; uma única dica paga não tira mais a vitória por tarefas. (24) A sombra anda, assiste e faz as próprias tarefas, e não conserta, não usa o quadro de presença nem espia; o equilíbrio fica em aberto para a simulação (Etapa 4). As demais escolhas de implementação da Etapa 1 foram confirmadas; quadro de presença, travessuras, Zeladora na Pane e votação voltam a ser avaliados no protótipo de sensação (Etapa 2). Mudança: a votação acaba quando todos que aparecem "na partida" já votaram (`meeting.endVoteWhenAllVoted`), mas vai até o fim do prazo se houver sombra ainda não achada, para não revelar a eliminação. Motivo: barra honesta e fácil de entender, ninguém fica de fora depois do susto e reunião mais ágil sem vazar informação; propostas do Claude aprovadas pelo dono do projeto.
- **09/12/2026 — Pontos em aberto 13 a 18 (Etapa 1).** (13) Pular conta como candidato: Pular mais votado ou empate no topo = ninguém eliminado. (14) Ordem de precedência da vitória na seção 10. (15) O símbolo da pessoa (forma, cor e letra) chama-se `badge` no código, para não confundir com o token de autenticação do assento. (16) O estado da Pane guarda as válvulas pelo `StationId`, e não por sala fixa. (17) O mínimo de 3 pessoas é validado no lobby (`kit`); o motor aceita partidas só com bots (sandbox e simulação). (18) O Escorregadio exige pelo menos 2 Traquinas (valor em dados). Motivo: remover ambiguidades antes do motor; propostas do Claude aprovadas pelo dono do projeto.
- **09/12/2026 — Validador de schema.** Zod 4, só no pacote `content` (o motor continua sem dependências). Motivo: biblioteca conhecida e mantida, sem dependências, licença MIT.
- **09/12/2026 — Stack confirmada (Etapa 0).** TypeScript 6 estrito, Svelte 5, Vite 8 com PWA, pnpm 11, Vitest 4, fast-check, Playwright, axe-core, ESLint 10, Prettier 3 e Cloudflare Workers + Durable Objects (wrangler 4). Motivo: a proposta da spec, com as versões mais novas compatíveis entre si (TypeScript 7 e Vitest 5 ainda não são aceitos por ferramentas da stack). Sem arquivo de licença por enquanto (todos os direitos reservados); E2E de fumaça no CI desde a Etapa 0. Detalhes em `CLAUDE.md`.
- **08/12/2026 — Logo provisório.** Conceito A, "Casa torta": casa inclinada com um "?" no lugar da janela e faíscas rosa e azul, em amarelo sobre azul-noite (arquivos em `docs/brand/`). Motivo: leitura direta de "A Mansão" e do nome em forma de pergunta. Provisório, como o nome: entra na consulta ao INPI e na revisão jurídica.
- **08/12/2026 — Nome e tema.** Nome **Quem Bagunçou?**, tema **A Mansão** (nome de código `who-made-the-mess`). Motivo: nome curto, em forma de pergunta, que combina com a barra "Casa arrumada" e não depende do tema. Sujeito a INPI e revisão jurídica.
- **08/12/2026 — Modo sem TV, Opção A.** Três abas (Sala, Tarefas, Casa) e alerta fixo no topo. A Opção B (tudo em uma tela) ficou só nos mockups.
- **08/12/2026 — Tarefas e estações.** Nível por sala; mais difícil, mais pontos; puzzle sorteado por partida; cada pessoa com a sua instância da estação; os pontos contam por tarefa atribuída. Sair sem penalidade e dica sob medida.
- **08/12/2026 — Chat temporizado na reunião.** Chat efêmero com tempo fixo, seguido da votação. Eliminado só lê. Revelar o papel ao eliminar: sim.
- **08/12/2026 — TV opcional.** O jogo roda só com celulares.
- **07/12/2026 — Modelo em salas em tempo real.** Mapa como grafo de 9 salas, em vez de 2D contínuo. Motivo: custo e sensação (joystick, colisão, campo de visão, servidor autoritativo de movimento) e testabilidade por simulação. Rodadas simultâneas ficam como plano B.
- **07/12/2026 — Puzzles próprios, sem API.** Geradores com solucionador e dica, em vez de API externa (chave, limites comerciais, resposta exposta, disponibilidade).
- **07/12/2026 — "Eliminado" e "sombra".** Sem palavras de morte; quem é eliminado continua fazendo tarefas, para ninguém ficar de fora.
