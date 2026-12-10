// Polyfills mínimos para navegadores de Smart TV antigos (alvo: Chromium 69; spec, seção 2).
// O runtime do Svelte 5 e o Zod usam APIs mais novas que isso já ao carregar. Este módulo é o
// primeiro import de main.ts, para rodar antes de qualquer outro. Só define o que falta: nos
// navegadores atuais, não faz nada.

type Loose = Record<string, unknown>

function define(target: object, name: string, value: unknown): void {
  if (name in target) return
  Object.defineProperty(target, name, { configurable: true, writable: true, value })
}

// globalThis (Chromium 71).
if (typeof globalThis === 'undefined') {
  ;(window as unknown as Loose)['globalThis'] = window
}

// queueMicrotask (Chromium 71).
define(window, 'queueMicrotask', (callback: () => void): void => {
  Promise.resolve()
    .then(callback)
    .catch((error: unknown) =>
      setTimeout(() => {
        throw error
      }, 0),
    )
})

// Object.fromEntries (Chromium 73).
define(Object, 'fromEntries', (entries: Iterable<readonly [PropertyKey, unknown]>): Loose => {
  const out: Loose = {}
  for (const [key, value] of entries) out[key as string] = value
  return out
})

// String.prototype.replaceAll (Chromium 85): o Svelte usa ao montar cada template.
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
define(
  String.prototype,
  'replaceAll',
  function replaceAll(
    this: string,
    search: string | RegExp,
    replacement: string | ((substring: string, ...args: unknown[]) => string),
  ): string {
    if (search instanceof RegExp) {
      if (!search.global) throw new TypeError('replaceAll precisa de uma RegExp global')
      return this.replace(search, replacement as string)
    }
    return this.replace(new RegExp(escapeRegExp(String(search)), 'g'), replacement as string)
  },
)

// Array.prototype.at e String.prototype.at (Chromium 92).
function at(this: ArrayLike<unknown>, index: number): unknown {
  const n = Math.trunc(index) || 0
  const i = n < 0 ? this.length + n : n
  return i >= 0 && i < this.length ? this[i] : undefined
}
define(Array.prototype, 'at', at)
define(String.prototype, 'at', at)

export {}
