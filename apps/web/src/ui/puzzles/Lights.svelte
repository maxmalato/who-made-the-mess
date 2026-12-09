<script lang="ts">
  // Luzes: tocar troca a luz e as vizinhas. Apagar todas.
  import type { LightsInst, LightsState } from '@who-made-the-mess/puzzles'
  import type { Text } from '../../game/text.ts'
  import type { PuzzleCommon } from './palette.ts'

  interface Props extends PuzzleCommon {
    view: LightsInst
    st: LightsState
    tx: Text
  }
  let { view, st, paused, marked, tx, play }: Props = $props()
  const cell = $derived(Math.min(64, Math.floor(330 / view.size)))
  const onCount = $derived(st.grid.filter(Boolean).length)
</script>

<p class="count" aria-live="polite">{tx.tf('lights.on', { n: onCount })}</p>
<div class="grid" style:width="{view.size * (cell + 8)}px">
  {#each st.grid as on, i (i)}
    <button
      class="cell"
      class:on
      class:marked={marked.has(i)}
      style:width="{cell}px"
      style:height="{cell}px"
      aria-label="{tx.tf('ui.cell', { n: i + 1 })}: {on ? tx.t('ui.lightOn') : tx.t('ui.lightOff')}"
      disabled={paused}
      onclick={() => play({ cell: i })}
    >
      <svg viewBox="0 0 24 24" width="60%" height="60%" aria-hidden="true">
        <path
          d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3Z M9.5 19h5 M10.5 21.5h3"
          fill={on ? '#161A33' : 'none'}
          stroke={on ? '#161A33' : '#B9C0EE'}
          stroke-width="1.8"
          stroke-linecap="round"
        />
      </svg>
    </button>
  {/each}
</div>

<style>
  .count {
    margin: 0 0 8px;
    color: var(--text-2);
    text-align: center;
  }
  .grid {
    display: flex;
    flex-wrap: wrap;
    margin: 0 auto;
  }
  .cell {
    margin: 4px;
    border: 3px solid var(--border);
    border-radius: 14px;
    background: var(--panel);
    cursor: pointer;
  }
  .cell.on {
    border-color: var(--yellow);
    background: var(--yellow);
  }
  .marked {
    outline: 4px dashed var(--pink);
    outline-offset: 2px;
  }
</style>
