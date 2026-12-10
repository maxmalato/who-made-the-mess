<script lang="ts">
  // Modo em rede local: o CELULAR de uma pessoa. Escolhe um assento livre e recebe só a
  // própria visão (o servidor do sandbox filtra com viewFor e eventsFor).
  import type { Locale } from '@who-made-the-mess/content'
  import { LanConnection } from './connection.svelte.ts'
  import { makeText } from '../game/text.ts'
  import PhoneScreen from '../ui/phone/PhoneScreen.svelte'
  import './style.css'

  let { locale }: { locale: Locale } = $props()
  const tx = $derived(makeText(locale))
  const conn = new LanConnection(null)
  const you = $derived(conn.lobby?.you ?? null)
</script>

<main class="sandbox">
  {#if you && you !== 'table'}
    <h1 class="sr-only">{tx.t('appName')}</h1>
    <div class="full"><PhoneScreen {conn} {tx} haptics sound /></div>
  {:else if conn.lobby}
    <h1>Escolha o seu assento</h1>
    <div class="seats sb-ui">
      {#each conn.lobby.seats as s (s.seat)}
        <button class="primary" disabled={s.claimed} onclick={() => conn.claim(s.seat)}>
          {s.nickname}{s.claimed ? ' (ocupado)' : ''}
        </button>
      {/each}
    </div>
  {:else}
    <p>{tx.t('ui.waiting')}</p>
  {/if}
</main>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .sandbox {
    padding: 8px;
  }
  .full {
    height: 100vh;
    height: 100dvh;
    margin: -8px;
  }
  .seats {
    display: flex;
    flex-wrap: wrap;
  }
  .seats button {
    margin: 0 8px 8px 0;
    min-width: 120px;
  }
</style>
