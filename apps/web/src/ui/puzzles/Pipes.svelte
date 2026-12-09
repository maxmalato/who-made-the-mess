<script lang="ts">
  // Encanamento: tocar gira a peça. A água (azul) mostra até onde já chega, da entrada à saída.
  import { rotate, type PipesState, type PipesView } from '@who-made-the-mess/puzzles'
  import type { Text } from '../../game/text.ts'
  import type { PuzzleCommon } from './palette.ts'

  interface Props extends PuzzleCommon {
    view: PipesView
    st: PipesState
    tx: Text
  }
  let { view, st, paused, marked, tx, play }: Props = $props()

  // Aberturas: Norte 1, Leste 2, Sul 4, Oeste 8 (mesma convenção do pacote `puzzles`).
  const ARMS: [number, string][] = [
    [1, 'M50 50 V0'],
    [2, 'M50 50 H100'],
    [4, 'M50 50 V100'],
    [8, 'M50 50 H0'],
  ]
  const cell = $derived(Math.min(64, Math.floor(300 / view.size)))
  const masks = $derived(view.shapes.map((s, i) => rotate(s, st.rot[i] ?? 0)))

  /** Casas com água: a partir da entrada (borda esquerda), seguindo canos ligados. */
  const wet = $derived.by(() => {
    const n = view.size
    // Conjunto local, recriado a cada cálculo: não precisa ser reativo.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- ver acima
    const seen = new Set<number>()
    const start = view.source * n
    if (((masks[start] ?? 0) & 8) === 0) return seen
    const todo = [start]
    seen.add(start)
    while (todo.length > 0) {
      const i = todo.pop() as number
      const m = masks[i] ?? 0
      const r = Math.floor(i / n)
      const c = i % n
      const steps: [number, number, number, number][] = [
        [1, r - 1, c, 4],
        [2, r, c + 1, 8],
        [4, r + 1, c, 1],
        [8, r, c - 1, 2],
      ]
      for (const [bit, nr, nc, back] of steps) {
        if ((m & bit) === 0 || nr < 0 || nc < 0 || nr >= n || nc >= n) continue
        const j = nr * n + nc
        if (!seen.has(j) && ((masks[j] ?? 0) & back) !== 0) {
          seen.add(j)
          todo.push(j)
        }
      }
    }
    return seen
  })
  const done = $derived(
    wet.has(view.sink * view.size + view.size - 1) &&
      ((masks[view.sink * view.size + view.size - 1] ?? 0) & 2) !== 0,
  )
</script>

<p class="status" aria-live="polite">
  {done ? tx.t('pipes.flowing') : tx.tf('pipes.wet', { n: wet.size })}
</p>
<div class="pipes">
  {#each Array.from({ length: view.size }, (_, r) => r) as r (r)}
    <div class="row">
      <span class="edge" style:height="{cell}px">
        {#if r === view.source}<span class="tag in">{tx.t('ui.entrance')} ▶</span>{/if}
      </span>
      {#each Array.from({ length: view.size }, (_, c) => r * view.size + c) as i (i)}
        <button
          class="tile"
          class:wet={wet.has(i)}
          class:marked={marked.has(i)}
          style:width="{cell}px"
          style:height="{cell}px"
          aria-label="{tx.tf('ui.cell', { n: i + 1 })}{wet.has(i)
            ? `, ${tx.t('pipes.hasWater')}`
            : ''}"
          disabled={paused}
          onclick={() => play({ cell: i })}
        >
          <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
            {#each ARMS as [bit, d] (bit)}
              {#if ((masks[i] ?? 0) & bit) !== 0}
                <path
                  {d}
                  stroke={wet.has(i) ? '#5ED3F3' : '#7C87D6'}
                  stroke-width="24"
                  stroke-linecap="butt"
                />
              {/if}
            {/each}
            <circle cx="50" cy="50" r="12" fill={wet.has(i) ? '#5ED3F3' : '#7C87D6'} />
          </svg>
        </button>
      {/each}
      <span class="edge" style:height="{cell}px">
        {#if r === view.sink}<span class="tag out">▶ {tx.t('ui.exit')}</span>{/if}
      </span>
    </div>
  {/each}
</div>

<style>
  .status {
    margin: 0 0 8px;
    color: var(--text-2);
    text-align: center;
  }
  .pipes {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .row {
    display: flex;
    align-items: center;
  }
  .edge {
    display: flex;
    align-items: center;
    width: 52px;
  }
  .edge:first-child {
    justify-content: flex-end;
  }
  .tag {
    font-size: 0.75rem;
    font-weight: 800;
  }
  .in,
  .out {
    color: var(--accent-2);
  }
  .tile {
    margin: 1px;
    padding: 0;
    border: 2px solid var(--panel-2);
    border-radius: 6px;
    background: var(--panel);
    cursor: pointer;
  }
  .tile.wet {
    background: #213b5a;
  }
  .marked {
    outline: 4px dashed var(--pink);
    outline-offset: 1px;
  }
</style>
