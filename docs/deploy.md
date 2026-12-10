# Publicação na Cloudflare (Etapa 9)

A publicação é feita pelo GitHub Actions, **só à mão** e **só a partir da `main`**. As credenciais da Cloudflare ficam nos segredos de um ambiente do GitHub. Elas nunca ficam no repositório, nem no chat, nem em arquivo `.env`.

Dois fluxos (workflows):

| Fluxo | Arquivo | O que faz |
| --- | --- | --- |
| **Publicar** | `.github/workflows/deploy.yml` | Repete lint, tipos, testes e build, e roda `wrangler deploy`. |
| **Checar CPU na Cloudflare** | `.github/workflows/cpu-check.yml` | Joga uma partida de 12 assentos (3 celulares e 9 bots) no endereço publicado, com o `wrangler tail` ligado, e mostra a CPU de cada tipo de invocação (só números). |

Os dois usam o `wrangler` do próprio projeto (versão travada no `pnpm-lock.yaml`), sem ação de terceiros a mais. O wrangler lê as credenciais das variáveis `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`, os nomes indicados na documentação da Cloudflare.

## 1. Token da Cloudflare (menor privilégio)

No painel da Cloudflare: **My Profile → API Tokens → Create Token → Create Custom Token**.

- **Permissões** (só estas):
  - Account · **Workers Scripts** · Edit: publicar o Worker, os Durable Objects, os arquivos estáticos e o limite de tentativas.
  - Account · **Workers Tail** · Read: usado só pela checagem de CPU.
  - Account · **Account Settings** · Read.
  - User · **User Details** · Read.
  - User · **Memberships** · Read.
- **Account Resources:** só a sua conta (Include → a conta do jogo).
- **Validade (TTL):** se quiser, uma data de fim. Depois, crie um token novo e troque o segredo.

Se a publicação falhar por falta de permissão (erro de autenticação no passo "Publicar na Cloudflare"), use o modelo **Edit Cloudflare Workers**, também limitado à sua conta. Ele dá mais permissões que o necessário (KV, R2 e rotas de domínio), por isso fica como segunda opção.

O token aparece **uma vez só**. Copie direto para o GitHub (passo 2) e não guarde em outro lugar.

O **Account ID** fica no painel: **Workers & Pages → Overview**, na coluna da direita.

Na primeira vez, o painel pede para escolher o **subdomínio `workers.dev`** da conta (Workers & Pages). O endereço `workers.dev` é sempre `nome-do-worker.subdominio-da-conta.workers.dev`. O Worker se chama `quembaguncou` (`apps/server/wrangler.jsonc`) e o subdomínio da conta é `codemalato`, então o jogo fica em **https://quembaguncou.codemalato.workers.dev**.

## 2. Segredos no GitHub (ambiente `production`)

No repositório: **Settings → Environments → New environment** → nome `production`.

1. **Deployment branches and tags:** escolha **Selected branches and tags** e adicione `main`. Assim, só a `main` recebe os segredos.
2. **Required reviewers** (opcional): marque você mesmo, para aprovar cada publicação antes de ela rodar.
3. Em **Environment secrets → Add environment secret**, crie os dois:

| Nome | Valor |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | o token do passo 1 |
| `CLOUDFLARE_ACCOUNT_ID` | o Account ID |

Os dois são **segredos**, não variáveis: a documentação da Cloudflare manda guardar os dois como segredo. O GitHub esconde o valor nos logs.

## 3. Publicar

**Actions → Publicar → Run workflow**, com a branch `main`. O primeiro passo confere as credenciais na própria Cloudflare: se o token está ativo e qual é o subdomínio `workers.dev` da conta (precisa ser `codemalato`). Ele nunca mostra os valores. O último passo confere se o endereço publicado responde.

## 4. Checar a CPU

**Actions → Checar CPU na Cloudflare → Run workflow**, com a branch `main`, o endereço publicado e o tempo máximo (padrão: 15 min). O resumo do job mostra uma tabela por tipo de invocação: quantas, CPU mediana, p99 e máxima, quantas passaram de 10 ms e quantas estouraram a CPU (erro 1102). O job falha se alguma estourar.

A tabela tem uma linha para cada tipo de invocação: abrir conexão, mensagem do WebSocket, alarme e `fetch`. Os 10 ms do plano gratuito valem com certeza para o Worker. A documentação não diz se valem também para o Durable Object, que tem 30 s por mensagem e por alarme. Se o objeto passar de 10 ms sem estourar, registre o resultado. Se estourar, reduza `puzzleParams` do nível difícil, mudando os dados e não o código (spec, seção 9).

Depois, confira no painel: **Workers & Pages → quembaguncou → Metrics** (erros e CPU) e **Durable Objects → Metrics** (duração em GB-s, requisições e linhas escritas da partida). Compare com a estimativa da spec, seção 9.

## 5. Itens que pedem HTTPS (roteiro de aparelhos)

Com o endereço publicado, faça os itens **(HTTPS)** de `docs/device-test.md`: tela acesa com Wake Lock e instalação do PWA no celular e na TV.

## Segurança

- O fluxo de publicação só lê o código (`contents: read`), só roda na `main` e só recebe os segredos nos passos que conferem e publicam.
- **Os logs do GitHub Actions deste repositório são públicos.** Os fluxos nunca imprimem o token, o Account ID nem e-mail (por isso não usam `wrangler whoami`). O GitHub também esconde o valor dos segredos se eles aparecerem.
- O `wrangler tail` da checagem de CPU fica só na máquina do job. O resumo mostra só números: nenhum endereço, código de sala, log ou erro.
- Para revogar o acesso: apague o token no painel da Cloudflare (**API Tokens → Roll** ou **Delete**) e o segredo no GitHub.
