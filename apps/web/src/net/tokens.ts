// Token do assento (ou da mesa) guardado neste aparelho, por sala, para voltar ao mesmo lugar
// depois de recarregar ou perder a conexão. É só uma credencial da sala: nenhum dado pessoal.
// Vence junto com a sala (12 h).
const PREFIX = 'who-made-the-mess:room:'
const TTL_MS = 12 * 60 * 60 * 1000

interface Stored {
  token: string
  savedAt: number
}

function storage(): Storage | null {
  try {
    return localStorage
  } catch {
    return null
  }
}

/** A mesa e o assento têm tokens separados (o mesmo aparelho pode abrir os dois). */
export type TokenRole = 'table' | 'seat'
const key = (code: string, role: TokenRole): string => `${PREFIX}${role}:${code}`

export function saveToken(code: string, role: TokenRole, token: string): void {
  storage()?.setItem(
    key(code, role),
    JSON.stringify({ token, savedAt: Date.now() } satisfies Stored),
  )
  cleanup()
}

export function loadToken(code: string, role: TokenRole): string | null {
  const raw = storage()?.getItem(key(code, role))
  if (!raw) return null
  try {
    const stored = JSON.parse(raw) as Stored
    if (Date.now() - stored.savedAt > TTL_MS) {
      forgetToken(code, role)
      return null
    }
    return stored.token
  } catch {
    forgetToken(code, role)
    return null
  }
}

export function forgetToken(code: string, role: TokenRole): void {
  storage()?.removeItem(key(code, role))
}

/** Apaga tokens de salas que já expiraram. */
function cleanup(): void {
  const s = storage()
  if (!s) return
  for (let i = s.length - 1; i >= 0; i--) {
    const name = s.key(i)
    const m = name ? /^(table|seat):(.+)$/.exec(name.slice(PREFIX.length)) : null
    if (name?.startsWith(PREFIX) && m) loadToken(m[2] as string, m[1] as TokenRole)
  }
}
