#!/usr/bin/env bash
# Confere as credenciais da Cloudflare antes de publicar (Etapa 9). Usado pelos fluxos
# "Publicar" e "Checar CPU na Cloudflare". Nunca imprime o token nem o Account ID: só se o
# token está ativo e o subdomínio workers.dev da conta (que já é público, faz parte do endereço).
# Os logs do GitHub Actions deste repositório são públicos.
set -euo pipefail

if [ -z "${CLOUDFLARE_API_TOKEN:-}" ] || [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  echo "::error::Faltam os segredos CLOUDFLARE_API_TOKEN e/ou CLOUDFLARE_ACCOUNT_ID no ambiente production do GitHub."
  exit 1
fi

api='https://api.cloudflare.com/client/v4'
auth="Authorization: Bearer ${CLOUDFLARE_API_TOKEN}"

# Token de usuário ou token de conta: cada um tem o próprio endereço de conferência.
status=$(curl -sS -H "$auth" "$api/user/tokens/verify" | jq -r '.result.status // empty' || true)
if [ "$status" != "active" ]; then
  status=$(curl -sS -H "$auth" "$api/accounts/${CLOUDFLARE_ACCOUNT_ID}/tokens/verify" |
    jq -r '.result.status // empty' || true)
fi
if [ "$status" != "active" ]; then
  echo "::error::O token da Cloudflare não está ativo ou não foi aceito (situação: ${status:-desconhecida})."
  exit 1
fi
echo "Token da Cloudflare: ativo."

# Lê o subdomínio workers.dev: confere o Account ID e a permissão Workers Scripts de uma vez.
sub=$(curl -sS -H "$auth" "$api/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/subdomain" |
  jq -r '.result.subdomain // empty' || true)
if [ -z "$sub" ]; then
  echo "::error::Não deu para ler o subdomínio workers.dev da conta. Confira o CLOUDFLARE_ACCOUNT_ID, a permissão Account · Workers Scripts e se a conta já escolheu um subdomínio workers.dev."
  exit 1
fi
echo "Subdomínio workers.dev da conta: ${sub}"
if [ -n "${EXPECTED_SUBDOMAIN:-}" ] && [ "$sub" != "$EXPECTED_SUBDOMAIN" ]; then
  echo "::error::O subdomínio da conta é ${sub}, mas o esperado é ${EXPECTED_SUBDOMAIN}."
  exit 1
fi
