// Cofre (código): adivinhar o código de N dígitos (regras, 6.2). O SEGREDO NUNCA sai do
// servidor: cada tentativa é uma jogada conferida lá. A resposta diz, para cada posição, se o
// dígito está certo, se o certo é maior ou se é menor. (a testar)
import { Rand, intArray, isRecord, param, type PuzzleDef } from '../core.ts'

export type VaultMark = 'ok' | 'up' | 'down'
export interface VaultInst {
  code: number[]
}
export interface VaultView {
  digits: number
}
export interface VaultAttempt {
  guess: number[]
  marks: VaultMark[]
}
export interface VaultState {
  attempts: VaultAttempt[]
  /** Dígitos revelados por dica (null = não revelado). */
  revealed: (number | null)[]
}
export interface VaultMove {
  guess: number[]
}

/** Quantas tentativas o estado guarda (as mais antigas saem; o bom senso resolve bem antes). */
export const VAULT_ATTEMPT_LOG = 40

const MARKS: readonly VaultMark[] = ['ok', 'up', 'down']

export const markFor = (secret: number, guess: number): VaultMark =>
  guess === secret ? 'ok' : secret > guess ? 'up' : 'down'

/** Intervalo possível de cada posição a partir das respostas e das revelações. */
export function vaultBounds(view: VaultView, st: VaultState): [number, number][] {
  const bounds: [number, number][] = Array.from({ length: view.digits }, () => [0, 9])
  for (const { guess, marks } of st.attempts) {
    marks.forEach((mark, i) => {
      const b = bounds[i] as [number, number]
      const g = guess[i] as number
      if (mark === 'ok') b.splice(0, 2, g, g)
      else if (mark === 'up') b[0] = Math.max(b[0], g + 1)
      else b[1] = Math.min(b[1], g - 1)
    })
  }
  st.revealed.forEach((d, i) => {
    if (d !== null) bounds[i] = [d, d]
  })
  return bounds
}

export const vault: PuzzleDef<VaultInst, VaultView, VaultState, VaultMove> = {
  type: 'vault',
  kind: 'server-secret',
  generate(_level, seed, params) {
    const digits = param(params, 'digits')
    const rand = new Rand(seed)
    return { code: Array.from({ length: digits }, () => rand.int(10)) }
  },
  view: (inst) => ({ digits: inst.code.length }),
  initial: (inst) => ({ attempts: [], revealed: inst.code.map(() => null) }),
  parseState(inst, raw) {
    const n = inst.code.length
    if (!isRecord(raw) || !Array.isArray(raw.attempts) || !Array.isArray(raw.revealed)) return null
    if (raw.attempts.length > VAULT_ATTEMPT_LOG || raw.revealed.length !== n) return null
    const attempts: VaultAttempt[] = []
    for (const a of raw.attempts as unknown[]) {
      if (!isRecord(a)) return null
      const guess = intArray(a.guess, n, 0, 9)
      const marks = a.marks
      if (!guess || !Array.isArray(marks) || marks.length !== n) return null
      if (
        !marks.every(
          (m, i) => MARKS.includes(m) && m === markFor(inst.code[i] as number, guess[i] as number),
        )
      ) {
        return null
      }
      attempts.push({ guess, marks: marks as VaultMark[] })
    }
    const revealed = raw.revealed as unknown[]
    if (!revealed.every((d, i) => d === null || d === inst.code[i])) return null
    return { attempts, revealed: revealed as (number | null)[] }
  },
  parseMove(raw) {
    if (!isRecord(raw) || !Array.isArray(raw.guess) || raw.guess.length > 9) return null
    const guess = intArray(raw.guess, raw.guess.length, 0, 9)
    return guess ? { guess } : null
  },
  apply(inst, st, move) {
    if (move.guess.length !== inst.code.length) return null
    const marks = move.guess.map((g, i) => markFor(inst.code[i] as number, g))
    const attempts = [...st.attempts, { guess: move.guess.slice(), marks }].slice(
      -VAULT_ATTEMPT_LOG,
    )
    return { attempts, revealed: st.revealed.slice() }
  },
  isSolved: (_inst, st) => st.attempts.some((a) => a.marks.every((m) => m === 'ok')),
  progress(inst, st) {
    if (st.attempts.some((a) => a.marks.every((m) => m === 'ok'))) return 1
    const known = vaultBounds({ digits: inst.code.length }, st).filter(([lo, hi]) => lo === hi)
    return known.length / inst.code.length
  },
  // Regras, 6.4: no Cofre, "erro" é tentativa sem acerto total.
  isMistake: (inst, _st, move) => move.guess.some((g, i) => g !== inst.code[i]),
  // Próxima tentativa coerente: meio do intervalo de cada posição (busca binária).
  solve: (view, st) => [
    { guess: vaultBounds(view, st).map(([lo, hi]) => Math.floor((lo + hi) / 2)) },
  ],
  reveal(inst, st) {
    const bounds = vaultBounds({ digits: inst.code.length }, st)
    const position = bounds.findIndex(([lo, hi]) => lo !== hi)
    if (position < 0) return { data: null, state: st }
    const digit = inst.code[position] as number
    const revealed = st.revealed.slice()
    revealed[position] = digit
    return { data: { position, digit }, state: { attempts: st.attempts, revealed } }
  },
  region: (inst, st) =>
    vaultBounds({ digits: inst.code.length }, st).flatMap(([lo, hi], i) => (lo === hi ? [] : [i])),
  // Nada a limpar: as respostas anteriores continuam valendo.
  restart: (_inst, st) => st,
  local: null,
}
