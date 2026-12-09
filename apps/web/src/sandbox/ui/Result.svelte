<script lang="ts">
  // Fim da partida: quem venceu, por quê e o papel de todos.
  import type { PublicView } from '@who-made-the-mess/engine'
  import type { Text } from '../text.ts'
  import Badge from './Badge.svelte'

  interface Props {
    view: PublicView
    tx: Text
  }
  let { view, tx }: Props = $props()
</script>

{#if view.result}
  <section class="result" aria-live="polite">
    <h3>{tx.t('ui.gameOver')}</h3>
    <p class="winner">{tx.t(`winner.${view.result.winner}`)}</p>
    <p>{tx.t(`reason.${view.result.reason}`)}</p>
    <h4>{tx.t('ui.roles')}</h4>
    <ul>
      {#each view.roster as r (r.seat)}
        <li>
          <Badge badge={r.badge} name={r.nickname} size={22} />
          {r.nickname}: <strong>{tx.side(view.result.roles[r.seat] ?? 'resident')}</strong>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .result {
    border: 2px solid #7ee081;
    border-radius: 8px;
    padding: 8px;
  }
  .winner {
    font-size: 1.3em;
    font-weight: 700;
    color: #ffc857;
  }
  ul {
    list-style: none;
    padding: 0;
  }
  li {
    margin-bottom: 4px;
  }
</style>
