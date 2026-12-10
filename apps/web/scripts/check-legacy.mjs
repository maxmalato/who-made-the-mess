// Confere o build para navegadores de Smart TV antigos (alvo: Chromium 69; spec, seção 2).
// - JS: precisa ser sintaxe ES2017 (o Vite transpila; aqui se garante que nada escapou).
// - CSS: sem recursos que esses navegadores não entendem e que fariam a regra inteira sumir.
// Roda depois do `vite build` (script `build`). Sai com erro e lista o que achou.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'acorn'

// fileURLToPath (e não `.pathname`): funciona no Windows (C:\...) e em pastas com espaço no nome.
const dir = fileURLToPath(new URL('../dist/assets/', import.meta.url))
const files = readdirSync(dir)
const problems = []

for (const file of files.filter((f) => f.endsWith('.js'))) {
  const code = readFileSync(join(dir, file), 'utf8')
  try {
    parse(code, { ecmaVersion: 2017, sourceType: 'module' })
  } catch (e) {
    const at = code.slice(Math.max(0, e.pos - 60), e.pos + 40)
    problems.push(`${file}: sintaxe além de ES2017 (${e.message}) perto de: ${at}`)
  }
}

// Cada item: [padrão, por quê]. A versão é a primeira do Chromium que entende o recurso.
const CSS_FORBIDDEN = [
  [/:where\(/, ':where() (Chromium 88)'],
  [/:is\(/, ':is() (Chromium 88)'],
  [/:has\(/, ':has() (Chromium 105)'],
  [/(^|[;{])\s*(row-|column-)?gap\s*:/, 'gap (em flexbox, Chromium 84)'],
  [/(^|[;{])\s*inset\s*:/, 'inset (Chromium 87)'],
  [/aspect-ratio\s*:/, 'aspect-ratio (Chromium 88)'],
  [/clip-path\s*:/, 'clip-path para desenhar peças (use SVG)'],
  [/(^|[\s:(,])(min|max|clamp)\(/, 'min()/max()/clamp() (Chromium 79)'],
  [/@container/, '@container (Chromium 105)'],
  [/@layer/, '@layer (Chromium 99)'],
  [/color-mix\(/, 'color-mix() (Chromium 111)'],
  [
    /(^|[;{])\s*(translate|rotate|scale)\s*:/,
    'translate/rotate/scale como propriedade (Chromium 104)',
  ],
]

for (const file of files.filter((f) => f.endsWith('.css'))) {
  const css = readFileSync(join(dir, file), 'utf8')
  for (const [re, why] of CSS_FORBIDDEN) {
    const m = new RegExp(re.source, 'g').exec(css)
    if (m)
      problems.push(
        `${file}: ${why} perto de: ${css.slice(Math.max(0, m.index - 50), m.index + 50)}`,
      )
  }
  // :focus-visible só dentro de :not(), com a regra de :focus antes (o padrão de app.css).
  const bare = css.replace(/:not\(:focus-visible\)/g, '')
  if (bare.includes(':focus-visible'))
    problems.push(`${file}: :focus-visible sem fallback (Chromium 86)`)
  // dvh só com fallback em vh antes, na mesma regra (o minificador pode reordenar).
  for (const m of css.matchAll(/([a-z-]+):\s*100dvh/g)) {
    const before = css.slice(css.lastIndexOf('{', m.index) + 1, m.index)
    if (!new RegExp(`(^|[;{])\\s*${m[1]}:\\s*100vh`).test(before))
      problems.push(`${file}: ${m[1]}: 100dvh sem fallback em vh`)
  }
}

if (problems.length > 0) {
  console.error('Build incompatível com o alvo de Smart TV (Chromium 69):')
  for (const p of problems) console.error(`- ${p}`)
  process.exit(1)
}
console.log(`check-legacy: ${files.length} arquivos conferidos, nada incompatível.`)
