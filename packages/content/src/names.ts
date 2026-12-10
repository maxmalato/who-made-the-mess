// Nome que a pessoa digita no lobby (decisão de 10/12/2026): de 3 a 10 caracteres (inicial), só
// letras do alfabeto latino (com acento), números e espaços, sem repetir na sala e sem palavrão
// nem palavra nojenta. O filtro é de melhor esforço: lista em dados, conferida depois de tirar
// acentos, trocar números parecidos com letras (4 → a, 3 → e) e juntar letras repetidas.
// O servidor confere sempre; o celular usa a mesma função só para avisar antes de enviar.
import type { BlockedWords, NameLength } from './schema.ts'

export type NameError = 'name-short' | 'name-long' | 'name-chars' | 'name-blocked' | 'name-taken'

export type NameCheck = { ok: true; name: string } | { ok: false; reason: NameError }

/** Letras latinas (com acento), números e espaço. Nada de emoji, símbolo ou outro alfabeto. */
const ALLOWED = /^[A-Za-z0-9 À-ÖØ-öø-ÿ]+$/
const LETTER = /[A-Za-zÀ-ÖØ-öø-ÿ]/
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' }

/** Arruma o que foi digitado: forma única dos acentos, sem espaço nas pontas nem repetido. */
export function cleanName(raw: string): string {
  return raw.normalize('NFC').replace(/\s+/g, ' ').trim()
}

/** Sem acento e em minúsculas: "Aná" e "ANA" são o mesmo nome na sala. */
export function sameNameKey(name: string): string {
  return stripAccents(cleanName(name)).toLowerCase()
}

/** Forma usada no filtro: sem acento, números trocados por letras, só letras, sem repetição. */
export function filterKey(text: string): string {
  const plain = stripAccents(text.toLowerCase())
  let out = ''
  for (const ch of plain) {
    const c = LEET[ch] ?? ch
    if (c < 'a' || c > 'z') continue
    if (out[out.length - 1] !== c) out += c
  }
  return out
}

/** O texto tem palavra bloqueada? Confere o texto todo e cada palavra separada. */
export function hasBlockedWord(text: string, list: BlockedWords): boolean {
  const whole = filterKey(text)
  if (list.contains.some((w) => whole.includes(filterKey(w)))) return true
  const parts = text.split(/\s+/).map(filterKey)
  const words = new Set(list.words.map(filterKey))
  return words.has(whole) || parts.some((p) => words.has(p))
}

/** Confere um nome. `taken`: nomes que já estão na sala (os outros assentos). */
export function checkName(
  raw: string,
  taken: readonly string[],
  length: NameLength,
  blocked: BlockedWords,
): NameCheck {
  const name = cleanName(raw)
  const size = Array.from(name).length
  if (size < length.min) return { ok: false, reason: 'name-short' }
  if (size > length.max) return { ok: false, reason: 'name-long' }
  if (!ALLOWED.test(name) || !LETTER.test(name)) return { ok: false, reason: 'name-chars' }
  if (hasBlockedWord(name, blocked)) return { ok: false, reason: 'name-blocked' }
  const key = sameNameKey(name)
  if (taken.some((t) => sameNameKey(t) === key)) return { ok: false, reason: 'name-taken' }
  return { ok: true, name }
}

function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '')
}
