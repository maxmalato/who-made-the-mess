// Configuração do ESLint (flat config) para todo o monorepo.
import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import prettier from 'eslint-config-prettier'
import svelte from 'eslint-plugin-svelte'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Pacotes puros: sem relógio real, sem aleatoriedade fora do PRNG com semente e sem I/O.
const PURE_PACKAGES = [
  'packages/engine/**/*.ts',
  'packages/puzzles/**/*.ts',
  'packages/bots/**/*.ts',
  'packages/content/**/*.ts',
  'packages/kit/**/*.ts',
  'packages/protocol/**/*.ts',
]

export default defineConfig(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.wrangler/**',
      '**/playwright-report/**',
      '**/test-results/**',
      '**/worker-configuration.d.ts',
      'docs/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...svelte.configs['flat/recommended'],
  {
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: ['.svelte'],
      },
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,svelte}'],
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
  {
    files: PURE_PACKAGES,
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'Use o relógio injetado (ctx.now).' },
        { object: 'Math', property: 'random', message: 'Use o PRNG com semente do estado.' },
        { object: 'performance', property: 'now', message: 'Use o relógio injetado (ctx.now).' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'Date', message: 'Use o relógio injetado (ctx.now).' },
        { name: 'setTimeout', message: 'Prazos vêm de nextDeadline/advance.' },
        { name: 'setInterval', message: 'Prazos vêm de nextDeadline/advance.' },
        { name: 'fetch', message: 'Pacotes puros não fazem I/O.' },
        { name: 'window', message: 'Pacotes puros não usam APIs de navegador.' },
        { name: 'document', message: 'Pacotes puros não usam APIs de navegador.' },
        { name: 'localStorage', message: 'Pacotes puros não usam APIs de navegador.' },
      ],
    },
  },
  prettier,
  ...svelte.configs['flat/prettier'],
)
