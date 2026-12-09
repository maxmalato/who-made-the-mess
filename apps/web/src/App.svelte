<script lang="ts">
  import { pickLocale, t } from '@who-made-the-mess/content'
  import symbol from './lib/symbol.svg'

  // Tela provisória da Etapa 0. As telas do jogo começam no sandbox (Etapas 2 e 5).
  const locale = pickLocale(navigator.languages)
  document.documentElement.lang = locale
</script>

<main>
  <img class="symbol" src={symbol} alt="" width="160" height="160" />
  <h1>{t(locale, 'appName')}</h1>
  <p>{t(locale, 'tagline')}</p>
  <p class="status">{t(locale, 'comingSoon')}</p>
</main>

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
</style>
