<script lang="ts">
  // Modo em rede local: a MESA (tela grande) e os controles da partida.
  // Mostra só a TableView pública; as posições nunca aparecem aqui.
  import { gameData, type Locale } from '@who-made-the-mess/content'
  import { LanConnection } from './connection.svelte.ts'
  import { defaultOptions } from './host.ts'
  import { makeText } from '../game/text.ts'
  import Controls from './ui/Controls.svelte'
  import TableScreen from '../ui/table/TableScreen.svelte'
  import './style.css'

  let { locale }: { locale: Locale } = $props()
  const tx = $derived(makeText(locale))
  const conn = new LanConnection('table')
  let options = $state(defaultOptions(gameData))
  const joinUrl = `${location.origin}${location.pathname}#/play`
</script>

<main class="sandbox">
  <h1>Protótipo de sensação · mesa</h1>
  <p>
    Cada pessoa abre no celular (mesma Wi-Fi): <strong class="url">{joinUrl}</strong>
  </p>
  <Controls
    bind:options
    clock={conn.update?.clock ?? null}
    started={!!conn.lobby?.started}
    onstart={(o) => conn.start(o)}
    onspeed={(s) => conn.setSpeed(s)}
    onpause={(p) => conn.setPaused(p)}
  />
  {#if conn.lobby}
    <h2>Assentos</h2>
    <ul class="seats sb-ui">
      {#each conn.lobby.seats as s (s.seat)}
        <li>
          {s.nickname}:
          {s.claimed ? 'pessoa conectada' : 'livre'}
          {#if conn.lobby.started}
            <label>
              <input
                type="checkbox"
                checked={s.bot}
                onchange={(e) => conn.setBot(s.seat, e.currentTarget.checked)}
              />
              bot
            </label>
          {/if}
        </li>
      {/each}
    </ul>
    <p class="note">
      Assentos livres viram bots quando a partida começa. Quem cair por mais de 20 s é trocado por
      um bot e volta ao abrir a página de novo.
    </p>
  {/if}
  {#if conn.lobby?.started}
    <div class="tv"><TableScreen {conn} {tx} sound /></div>
  {/if}
</main>

<style>
  .sandbox {
    padding: 12px;
  }
  .url {
    color: #5ec8ff;
    word-break: break-all;
  }
  .seats {
    list-style: none;
    padding: 0;
  }
  .seats li {
    margin-bottom: 4px;
  }
  .note {
    color: #b9c0ee;
  }
  .tv {
    width: 100%;
    max-width: 1280px;
    height: min(720px, 56vw);
    margin-bottom: 16px;
    border: 3px solid #4a5496;
    border-radius: 12px;
    overflow: hidden;
  }
</style>
