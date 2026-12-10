# Teste em aparelhos reais (Etapa 7)

Roteiro para o dono do projeto testar o jogo em aparelhos de verdade antes de fechar a Etapa 7. A automação (Playwright) cobre o navegador atual e simula uma TV antiga apagando APIs, mas não substitui uma TV, um iPhone e um Android reais.

**Pronto quando (roadmap):** uma partida completa com uma TV (ou notebook em HDMI) e 4 ou mais celulares, e outra só com celulares, em aparelhos reais, sem erro visual relevante.

## 1. Preparar o servidor

### A. Rede local (sem conta, sem publicar)

Todos os aparelhos na **mesma Wi-Fi** que o computador.

```bash
pnpm install
pnpm --filter @who-made-the-mess/web build
pnpm --filter @who-made-the-mess/server dev:lan
```

1. Descubra o IP do computador na rede (por exemplo, `192.168.0.10`; no macOS, Ajustes → Wi-Fi → Detalhes; no Windows, `ipconfig`).
2. Na TV (ou notebook), abra `http://192.168.0.10:8787` e escolha **Criar sala nesta tela (TV, tablet ou computador)**.
3. Nos celulares, leia o QR da TV ou digite o endereço curto que aparece nela (`192.168.0.10:8787/CODIGO`).

Limites deste modo (o endereço é `http`, sem HTTPS): o celular **não** pede a tela acesa (Wake Lock; aparece a dica no lobby), o app **não** se instala como PWA e não funciona sem rede. O resto do jogo é igual.

### B. Com HTTPS (Wake Lock e instalação do PWA)

Precisa de um endereço com HTTPS, ou seja, publicar numa conta de teste da Cloudflare (`wrangler deploy`). Isso depende da decisão do dono do projeto (a publicação está adiada) e é o mesmo passo do teste de CPU (spec, seção 9). Sem isso, os itens marcados com **(HTTPS)** abaixo ficam para a Etapa 9.

## 2. O que conferir

Anote o modelo e o ano de cada aparelho e, se der, a versão do navegador. Na TV, o alvo mínimo é um navegador com Chromium 69 (TVs de cerca de 2020, como Samsung Tizen 5.5 e LG webOS 5). TVs mais antigas podem não abrir o jogo.

### Smart TV (mesa)

- [ ] A página inicial abre e mostra **Criar sala nesta tela (TV, tablet ou computador)**.
- [ ] Dá para escolher o botão com o **controle remoto** e o foco aparece (contorno azul-claro em volta do botão).
- [ ] No lobby, de **3 m**: o nome do jogo, o endereço curto, o código de 6 caracteres e a lista de quem entrou são legíveis.
- [ ] O **QR** é lido pela câmera de um celular a 2 ou 3 m.
- [ ] Nenhuma parte da tela fica cortada nas bordas (algumas TVs cortam as bordas: "overscan").
- [ ] Durante a partida: relógio, barra "Casa arrumada", alarmes (Apagão, Pane) e avisos legíveis de 3 m. A mesa **nunca** mostra onde cada pessoa está.
- [ ] Mapa da casa na mesa: salas, níveis, portas e passagens secretas legíveis de 3 m; na Pane (Sótão e Garagem) e no Apagão (Porão), a sala do conserto aparece em destaque. Os avisos da casa nunca aparecem cortados embaixo.
- [ ] Reunião, votação, resultado e fim aparecem e são legíveis.
- [ ] Depois de 10 a 15 minutos sem tocar no controle, a TV **não** apaga nem escurece. Se apagar: anote o modelo; a dica do lobby manda desligar a proteção de tela.
- [ ] Desligue a Wi-Fi da TV por uns segundos: os celulares avisam "A mesa saiu do ar. A partida continua nos celulares." e a partida continua; ao voltar, a mesa retoma sozinha.

### Notebook por HDMI (mesa)

- [ ] Mesmo roteiro da TV, com o navegador em tela cheia (F11).
- [ ] A imagem preenche a TV sem distorcer (o palco escala, com faixas nas bordas se a proporção for diferente de 16:9).

### Tablet

- [ ] Como mesa (deitado): aparece **Criar sala nesta tela (TV, tablet ou computador)**; lobby e partida legíveis.
- [ ] Como jogador: entra pelo QR e joga normalmente.

### iPhone (Safari) e Android (Chrome)

- [ ] Entra pelo QR e pelo endereço curto digitado.
- [ ] "Segure para ver seu papel" funciona com o dedo.
- [ ] Os botões são fáceis de tocar; nada fica escondido atrás da barra do navegador ou do "notch".
- [ ] Puzzles: dá para jogar os 8 tipos com o dedo.
- [ ] **Teclado do chat aberto:** o campo de texto e o botão de enviar continuam visíveis.
- [ ] Vibração (Android) junto do alerta visual, só na travessura e na reunião (nunca no susto).
- [ ] Bloqueie a tela por 30 s e volte: o jogo reconecta sozinho, no mesmo assento (se passou de 20 s, um bot jogou nesse tempo e o aviso aparece).
- [ ] Troque de app e volte; troque de Wi-Fi para 4G no meio da partida: reconecta.
- [ ] **(HTTPS)** Durante a partida, a tela **não** apaga sozinha (Wake Lock). No iPhone, isso exige iOS 16.4 ou mais novo.
- [ ] **(HTTPS)** "Adicionar à tela de início" (iPhone) / "Instalar app" (Android): o ícone aparece e o jogo abre em tela cheia.

### Partidas completas

- [ ] Uma partida com TV (ou notebook em HDMI) e 4 ou mais celulares, até o fim.
- [ ] Uma partida só com celulares, até o fim.
- [ ] Se possível, uma sala cheia (12 pessoas e bots) para ver o desempenho nos celulares mais simples.

## 3. Registro

| Aparelho (modelo e ano) | Navegador e versão | Papel (mesa/jogador) | Resultado | Problemas |
| --- | --- | --- | --- | --- |
| | | | | |

Problemas encontrados viram correções na Etapa 7 (ou pontos para a Etapa 8, se forem de acabamento).
