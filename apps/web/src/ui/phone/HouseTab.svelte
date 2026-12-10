<script lang="ts">
  // Aba Casa (mockup 13): barra da casa, Traquinas do início, quem está na partida e avisos.
  // Tudo público: nunca mostra onde as pessoas estão.
  import type { SeatView } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import HouseBar from '../pieces/HouseBar.svelte'
  import NoticeFeed from '../pieces/NoticeFeed.svelte'
  import Roster from '../pieces/Roster.svelte'
  import SoundToggle from '../pieces/SoundToggle.svelte'

  interface Props {
    view: SeatView
    tx: Text
  }
  let { view, tx }: Props = $props()
  const inGame = $derived(view.roster.filter((r) => r.status === 'inGame').length)
</script>

<div class="house">
  <HouseBar {view} {tx} variant="card" showTricksters />
  {#if view.tricksterRemaining !== null}
    <p class="left">{tx.tf('ui.tricksterRemaining', { n: view.tricksterRemaining })}</p>
  {/if}
  <h2 class="label">{tx.tf('ui.rosterCount', { n: inGame, total: view.roster.length })}</h2>
  <Roster {view} {tx} me={view.me.seat} />
  <NoticeFeed {view} {tx} />
  <p class="sound-row"><SoundToggle {tx} /></p>
</div>

<style>
  .house {
    padding-top: 8px;
  }
  .left {
    margin: 10px 0 0;
    color: var(--text-2);
  }
  .sound-row {
    margin: 14px 0 0;
    text-align: center;
  }
  h2 {
    margin: 16px 0 10px;
    font-size: 1.25rem;
  }
</style>
