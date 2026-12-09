<script lang="ts">
  // Fios: tocar numa ponta da esquerda e depois na da direita com a mesma cor e letra.
  import type { WiresInst, WiresState } from '@who-made-the-mess/puzzles'
  import type { Text } from '../../game/text.ts'
  import { LETTERS, PUZZLE_COLORS, type PuzzleCommon } from './palette.ts'

  interface Props extends PuzzleCommon {
    view: WiresInst
    st: WiresState
    tx: Text
  }
  let { view, st, paused, marked, tx, play }: Props = $props()
  let picked = $state<number | null>(null)
  const ROW = 64
  const height = $derived(view.left.length * ROW)
  const color = (c: number): string => PUZZLE_COLORS[c % PUZZLE_COLORS.length] ?? '#fff'
</script>

<div class="wires">
  <div class="col">
    {#each view.left as c, i (i)}
      {@const link = st.links[i] ?? null}
      <button
        class="end"
        class:on={picked === i}
        class:marked={marked.has(i)}
        style:border-color={color(c)}
        aria-pressed={picked === i}
        aria-label="{tx.tf('ui.leftEnd', { n: i + 1 })} · {LETTERS[c]}{link !== null
          ? ` → ${tx.tf('ui.rightEnd', { n: link + 1 })}`
          : ''}"
        disabled={paused}
        onclick={() => {
          if (link !== null) play({ left: i, right: null })
          picked = picked === i ? null : i
        }}
      >
        <span class="dot" style:background={color(c)}>{LETTERS[c]}</span>
      </button>
    {/each}
  </div>
  <svg class="lines" viewBox="0 0 100 {height}" preserveAspectRatio="none" aria-hidden="true">
    {#each st.links as r, i (i)}
      {#if r !== null}
        <path
          d="M0 {i * ROW + ROW / 2} C50 {i * ROW + ROW / 2} 50 {r * ROW + ROW / 2} 100 {r * ROW +
            ROW / 2}"
          stroke={color(view.left[i] ?? 0)}
          stroke-width="8"
          fill="none"
          vector-effect="non-scaling-stroke"
        />
      {/if}
    {/each}
  </svg>
  <div class="col">
    {#each view.right as c, j (j)}
      <button
        class="end"
        style:border-color={color(c)}
        aria-label="{tx.tf('ui.rightEnd', { n: j + 1 })} · {LETTERS[c]}"
        disabled={paused || picked === null}
        onclick={() => {
          if (picked !== null) play({ left: picked, right: j })
          picked = null
        }}
      >
        <span class="dot" style:background={color(c)}>{LETTERS[c]}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .wires {
    display: flex;
    align-items: stretch;
    justify-content: center;
  }
  .col {
    display: flex;
    flex-direction: column;
  }
  .end {
    width: 72px;
    height: 56px;
    margin: 4px 0;
    border: 4px solid;
    border-radius: 16px;
    background: var(--panel);
    cursor: pointer;
  }
  .end.on {
    background: var(--cream);
  }
  .end:disabled {
    cursor: default;
  }
  .dot {
    display: inline-block;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    color: var(--ink);
    font-weight: 900;
    line-height: 34px;
  }
  .lines {
    flex: 1;
    max-width: 180px;
    height: auto;
  }
  .marked {
    outline: 4px dashed var(--pink);
    outline-offset: 2px;
  }
</style>
