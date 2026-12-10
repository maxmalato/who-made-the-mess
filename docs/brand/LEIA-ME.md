# Marca de Quem Bagunçou?

Logo **aprovado pelo dono do projeto em 08/12/2026** (conceito A, "Casa torta"): uma casa levemente inclinada, com um ponto de interrogação no lugar da janela, e faíscas rosa e azul. **Nome e logo aprovados pelo dono do projeto em 10/12/2026** (Etapa 8). Os dois ainda precisam passar pela consulta ao INPI e pela revisão jurídica antes da publicação (Etapa 9).

## Arquivos

| Arquivo | Uso |
| --- | --- |
| `symbol.svg` | Símbolo com fundo (ícone de app, avatar) |
| `symbol-nobg.svg` | Símbolo sem fundo (para fundos escuros lisos; o "?" usa `#161A33`) |
| `lockup.svg` | Símbolo + nome, horizontal, com fundo `#161A33`. Texto convertido em curvas |
| `favicon.svg`, `favicon.ico` | Favicon **simplificado** (sem faíscas nem chaminé, traços mais grossos) |
| `png/symbol-512.png`, `png/icon-192.png`, `png/icon-180-apple-touch.png` | Ícones do PWA e do iOS |
| `symbol-maskable.svg`, `png/icon-maskable-512.png`, `png/icon-maskable-192.png` | Ícone **maskable** do PWA (Android): fundo até a borda e o símbolo em 74 %, dentro da zona segura de 80 % (Etapa 8) |
| `png/symbol-nobg-512.png` | Símbolo sem fundo (transparente) |
| `png/favicon-16.png`, `-32`, `-48`, `-256` | Favicons |
| `png/lockup-2000.png` | Logo horizontal (2000 × 600) |

## Cores e fonte

| Item | Valor |
| --- | --- |
| Fundo do ícone | `#232A52` |
| Fundo do logo horizontal | `#161A33` |
| Casa e "Bagunçou?" | `#FFC857` |
| "Quem" | `#FFF4DC` |
| Faíscas | `#F472B6` e `#5ED3F3` |
| Fonte do nome | Fredoka, peso 600 (licença OFL; já convertida em curvas no `lockup.svg`) |

## Regras de uso

- Em fundo claro, use `symbol-nobg.svg` sobre um bloco `#161A33` ou `symbol.svg`; não coloque o "?" amarelo em fundo claro.
- Respeite uma margem livre de pelo menos metade da largura do "?" ao redor.
- Abaixo de 48 px, use `favicon.svg` (a versão com faíscas perde legibilidade).
- Não gire, não estique e não troque as cores.
- Ícone "maskable" pronto (Etapa 8, mockup 19). Para refazer os PNGs, renderize `symbol-maskable.svg` em 512 e 192 px e copie para `apps/web/public/icons/`.

## Originalidade

Desenho próprio, sem relação com Among Us, Goose Goose Duck, Project Winter, First Class Trouble, Luigi's Mansion, Haunted Mansion ou Clue/Cluedo. Sem fantasma, astronauta ou feijão.
