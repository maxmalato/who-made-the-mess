// Palavras (anagrama): formar a palavra com as letras embaralhadas (regras, 6.2). O SEGREDO
// NUNCA sai do servidor. Cada tentativa (uma ordem das mesmas letras) recebe, por posição,
// "certa" ou "não". A lista curada vem do `content` e não tem duas palavras anagramas.
import { Rand, isRecord, param, type PuzzleDef } from '../core.ts'

export type WordsMark = 'ok' | 'no'
export interface WordsInst {
  word: string
  letters: string
}
export interface WordsView {
  letters: string
}
export interface WordsAttempt {
  guess: string
  marks: WordsMark[]
}
export interface WordsState {
  attempts: WordsAttempt[]
  revealed: (string | null)[]
}
export interface WordsMove {
  guess: string
}

export const WORDS_ATTEMPT_LOG = 40
const LETTERS = /^[A-Z]+$/

const sorted = (s: string): string => [...s].sort().join('')

const marksFor = (word: string, guess: string): WordsMark[] =>
  [...guess].map((ch, i) => (ch === word[i] ? 'ok' : 'no'))

/**
 * Próxima tentativa coerente com tudo o que se sabe (só a parte pública): letras certas no
 * lugar, e nenhuma letra numa posição onde ela já levou "não".
 */
export function nextWordsGuess(view: WordsView, st: WordsState): string | null {
  const n = view.letters.length
  const fixed: (string | null)[] = st.revealed.slice()
  const banned: Set<string>[] = Array.from({ length: n }, () => new Set())
  for (const { guess, marks } of st.attempts) {
    marks.forEach((m, i) => {
      if (m === 'ok') fixed[i] = guess[i] as string
      else banned[i]?.add(guess[i] as string)
    })
  }
  const pool = [...view.letters]
  for (const ch of fixed) {
    if (ch === null) continue
    const k = pool.indexOf(ch)
    if (k >= 0) pool.splice(k, 1)
  }
  const out = fixed.slice()
  const place = (i: number): boolean => {
    if (i === n) return true
    if (out[i] !== null) return place(i + 1)
    const tried = new Set<string>()
    for (let k = 0; k < pool.length; k++) {
      const ch = pool[k] as string
      if (tried.has(ch) || banned[i]?.has(ch)) continue
      tried.add(ch)
      pool.splice(k, 1)
      out[i] = ch
      if (place(i + 1)) return true
      out[i] = null
      pool.splice(k, 0, ch)
    }
    return false
  }
  return place(0) ? out.join('') : null
}

export const words: PuzzleDef<WordsInst, WordsView, WordsState, WordsMove> = {
  type: 'words',
  kind: 'server-secret',
  generate(_level, seed, params, deps) {
    const length = param(params, 'letters')
    const list = deps.words[String(length)] ?? []
    if (list.length === 0) throw new Error(`Lista de palavras vazia: ${length} letras`)
    const rand = new Rand(seed)
    const word = rand.pick(list)
    let letters = rand.shuffle([...word]).join('')
    // Nunca começa já resolvido (a lista não tem palavra de uma letra só repetida).
    for (let i = 0; letters === word && i < word.length; i++) {
      letters = letters.slice(1) + letters[0]
    }
    return { word, letters }
  },
  view: (inst) => ({ letters: inst.letters }),
  initial: (inst) => ({ attempts: [], revealed: [...inst.word].map(() => null) }),
  parseState(inst, raw) {
    const n = inst.word.length
    if (!isRecord(raw) || !Array.isArray(raw.attempts) || !Array.isArray(raw.revealed)) return null
    if (raw.attempts.length > WORDS_ATTEMPT_LOG || raw.revealed.length !== n) return null
    const attempts: WordsAttempt[] = []
    for (const a of raw.attempts as unknown[]) {
      if (!isRecord(a) || typeof a.guess !== 'string' || sorted(a.guess) !== sorted(inst.word)) {
        return null
      }
      const marks = marksFor(inst.word, a.guess)
      if (
        !Array.isArray(a.marks) ||
        a.marks.length !== n ||
        a.marks.some((m, i) => m !== marks[i])
      ) {
        return null
      }
      attempts.push({ guess: a.guess, marks })
    }
    const revealed = raw.revealed as unknown[]
    if (!revealed.every((ch, i) => ch === null || ch === inst.word[i])) return null
    return { attempts, revealed: revealed as (string | null)[] }
  },
  parseMove(raw) {
    if (!isRecord(raw) || typeof raw.guess !== 'string' || raw.guess.length > 12) return null
    const guess = raw.guess.toUpperCase()
    return LETTERS.test(guess) ? { guess } : null
  },
  apply(inst, st, move) {
    // Só valem as mesmas letras, em outra ordem.
    if (sorted(move.guess) !== sorted(inst.letters)) return null
    const attempt = { guess: move.guess, marks: marksFor(inst.word, move.guess) }
    return {
      attempts: [...st.attempts, attempt].slice(-WORDS_ATTEMPT_LOG),
      revealed: st.revealed.slice(),
    }
  },
  isSolved: (inst, st) => st.attempts.some((a) => a.guess === inst.word),
  progress(inst, st) {
    if (st.attempts.some((a) => a.guess === inst.word)) return 1
    const known = [...inst.word].filter(
      (_, i) => st.revealed[i] !== null || st.attempts.some((a) => a.marks[i] === 'ok'),
    )
    return known.length / inst.word.length
  },
  isMistake: (inst, _st, move) => move.guess !== inst.word,
  solve(view, st) {
    const guess = nextWordsGuess(view, st)
    return guess === null ? null : [{ guess }]
  },
  reveal(inst, st) {
    const position = [...inst.word].findIndex(
      (_, i) => st.revealed[i] === null && !st.attempts.some((a) => a.marks[i] === 'ok'),
    )
    if (position < 0) return { data: null, state: st }
    const letter = inst.word[position] as string
    const revealed = st.revealed.slice()
    revealed[position] = letter
    return { data: { position, letter }, state: { attempts: st.attempts, revealed } }
  },
  region: (inst, st) =>
    [...inst.word].flatMap((_, i) =>
      st.revealed[i] === null && !st.attempts.some((a) => a.marks[i] === 'ok') ? [i] : [],
    ),
  restart: (_inst, st) => st,
  local: null,
}
