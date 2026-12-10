# Mockups de Quem Bagunçou?

Esta pasta guarda os mockups da v1: `png/` (uma imagem por tela, em 2x), `00-visao-geral.png` (todas as telas em uma imagem), `who-made-the-mess-mockups.pdf` (todas as telas em um só arquivo) e `source/` (código-fonte dos mockups: arquivos `.dc.html` e `canvas.json`).

Os mockups são **referência visual**, não especificação. Em qualquer conflito, valem as regras (`docs/who-made-the-mess-rules.md`) e a especificação técnica.

## Telas incluídas (17)

| Arquivo | Formato | Conteúdo |
| --- | --- | --- |
| `Main` (`png/01-Fluxo-geral.png`) | 1280 × 720 | Fluxo geral e quadro de telas |
| `Mapa` (`png/02-Mapa-da-Mansao.png`) | 1280 × 720 | A Mansão: 9 salas, 10 portas, 2 passagens secretas, níveis |
| `MesaJogo` (`png/03-Mesa-jogo.png`) | 1280 × 720 | Mesa (TV) durante a partida: só informação pública (substituído pelo mockup 18, mesa com o mapa) |
| `MesaReuniao` (`png/04-Mesa-reuniao.png`) | 1280 × 720 | Mesa durante a reunião |
| `Papeis` (`png/05-Papeis.png`) | 1280 × 720 | Papéis, número de Traquinas e papéis especiais |
| `CelPapel` (`png/06-Cel-papel.png`) | 390 × 844 | Papel em segredo (segure para ver) |
| `CelSala` (`png/07-Cel-sala.png`) | 390 × 844 | Sala atual: pessoas, estações, portas |
| `CelTarefa` (`png/08-Cel-tarefa.png`) | 390 × 844 | Tarefa-puzzle com dica |
| `CelTraquinas` (`png/09-Cel-traquinas.png`) | 390 × 844 | Painel do Traquinas (susto, travessuras) |
| `CelVoto` (`png/10-Cel-voto.png`) | 390 × 844 | Votação |
| `CelEliminado` (`png/11-Cel-eliminado.png`) | 390 × 844 | Sombra (eliminado) |
| `CelSalaTabs` (`png/12-Cel-aba-sala.png`) | 390 × 844 | Modo só celulares: aba Sala |
| `CelCasa` (`png/13-Cel-aba-casa.png`) | 390 × 844 | Modo só celulares: aba Casa (pontos, jogadores, avisos) |
| `CelTudoEmUma` (`png/14-Cel-opcao-B-registro.png`) | 390 × 844 | Opção B (tudo em uma tela), **só registro**, não será implementada |
| `CelReuniaoChat` (`png/15-Cel-reuniao-chat.png`) | 390 × 844 | Reunião com chat |
| `CelResultado` (`png/16-Cel-resultado.png`) | 390 × 844 | Resultado da votação |
| `CelEspiar` (`png/17-Cel-espiar.png`) | 390 × 844 | Vigia espiando uma sala |

## Diferenças entre os mockups e as regras

- **Nível:** o nível pertence à **sala** (Fácil 1 ponto, Médio 2, Difícil 3). Nenhum mockup deve mostrar nível de jogador. Se algum texto sugerir isso, ignore.
- **Pontos e tempos** nos mockups são valores **iniciais** e serão calibrados (regras, seção 18).
- **Nomes de pessoas** (Ana, Bruno, Carla...) são exemplos fictícios; o jogo usa apelidos gerados por listas.
- **Fichas de pessoa:** 8 desenhadas (círculo, quadrado arredondado, triângulo, losango, hexágono, octógono, escudo, cruz). Faltam 4 para 12 pessoas (pentágono, estrela, coração, divisa), a definir na Etapa 8 (feito: mockup 19).
- **Opção B** (tudo em uma tela do celular) está desenhada só para registro. A decisão é a **Opção A** (3 abas: Sala · Tarefas · Casa; a aba Mapa entrou depois, em 10/12/2026, sem mockup).
- **Recursos de CSS:** os mockups usam `clip-path`, `inset` e `gap` por rapidez. Na implementação, desenhe as fichas e ícones em **SVG** e evite esses recursos na tela da mesa (Smart TVs antigas).
- **Fontes:** Fredoka (títulos) e Nunito (texto), carregadas do Google Fonts nos mockups. Na implementação, hospede as fontes junto do app (sem chamar terceiros em produção, por privacidade e por funcionar sem internet externa).
- **Nome e logo:** "Quem Bagunçou?" e o logo foram aprovados pelo dono do projeto em 10/12/2026; a consulta ao INPI continua pendente (pílula "Nome em verificação (INPI)" nos mockups, que o app não mostra). Os mockups **não** mostram o logo; o logo aprovado está em `docs/brand/`. Na Etapa 5, aplique-o nos cabeçalhos (mesa e lobby) e no PWA.

## Telas que faltavam (desenhadas na Etapa 5, a aprovar)

Todas as telas abaixo já existem no app e podem ser vistas na **galeria de telas**
(`pnpm --filter @who-made-the-mess/web dev`, depois `#/screens`), cada uma montada com um estado
real do motor, em português e em inglês, no celular e no tablet deitado. As telas novas têm a
marca "Nova" na lista. A galeria é só de desenvolvimento (não entra no build).


- Lobby do celular (apelido, opções do anfitrião, bots) e lobby da mesa (QR e código de 6 caracteres).
- Revelação do papel **Traquinas** (parceiros) e do papel de Morador, com a contagem inicial.
- Fim da partida (vitória de cada lado, motivo, revelação dos papéis).
- Tela do **Hall** com o sino; tela de **reportar achado** (sombra encontrada).
- Estado de **porta trancada** (botão desabilitado, com contagem).
- Visão de **Apagão** ("Alguém" no lugar dos nomes) para Moradores e para Traquinas.
- Interfaces de **conserto**: fusíveis (segurar 4 s) e válvula (segurar 3 s, duas ao mesmo tempo na Pane).
- **Quadro de presença** (Biblioteca).
- Chat **somente leitura** para eliminados; estado de chat desligado e de "só frases prontas".
- Fluxo da **tarefa de fachada** (Traquinas) e feedback de **tarefa concluída** (pontos ganhos).
- Estado de **espera da dica** (10 s) e de **trocar o puzzle** (15 s).
- Interfaces dos **8 tipos de puzzle** (os mockups mostram só um exemplo de tarefa).
- Estado de **conexão perdida**, **bot assumiu** e **servidor cheio**.
- Versões em **inglês** e telas de **tablet** (celular na horizontal).

Diferenças da implementação em relação aos mockups (a aprovar):

- **Fichas 9 a 12** (pentágono, estrela, coração, divisa) entraram como **provisórias**, para a
  partida de 12 funcionar; a arte final veio na Etapa 8 (mockup 19).
- A ficha **F** (octógono) usa `#8D96C4` em vez da cor do mockup, para a letra ter contraste
  de 4,5:1.
- **Fontes:** Fredoka (600 e 700) e Nunito (400, 700 e 800) hospedadas junto do app, pelo
  `@fontsource`, só com o alfabeto latino (cerca de 81 KB). O peso 900 dos mockups vira 800.
- **QR do lobby da mesa:** gerado pelo próprio app (`apps/web/src/lib/qr.ts`, sem dependência), em SVG,
  com o código e o endereço escritos embaixo.
- Na mesa, com mais de 8 pessoas, a lista passa para 3 colunas para caber na tela.

## Mesa com o mapa da casa (aprovada e implementada em 10/12/2026)

Fonte: `source/MesaMapa.html` (abra no navegador depois do `pnpm install`, que traz as fontes).
Imagens: `png/18-Mesa-mapa-1-sem-travessura.png` a `png/18-Mesa-mapa-7-ingles.png`, em 2x, cada uma
com uma faixa de explicação embaixo.

O mapa entra no lugar do cartão "A TV não mostra onde ninguém está" e mostra só o que é público: as 9
salas, o nível de cada uma, as portas e as passagens secretas. **Nenhuma pessoa aparece no mapa**, e a
porta trancada também não (o alarme não diz qual porta é). Na Pane e no Apagão, a sala do conserto fica
destacada (borda tracejada laranja, ícone no canto e "Conserte aqui").

| Imagem | Estado |
| --- | --- |
| 1 | 12 pessoas (com 2 eliminadas e apelidos de bot longos), sem travessura |
| 2 | Pane: Sótão e Garagem destacados |
| 3 | Apagão: Porão destacado |
| 4 | Porta trancada: só o alarme; o mapa não muda |
| 5 | Três travessuras ao mesmo tempo (pior caso) |
| 6 | Começo da partida, 5 pessoas |
| 7 | Inglês, com Pane e nomes longos |

**Avisos da casa:** a mesa mostra **no máximo os 5 avisos mais novos**, e só os que cabem **inteiros**
no cartão. Um aviso que não cabe não aparece (nunca aparece cortado embaixo). O histórico completo
continua no estado; só a mesa limita o que mostra.

Implementação: `apps/web/src/ui/table/` (`TableAlarms`, `TableMap`, `TableRoster`) e
`NoticeFeed` (avisos que cabem inteiros); na galeria, `table-calm`, `table-pranks`, `table-game` e
`table-12`. A tela de partida da mesa substitui o mockup `03-Mesa-jogo`.

Mudanças de layout em relação à mesa anterior: os avisos passam para a coluna da esquerda; a lista de
pessoas vira uma linha por pessoa à direita (cabem 12); as travessuras ganham um espaço fixo acima do
mapa (com duas ou três, viram linhas mais baixas), para o mapa não pular de lugar. A tela da reunião
não muda.

## Fichas de pessoa e ícone do app (aprovado e implementado em 10/12/2026)

Fonte: `source/Fichas.html`. Imagens: `png/19-Fichas-1-formas.png` a `png/19-Fichas-4-icone-maskable.png`.

| Imagem | Conteúdo |
| --- | --- |
| 1 | As 12 fichas, hoje e proposta, em 60, 36, 32 e 24 px |
| 2 | Letras largas (M, W, Q, G, O, Ç) e simulação de daltonismo (protanopia, deuteranopia, tritanopia, sem cor) |
| 3 | Ficha de quem foi eliminado: hoje (cinza cheio, letra com 3,7:1) e proposta (vazada, letra com 6,6:1) |
| 4 | Ícone "maskable" do PWA nas máscaras dos celulares (círculo, squircle, quadrado arredondado, gota) |

Propostas: fichas 9 a 12 finais (pentágono e divisa com cantos arredondados, estrela mais gorda,
coração redondo, divisa com corte mais raso); cruz com braços mais grossos; letra em Nunito 800
centrada pelo meio visual de cada forma; cores iguais às de hoje. Ficha de eliminado vazada.
Ícone maskable a mais (o de hoje continua para iOS, favicon e telas que não recortam).
