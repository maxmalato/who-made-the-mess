// Tokens de assento e de mesa (spec, seção 8): 32 bytes aleatórios em base64url. O servidor
// guarda só o hash SHA-256 (hex). A criptografia é injetada (Web Crypto no Worker e no Node).

export interface DigestCrypto {
  digest(algorithm: 'SHA-256', data: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer>
}

export const TOKEN_BYTES = 32

export function tokenFromBytes(bytes: Uint8Array): string {
  if (bytes.length !== TOKEN_BYTES) throw new RangeError('O token precisa de 32 bytes.')
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const n = ((bytes[i] ?? 0) << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    const chars = Math.min(4, Math.ceil(((bytes.length - i) * 8) / 6))
    for (let k = 0; k < chars; k++) out += B64URL[(n >> (18 - 6 * k)) & 63]
  }
  return out
}

const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

export async function hashToken(token: string, crypto: DigestCrypto): Promise<string> {
  // O token é ASCII (base64url): cada caractere é um byte.
  const bytes = new Uint8Array(token.length)
  for (let i = 0; i < token.length; i++) bytes[i] = token.charCodeAt(i) & 0xff
  const digest = await crypto.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Comparação em tempo constante de dois hashes em hex do mesmo tamanho. */
export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
