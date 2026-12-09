<script lang="ts">
  import { pickLocale, t } from '@who-made-the-mess/content'
  import symbol from './lib/symbol.svg'

  // Tela provisória. As telas do jogo começam no sandbox (Etapas 2 e 5).
  const locale = pickLocale(navigator.languages)
  document.documentElement.lang = locale

  // Sandbox do protótipo de sensação: só em desenvolvimento (`vite dev`). No build de produção,
  // `import.meta.env.DEV` é falso e o import dinâmico some junto com o código do sandbox.
  const SANDBOX_ROUTES = ['#/sandbox', '#/host', '#/play']
  let route = $state(location.hash)
  const sandbox = $derived(
    import.meta.env.DEV && (SANDBOX_ROUTES.includes(route) || route.startsWith('#/screens')),
  )
</script>

<svelte:window onhashchange={() => (route = location.hash)} />

{#if sandbox && import.meta.env.DEV}
  {#await import('./sandbox/Router.svelte') then { default: Router }}
    <Router {route} {locale} />
  {/await}
{:else}
  <main>
    <img class="symbol" src={symbol} alt="" width="160" height="160" />
    <h1>{t(locale, 'appName')}</h1>
    <p>{t(locale, 'tagline')}</p>
    <p class="status">{t(locale, 'comingSoon')}</p>
    {#if import.meta.env.DEV}
      <p class="dev">
        Desenvolvimento: <a href="#/sandbox">sandbox</a> · <a href="#/host">mesa (rede local)</a> ·
        <a href="#/play">celular (rede local)</a> ·
        <a href="#/screens">galeria de telas</a>
      </p>
    {/if}
  </main>
{/if}

<style>
  main {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 24px;
    text-align: center;
  }

  .symbol {
    margin-bottom: 16px;
  }

  h1 {
    margin: 0 0 8px;
    color: #ffc857;
    font-size: 2.5rem;
  }

  p {
    margin: 0 0 8px;
  }

  .status {
    color: #b9c0ee;
  }

  .dev a {
    color: #5ec8ff;
  }
</style>
