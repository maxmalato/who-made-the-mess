<script lang="ts">
  // Entrar numa sala pelo código (quando não veio pelo QR). Só letras e números, 6 caracteres.
  import type { Text } from '../../game/text.ts'
  import symbol from '../../lib/symbol-nobg.svg'
  import HelpButton from '../help/HelpButton.svelte'

  let {
    tx,
    onjoin,
    error = null,
  }: { tx: Text; onjoin?: (code: string) => void; error?: string | null } = $props()
  let code = $state('')
  const clean = $derived(
    code
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6),
  )
</script>

<form
  class="join"
  onsubmit={(e) => {
    e.preventDefault()
    if (clean.length === 6) onjoin?.(clean)
  }}
>
  <div class="top"><HelpButton {tx} /></div>
  <img src={symbol} alt="" width="110" height="110" />
  <h1>{tx.t('appName')}</h1>
  <label for="room-code" class="lbl">{tx.t('lobby.enterCode')}</label>
  <input
    id="room-code"
    class="code"
    bind:value={code}
    maxlength="6"
    autocomplete="off"
    autocapitalize="characters"
    spellcheck="false"
    aria-describedby={error ? 'join-error' : undefined}
  />
  {#if error}<p id="join-error" class="err" role="alert">{error}</p>{/if}
  <button class="btn btn-primary btn-block" type="submit" disabled={clean.length !== 6}>
    {tx.t('lobby.join')}
  </button>
</form>

<style>
  .join {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    padding: 16px 20px 32px;
  }
  .top {
    display: flex;
    justify-content: flex-end;
    width: 100%;
    max-width: 480px;
  }
  h1 {
    margin: 8px 0 24px;
    color: var(--yellow);
  }
  .lbl {
    margin-bottom: 8px;
    font-size: 1.2rem;
  }
  .code {
    width: 100%;
    max-width: 320px;
    min-height: 72px;
    margin-bottom: 16px;
    border: 3px solid var(--door);
    border-radius: 20px;
    background: var(--panel);
    font-family: var(--font-title);
    font-size: 2.4rem;
    letter-spacing: 0.25em;
    text-align: center;
    text-transform: uppercase;
  }
  .err {
    margin: 0 0 12px;
    color: var(--alarm);
  }
</style>
