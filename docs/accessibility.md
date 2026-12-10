# Revisão de acessibilidade (Etapa 8)

Revisão feita em 10/12/2026, na branch `develop/polish`. Ela segue a seção "Qualidade e acessibilidade" do `CLAUDE.md`, a spec (seção 11) e as regras (seção sobre acessibilidade).

Automático quer dizer que o item roda no `pnpm test` ou no `pnpm e2e`. Manual quer dizer que foi conferido uma vez, à mão.

## O que foi conferido

| Item | Como | Resultado |
| --- | --- | --- |
| axe-core em todas as telas (celular e tablet, PT-BR e EN) | Automático (`e2e/dev/screens.spec.ts`) | Nenhuma violação grave (serious ou critical). |
| axe-core nas telas online (lobby, partida, mesa) | Automático (`e2e/online`) | Nenhuma violação grave. |
| Alvos de toque do celular com pelo menos 44 × 44 px | Automático (novo teste em `e2e/dev/screens.spec.ts`) | Um ponto corrigido: o campo do chat da reunião tinha 26 px de altura (o rótulo em volta tinha 56 px). Agora o campo tem 44 px. |
| Texto da mesa com pelo menos 18 px no palco de 1280 × 720 (legível a 3 m) | Automático | Nenhum texto menor. |
| Contraste das fichas: letra com pelo menos 4,5:1; ficha de eliminado com letra de pelo menos 4,5:1 e contorno de pelo menos 3:1 | Automático (`test/badges.test.ts`) | Todas as 12 fichas passam. |
| Nada depende só de cor | Manual | Pessoa: forma + cor + letra (12 formas e 12 cores diferentes). Eliminado: ficha vazada com borda tracejada e texto. Alarme: texto + contagem + cor. Nível da sala: texto ("Médio · 2 pontos"). |
| Som nunca é o único aviso | Manual | Os três sons (travessura, reunião, fim) tocam junto de um alarme ou de uma tela que já aparece sem som. O som pode ser desligado no lobby e na aba Casa. |
| Vibração sempre com alerta visual | Automático (`test/sound.test.ts`) | Vibra só na travessura e na reunião, junto do alerta na tela, e só onde o navegador permite. |
| Avisos e alarmes lidos por leitor de tela | Manual | Alarmes, avisos da casa, toasts e chat da reunião usam `aria-live`. |
| Foco visível | Manual (`app.css`) | Contorno de foco em todos os controles. Na Smart TV antiga, sem `:focus-visible`, o contorno aparece com `:focus` (navegação pelo controle remoto). |
| Movimento reduzido | Manual (`app.css`) | Com `prefers-reduced-motion: reduce`, animações e transições ficam quase instantâneas. Nenhuma informação depende de animação. |
| Idioma da página | Manual (`App.svelte`) | `lang` acompanha o idioma escolhido (pt-BR ou en). |
| Botão de som acessível | Manual | `role="switch"` com `aria-checked` e rótulo fixo "Som". |
| Leitura fácil (8 anos) no "Como jogar" | Automático (`test/how-to-play.test.ts`) | No máximo 22 palavras por frase, nos dois idiomas. A única frase longa ("quando os Traquinas ganham", 28 palavras) virou lista. |

## Ponto decidido

- **Vibração ao levar um susto (ponto em aberto 27, decidido em 10/12/2026).** Antes, o celular de quem levou o susto vibrava. Em uma mesa com todo mundo junto, quem está ao lado podia sentir ou ouvir a vibração e saber da eliminação antes de alguém achar a sombra. Agora o celular vibra só na travessura e na reunião, que são públicas (`buzzes` em `apps/web/src/lib/sound.ts`, com teste).

## Fica para o teste em aparelho real (Etapa 9)

- Leitor de tela de verdade (TalkBack no Android e VoiceOver no iPhone) em uma partida inteira.
- Zoom do navegador em 200% no celular.
