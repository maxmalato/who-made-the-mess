<script lang="ts">
  // Sudoku mini: escolher a casa e depois o número. Números repetidos ficam marcados.
  import type { SudokuState, SudokuView } from '@who-made-the-mess/puzzles'
  import type { Text } from '../../game/text.ts'
  import type { PuzzleCommon } from './palette.ts'

  interface Props extends PuzzleCommon {
    view: SudokuView
    st: SudokuState
    tx: Text
  }
  let { view, st, paused, marked, tx, play }: Props = $props()
  let selected = $state<number | null>(null)
  const n = $derived(view.size)
  const cell = $derived(Math.min(56, Math.floor(330 / view.size)))

  /** Casas que repetem número na linha, na coluna ou no bloco. */
  const clashes = $derived.by(() => {
    // Conjunto local, recriado a cada cálculo: não precisa ser reativo.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- ver acima
    const out = new Set<number>()
    const g = st.grid
    for (let i = 0; i < g.length; i++) {
      const v = g[i] ?? 0
      if (v === 0) continue
      for (let j = i + 1; j < g.length; j++) {
        if (g[j] !== v) continue
        const [ri, ci, rj, cj] = [Math.floor(i / n), i % n, Math.floor(j / n), j % n]
        const sameBox =
          Math.floor(ri / view.boxRows) === Math.floor(rj / view.boxRows) &&
          Math.floor(ci / view.boxCols) === Math.floor(cj / view.boxCols)
        if (ri === rj || ci === cj || sameBox) {
          out.add(i)
          out.add(j)
        }
      }
    }
    return out
  })

  function put(value: number): void {
    if (selected === null) return
    play({ cell: selected, value })
  }
</script>

<div class="board" style:width="{n * cell + 8}px">
  {#each st.grid as value, i (i)}
    {@const r = Math.floor(i / n)}
    {@const c = i % n}
    {@const given = view.givens[i] !== 0}
    <button
      class="cell"
      class:given
      class:sel={selected === i}
      class:clash={clashes.has(i)}
      class:marked={marked.has(i)}
      class:br={(c + 1) % view.boxCols === 0 && c + 1 < n}
      class:bb={(r + 1) % view.boxRows === 0 && r + 1 < n}
      style:width="{cell}px"
      style:height="{cell}px"
      aria-label="{tx.tf('sudoku.cell', { r: r + 1, c: c + 1 })}: {value === 0
        ? tx.t('ui.empty')
        : value}{clashes.has(i) ? `, ${tx.t('sudoku.repeated')}` : ''}"
      aria-pressed={selected === i}
      disabled={paused || given}
      onclick={() => (selected = i)}
    >
      {value === 0 ? '' : value}
    </button>
  {/each}
</div>
<div class="pad" role="group" aria-label={tx.t('sudoku.numbers')}>
  {#each Array.from({ length: n }, (_, k) => k + 1) as v (v)}
    <button class="btn key" disabled={paused || selected === null} onclick={() => put(v)}>
      {v}
    </button>
  {/each}
  <button class="btn key erase" disabled={paused || selected === null} onclick={() => put(0)}>
    {tx.t('ui.erase')}
  </button>
</div>

<style>
  .board {
    display: flex;
    flex-wrap: wrap;
    margin: 0 auto 12px;
    padding: 4px;
    border-radius: 12px;
    background: var(--door);
  }
  .cell {
    padding: 0;
    border: 1px solid var(--border);
    background: var(--panel);
    color: var(--text);
    font-family: var(--font-title);
    font-size: 1.5rem;
    font-weight: 700;
    cursor: pointer;
  }
  .given {
    background: var(--panel-2);
    color: var(--yellow);
    opacity: 1;
    cursor: default;
  }
  .given:disabled {
    opacity: 1;
  }
  .sel {
    background: var(--cream);
    color: var(--ink);
  }
  .clash {
    color: var(--hard);
    text-decoration: underline wavy;
  }
  .br {
    border-right: 4px solid var(--door);
  }
  .bb {
    border-bottom: 4px solid var(--door);
  }
  .marked {
    outline: 4px dashed var(--pink);
    outline-offset: -4px;
  }
  .pad {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }
  .key {
    min-width: 52px;
    min-height: 52px;
    margin: 0 6px 6px 0;
    border-color: var(--border);
    font-size: 1.3rem;
  }
  .erase {
    font-size: 1rem;
  }
</style>
