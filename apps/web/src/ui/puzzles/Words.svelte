<script lang="ts">
  // Palavras: formar a palavra com as letras. ✓ = letra no lugar certo.
  // Cada tentativa é conferida no servidor (a palavra nunca chega ao celular).
  import type { WordsState, WordsView } from '@who-made-the-mess/puzzles'
  import type { Text } from '../../game/text.ts'
  import type { PuzzleCommon } from './palette.ts'

  interface Props extends PuzzleCommon {
    view: WordsView
    st: WordsState
    tx: Text
  }
  let { view, st, paused, marked, tx, play }: Props = $props()
  const letters = $derived([...view.letters])
  let picks = $state<number[]>([])

  const free = $derived(
    Array.from({ length: letters.length }, (_, i) => i).filter((i) => st.revealed[i] === null),
  )
  const guess = $derived.by(() => {
    let k = 0
    return Array.from({ length: letters.length }, (_, i) => {
      const fixed = st.revealed[i]
      if (fixed !== null && fixed !== undefined) return fixed
      const p = picks[k++]
      return p === undefined ? null : (letters[p] ?? null)
    })
  })
  // Letras já usadas pelas revelações não ficam disponíveis de novo.
  const usedByReveal = $derived.by(() => {
    // Conjunto local, recriado a cada cálculo: não precisa ser reativo.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- ver acima
    const used = new Set<number>()
    for (const ch of st.revealed) {
      if (ch === null) continue
      const idx = letters.findIndex((l, i) => l === ch && !used.has(i))
      if (idx >= 0) used.add(idx)
    }
    return used
  })
  const full = $derived(guess.every((g) => g !== null))
  const cursor = $derived(free[picks.length] ?? -1)

  function submit(): void {
    if (!full) return
    play({ guess: guess.join('') })
    picks = []
  }
</script>

{#if st.attempts.length > 0}
  <ol class="plain attempts" aria-label={tx.t('ui.attempts')}>
    {#each st.attempts as a, n (n)}
      <li>
        {#each [...a.guess] as ch, i (i)}
          {@const ok = a.marks[i] === 'ok'}
          <span class="l" class:ok>
            {ch}<span class="sign" aria-hidden="true">{ok ? '✓' : '·'}</span><span class="sr-only">
              {ok ? tx.t('ui.mark.ok') : tx.t('ui.mark.no')}
            </span>
          </span>
        {/each}
      </li>
    {/each}
  </ol>
{/if}
<div class="slots" aria-live="polite">
  {#each guess as g, i (i)}
    <span
      class="slot"
      class:fixed={st.revealed[i] !== null}
      class:cur={i === cursor}
      class:marked={marked.has(i)}
    >
      <span class="sr-only">{tx.tf('words.slot', { n: i + 1 })}: </span>{g ?? ''}
    </span>
  {/each}
</div>
<div class="tiles" role="group" aria-label={tx.t('words.letters')}>
  {#each letters as letter, i (i)}
    <button
      class="btn tile"
      disabled={paused || picks.includes(i) || usedByReveal.has(i) || picks.length >= free.length}
      onclick={() => (picks = [...picks, i])}
    >
      {letter}
    </button>
  {/each}
</div>
<div class="row">
  <button
    class="btn"
    disabled={paused || picks.length === 0}
    onclick={() => (picks = picks.slice(0, -1))}
  >
    {tx.t('ui.erase')}
  </button>
  <button class="btn btn-primary grow" disabled={paused || !full} onclick={submit}>
    {tx.t('ui.tryGuess')}
  </button>
</div>

<style>
  .attempts li {
    display: flex;
    margin-bottom: 6px;
    padding: 8px 12px;
    border-radius: 14px;
    background: var(--panel);
  }
  .l {
    margin-right: 12px;
    color: var(--text-3);
    font-family: var(--font-title);
    font-size: 1.5rem;
    font-weight: 800;
  }
  .l.ok {
    color: var(--green);
  }
  .sign {
    font-size: 1rem;
  }
  .slots {
    display: flex;
    justify-content: center;
    margin: 10px 0 12px;
  }
  .slot {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 58px;
    margin: 0 4px;
    border: 3px solid var(--border);
    border-radius: 14px;
    background: var(--cream);
    color: var(--ink);
    font-family: var(--font-title);
    font-size: 1.8rem;
    font-weight: 800;
  }
  .slot.cur {
    border-style: dashed;
    border-color: var(--yellow);
    background: var(--panel);
  }
  .slot.fixed {
    background: var(--green);
  }
  .marked {
    outline: 4px dashed var(--pink);
    outline-offset: 2px;
  }
  .tiles {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }
  .tile {
    width: 56px;
    min-height: 56px;
    margin: 0 6px 6px 0;
    border-color: var(--yellow);
    font-family: var(--font-title);
    font-size: 1.6rem;
  }
  .row {
    display: flex;
    margin-top: 6px;
  }
  .grow {
    flex: 1;
    margin-left: 10px;
  }
</style>
