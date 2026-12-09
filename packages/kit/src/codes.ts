// Código da sala: 6 caracteres do alfabeto sem ambíguos, sorteados sem viés a partir de bytes
// aleatórios (o servidor usa crypto.getRandomValues).
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@who-made-the-mess/protocol'

/**
 * Monta um código com bytes aleatórios (rejeição para não ter viés). Devolve `null` se os bytes
 * não bastarem; peça mais bytes nesse caso (32 bastam com folga).
 */
export function roomCodeFromBytes(bytes: Uint8Array): string | null {
  const n = ROOM_CODE_ALPHABET.length
  const limit = Math.floor(256 / n) * n
  let code = ''
  for (const b of bytes) {
    if (b >= limit) continue
    code += ROOM_CODE_ALPHABET[b % n]
    if (code.length === ROOM_CODE_LENGTH) return code
  }
  return null
}
