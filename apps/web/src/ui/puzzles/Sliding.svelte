<script lang="ts">
  // Deslizante: tocar numa peça vizinha do vazio para deslizar. Ordem 1, 2, 3… e vazio no fim.
  import type { SlidingInst, SlidingState } from '@who-made-the-mess/puzzles'
  import type { Text } from '../../game/text.ts'
  import type { PuzzleCommon } from './palette.ts'

  interface Props extends PuzzleCommon {
    view: SlidingInst
    st: SlidingState
    tx: Text
  }
  let { view, st, paused, marked, tx, play }: Props = $props()
  const cell = $derived(Math.min(84, Math.floor(330 / view.size)))
  const empty = $derived(st.board.indexOf(0))
  function movable(i: number): boolean {
    const n = view.size
    const [r, c, er, ec] = [Math.floor(i / n), i % n, Math.floor(empty / n), empty % n]
    return Math.abs(r - er) + Math.abs(c - ec) === 1
  }
</script>

<div class="grid" style:width="{view.size * (cell + 8)}px">
  {#each st.board as tile, i (i)}
    {#if tile === 0}
      <span class="cell empty" style:width="{cell}px" style:height="{cell}px">
        <span class="sr-only">{tx.t('ui.empty')}</span>
      </span>
    {:else}
      <button
        class="cell"
        class:can={movable(i)}
        class:home={tile === i + 1}
        class:marked={marked.has(i)}
        style:width="{cell}px"
        style:height="{cell}px"
        aria-label={tx.tf('sliding.tile', { n: tile })}
        disabled={paused || !movable(i)}
        onclick={() => play({ cell: i })}
      >
        {tile}
      </button>
    {/if}
  {/each}
</div>

<style>
  .grid {
    display: flex;
    flex-wrap: wrap;
    margin: 0 auto;
  }
  .cell {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 4px;
    border: 3px solid var(--border);
    border-radius: 14px;
    background: var(--panel);
    color: var(--text);
    font-family: var(--font-title);
    font-size: 1.8rem;
    font-weight: 800;
  }
  .cell.can {
    border-color: var(--yellow);
    cursor: pointer;
  }
  .cell.home {
    background: var(--panel-2);
    color: var(--green);
  }
  .cell:disabled {
    opacity: 1;
  }
  .empty {
    border-style: dashed;
    background: transparent;
  }
  .marked {
    outline: 4px dashed var(--pink);
    outline-offset: 2px;
  }
</style>
