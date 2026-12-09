# Protótipo de sensação (Etapa 2): como jogar e o que avaliar

O protótipo serve para **sentir o jogo antes de investir em puzzles e telas**. Ele é feio de propósito: sem arte final, com puzzle de mentira (uma barra que enche) e dica de mentira. As **regras são as reais**: é o mesmo motor que vai para o servidor.

O protótipo é uma ferramenta de desenvolvimento. Ele só existe com `vite dev` e não entra no build de produção.

## 1. Preparar (uma vez, no seu computador)

Requisitos: Node 24 (ou 22.12+) e pnpm 11.

```bash
git fetch origin
git checkout develop/feel-prototype
pnpm install
```

## 2. Testar sozinho (sandbox local)

```bash
pnpm --filter @who-made-the-mess/web dev
```

Abra `http://localhost:5173/#/sandbox`. A página mostra a mesa e **todos os celulares lado a lado**, ligados ao mesmo motor. Você controla o assento 1; os outros são bots (marque ou desmarque "bot joga este assento" em cada celular). Os controles permitem pausar, acelerar (até 8×), mudar a semente, o número de assentos, a duração da festa, o modo do chat e o tempo que os bots levam em cada puzzle.

Como você vê todos os celulares, a informação escondida não vale aqui. Serve para conferir fluxos e regras.

## 3. Jogar com pessoas (rede local)

Todos os aparelhos precisam estar **na mesma Wi-Fi** que o computador.

```bash
pnpm --filter @who-made-the-mess/web dev:lan
```

O Vite mostra um endereço "Network", por exemplo `http://192.168.0.10:5173/`.

1. **Mesa:** no computador, na TV ou num tablet, abra `http://<endereço>:5173/#/host`. É a tela pública: relógio, barra da casa, alarmes, quem está na partida, avisos e reunião. Ela nunca mostra posições.
2. **Celulares:** cada pessoa abre `http://<endereço>:5173/#/play` e toca no nome de um assento livre (Ana, Bruno, Carla...).
3. Na mesa, ajuste as opções e toque em **Começar partida**. Os assentos livres viram bots.
4. Cada celular recebe **só a própria visão** (papel, sala, tarefas, o que viu). Toque em "Ver meu papel" escondendo a tela.
5. Se um celular cair ou a tela apagar por mais de 20 s, um bot assume. Ao abrir a página de novo, a pessoa volta ao mesmo assento.
6. **Revanche:** "Recomeçar partida" na mesa (troque a semente para sortear papéis novos).

**Cuidados:**

- Use só em rede de confiança (a sua casa). O servidor de desenvolvimento expõe o código do projeto na rede e não tem senha: qualquer aparelho da rede pode escolher um assento.
- O Windows ou o macOS podem pedir permissão de firewall para o Node na primeira vez. Permita só para redes privadas.
- Mantenha os celulares com a tela acesa (o Wake Lock entra na Etapa 7).

## 4. O que avaliar

Jogue **pelo menos 3 partidas** com pessoas de verdade (3 a 5 pessoas, o resto bots) e anote as respostas. Perguntas do roadmap:

1. A sensação de **susto a sós** funciona? Dá medo de ficar sozinho numa sala?
2. **2 s de caminhada** entre salas é bom? Rápido ou lento demais?
3. **12 minutos** de festa é bom?
4. A **reunião** com 90 s de conversa e 30 s de votação é boa? Falta ou sobra tempo?

Itens marcados "a testar" nas regras (ponto em aberto 24):

5. **Quadro de presença** ao vivo por 5 s, com a pessoa parada: ajuda demais ou de menos?
6. **Travessuras:** uma de cada tipo por vez, descanso de cada Traquinas, Traquinas segurando válvulas para fingir que ajuda.
7. **Pane:** 45 s para duas pessoas segurarem as válvulas é justo?
8. **Votação:** voto definitivo, votação que acaba quando todos votam, voto em qualquer pessoa "na partida".
9. **Puzzles (Etapa 3):** os 8 tipos são reais. As tarefas parecem longas ou curtas para cada nível (metas de 20 / 40 / 60 s, regras, seção 6.1)? A dica ajuda? Itens a testar no ponto em aberto 25 das regras (Cofre, Palavras, Sequência, escolha da ajuda).

E a pergunta principal (regras, ponto em aberto 1): **o modelo em salas é divertido, ou parece morno?** Se parecer morno, o plano B (rodadas simultâneas) é discutido antes da Etapa 3.

Os bots são simples: andam, fazem tarefas, assustam quando estão a sós e votam quase sempre "Pular". Eles só completam a sala; o equilíbrio é medido na Etapa 4.

## 5. Modelo de registro (uma cópia por partida)

```text
Partida n.º:            Data:
Pessoas:     Bots:      Assentos:      Semente:      Duração da festa:
Quem venceu e por quê:
Duração real:           Reuniões:
1. Susto a sós:
2. Caminhada de 2 s:
3. 12 minutos:
4. Reunião (90 s + 30 s):
5 a 9. Itens a testar:
Divertido ou morno?
Mudanças de valor sugeridas (em dados):
```

Mande as anotações (ou só o veredito e os ajustes) para registrarmos nos pontos em aberto das regras. Ajuste de valor é mudança nos JSON de `packages/content`, nunca no código.
