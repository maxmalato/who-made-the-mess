/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { appName } from '@who-made-the-mess/content'
import { defineConfig, type Plugin, type ProxyOptions } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { sandboxLan } from './dev/sandbox-lan-plugin.ts'

// O nome público é provisório e vive só na constante appName (CLAUDE.md, Idioma).
const injectAppName: Plugin = {
  name: 'who-made-the-mess:app-name',
  transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', appName),
}

// Servidor local da Cloudflare (`pnpm --filter @who-made-the-mess/server dev`). Em `vite dev`,
// /api (HTTP e WebSocket) vai para ele. O Worker só aceita pedidos do próprio site, então o
// proxy reescreve o Origin para o do Worker.
const WORKER = process.env['WORKER_URL'] ?? 'http://localhost:8787'
const workerProxy: ProxyOptions = {
  target: WORKER,
  ws: true,
  changeOrigin: true,
  configure: (proxy) => {
    proxy.on('proxyReq', (req) => req.setHeader('origin', WORKER))
    proxy.on('proxyReqWs', (req) => req.setHeader('origin', WORKER))
  },
}

// O Svelte 5 escreve os seletores com escopo como `.a li:where(.svelte-x)`. Navegadores com
// Chromium anterior ao 88 (Smart TVs antigas) descartam a regra inteira. Aqui o `:where(...)`
// vira a classe pura (`.a li.svelte-x`), como no Svelte 4: o seletor fica um pouco mais
// específico e passa a valer em todos os navegadores.
const unwrapSvelteWhere = {
  postcssPlugin: 'who-made-the-mess:unwrap-svelte-where',
  Rule(rule: { selector: string }) {
    if (rule.selector.includes(':where(.svelte-'))
      rule.selector = rule.selector.replace(/:where\((\.svelte-[a-z0-9]+)\)/g, '$1')
  },
}

export default defineConfig({
  server: { proxy: { '/api': workerProxy } },
  css: { postcss: { plugins: [unwrapSvelteWhere] } },
  build: {
    // Alvo conservador por causa dos navegadores de Smart TV (spec, seção 2): Chromium 69 ou
    // mais novo, com os polyfills de src/lib/legacy.ts. Conferido depois do build por
    // scripts/check-legacy.mjs.
    target: 'es2017',
  },
  plugins: [
    injectAppName,
    svelte(),
    // Sandbox em rede local do protótipo de sensação: só em `vite dev` (apply: 'serve').
    sandboxLan(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'icons/icon-180-apple-touch.png'],
      // As fontes (woff2) também ficam guardadas no aparelho; o .woff antigo, não.
      // A API (/api) nunca passa pelo service worker.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        name: appName,
        short_name: appName,
        description: 'Jogo de dedução social em tempo real.',
        lang: 'pt-BR',
        id: '/',
        scope: '/',
        start_url: '/',
        display: 'standalone',
        categories: ['games'],
        background_color: '#161A33',
        theme_color: '#161A33',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/symbol-512.png', sizes: '512x512', type: 'image/png' },
          // Maskable (Etapa 8, mockup 19): fundo até a borda e o símbolo na zona segura, para o
          // Android recortar com a máscara do aparelho sem cortar o desenho.
          {
            src: 'icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
})
