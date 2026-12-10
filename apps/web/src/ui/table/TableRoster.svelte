<script lang="ts">
  // Quem está na partida, na mesa (mockup 18): uma linha por pessoa (cabem 12, com apelido de
  // bot de 20 letras). Eliminado: ficha cinza, borda tracejada e o texto "eliminado".
  // Nunca mostra posição, papel nem tarefa de ninguém.
  import type { PublicView } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import Badge from '../pieces/Badge.svelte'

  interface Props {
    view: PublicView
    tx: Text
  }
  let { view, tx }: Props = $props()
  const inGame = $derived(view.roster.filter((r) => r.status === 'inGame').length)
</script>

<section class="roster" aria-labelledby="table-roster-title">
  <h2 id="table-roster-title">
    {tx.tf('ui.rosterCount', { n: inGame, total: view.roster.length })}
  </h2>
  <ul class="plain">
    {#each view.roster as r (r.seat)}
      {@const out = r.status === 'eliminated'}
      <li class:out>
        <Badge badge={r.badge} name={r.nickname} size={32} {out} />
        <span class="nick">{r.nickname}</span>
        {#if out}<span class="tag">{tx.t('ui.eliminated')}</span>{/if}
      </li>
    {/each}
  </ul>
</section>

<style>
  .roster {
    height: 100%;
    padding: 14px 16px;
    border-radius: var(--radius);
    background: var(--panel);
  }
  h2 {
    margin: 0 0 8px;
    color: var(--text-2);
    font-size: 22px;
    font-weight: 800;
  }
  li {
    display: flex;
    align-items: center;
    height: 44px;
    margin-bottom: 4px;
    padding: 0 12px;
    border: 3px solid transparent;
    border-radius: 14px;
    background: var(--panel-2);
    font-size: 20px;
    font-weight: 800;
  }
  li :global(svg) {
    margin-right: 10px;
  }
  .nick {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  li.out {
    border-color: var(--text-3);
    border-style: dashed;
    background: transparent;
    color: var(--text-3);
  }
  .tag {
    flex: none;
    margin-left: auto;
    padding-left: 10px;
    font-size: 18px;
  }
</style>
