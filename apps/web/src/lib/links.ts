// Endereço curto da sala: `site/CODIGO` (sem `#/join/`), mais fácil de ler na TV e de digitar,
// e com um QR menos denso. O app redireciona esse caminho para `#/join/CODIGO`.
import { isRoomCode, normalizeRoomCode } from '@who-made-the-mess/protocol'

/** Endereço curto para entrar na sala (o que vai no QR). */
export function joinLink(origin: string, code: string): string {
  return `${origin}/${code}`
}

/** O endereço como aparece na tela: sem `https://` e sem a barra final. */
export function displayLink(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

/** O código de um caminho curto (`/K7P4QX`, maiúsculas ou minúsculas), ou `null`. */
export function codeFromPath(pathname: string): string | null {
  const m = /^\/([A-Za-z0-9]{6})\/?$/.exec(pathname)
  if (!m) return null
  const code = normalizeRoomCode(m[1] as string)
  return isRoomCode(code) ? code : null
}
