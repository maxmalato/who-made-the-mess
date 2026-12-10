<script lang="ts">
  // Início: criar a mesa (só em tela física grande: TV, tablet ou computador), criar a sala
  // neste aparelho ou entrar com um código. Celular não vê a opção da mesa.
  import type { Text } from '../game/text.ts'
  import { canShowTable, currentDevice } from '../lib/table.ts'
  import { createRoom } from '../net/net-connection.svelte.ts'
  import symbol from '../lib/symbol-nobg.svg'
  import HelpButton from '../ui/help/HelpButton.svelte'
  import ServerFull from '../ui/lobby/ServerFull.svelte'

  let { tx }: { tx: Text } = $props()
  const tableOk = canShowTable(currentDevice())
  let busy = $state(false)
  let failed = $state<'server' | 'other' | null>(null)

  async function create(mode: 'table' | 'phones'): Promise<void> {
    busy = true
    failed = null
    const r = await createRoom(mode, tx.locale)
    busy = false
    if (r.ok) location.hash = mode === 'table' ? `#/table/${r.code}` : `#/join/${r.code}`
    else failed = r.error === 'server-full' ? 'server' : 'other'
  }
</script>

{#if failed === 'server'}
  <div class="page"><ServerFull {tx} reason="server" /></div>
{:else}
  <main class="home">
    <div class="top"><HelpButton {tx} /></div>
    <img src={symbol} alt="" width="120" height="120" />
    <h1>{tx.t('appName')}</h1>
    <p class="tag">{tx.t('tagline')}</p>
    <div class="actions">
      {#if tableOk}
        <button class="btn btn-primary btn-block" disabled={busy} onclick={() => create('table')}>
          {tx.t('home.createTable')}
        </button>
        <p class="hint">{tx.t('home.createTableHint')}</p>
      {/if}
      <button
        class="btn btn-block"
        class:btn-primary={!tableOk}
        disabled={busy}
        onclick={() => create('phones')}
      >
        {tx.t('home.createPhone')}
      </button>
      <p class="hint">{tx.t('home.createPhoneHint')}</p>
      <a class="btn btn-block" href="#/join">{tx.t('home.join')}</a>
    </div>
    <p class="status" aria-live="polite">
      {#if busy}{tx.t('home.creating')}{:else if failed}{tx.t('room.errorText')}{/if}
    </p>
  </main>
{/if}

<style>
  .page {
    display: flex;
    min-height: 100vh;
    min-height: 100dvh;
  }
  .top {
    display: flex;
    justify-content: flex-end;
    width: 100%;
  }
  .home {
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: 480px;
    min-height: 100vh;
    min-height: 100dvh;
    margin: 0 auto;
    padding: 16px 20px 32px;
    text-align: center;
  }
  h1 {
    margin: 12px 0 4px;
    color: var(--yellow);
    font-size: 2.4rem;
  }
  .tag {
    margin: 0 0 24px;
    color: var(--text-2);
  }
  .actions {
    width: 100%;
  }
  .actions .btn {
    margin-top: 12px;
    text-decoration: none;
  }
  .hint {
    margin: 6px 0 0;
    color: var(--text-3);
    font-size: 0.9rem;
  }
  .status {
    min-height: 1.5em;
    margin: 16px 0 0;
    color: var(--accent-2);
  }
</style>
