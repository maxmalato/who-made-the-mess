<script lang="ts">
  // Cofre: digitar o código e tentar. Em cada dígito: ✓ certo, ↑ é maior, ↓ é menor.
  // Cada tentativa é conferida no servidor (o código nunca chega ao celular).
  import type { VaultState, VaultView } from '@who-made-the-mess/puzzles'
  import type { Text } from '../../game/text.ts'
  import type { PuzzleCommon } from './palette.ts'

  interface Props extends PuzzleCommon {
    view: VaultView
    st: VaultState
    tx: Text
  }
  let { view, st, paused, marked, tx, play }: Props = $props()
  let typed = $state<number[]>([])
  const SIGN = { ok: '✓', up: '↑', down: '↓' } as const
  const MARK_KEY = { ok: 'ui.mark.ok', up: 'ui.mark.up', down: 'ui.mark.down' } as const

  // Posições livres (as reveladas pela dica já vêm preenchidas).
  const free = $derived(
    Array.from({ length: view.digits }, (_, i) => i).filter((i) => st.revealed[i] === null),
  )
  const guess = $derived.by(() => {
    let k = 0
    return Array.from({ length: view.digits }, (_, i) => st.revealed[i] ?? typed[k++] ?? null)
  })
  const full = $derived(guess.every((d) => d !== null))
  const cursor = $derived(free[typed.length] ?? -1)

  function press(d: number): void {
    if (typed.length < free.length) typed = [...typed, d]
  }
  function submit(): void {
    if (!full) return
    play({ guess: guess as number[] })
    typed = []
  }
</script>

{#if st.attempts.length > 0}
  <ol class="plain attempts" aria-label={tx.t('ui.attempts')}>
    {#each st.attempts as a, n (n)}
      <li>
        {#each a.guess as g, i (i)}
          {@const m = a.marks[i] ?? 'ok'}
          <span class="d {m}">
            {g}<span class="sign" aria-hidden="true">{SIGN[m]}</span><span class="sr-only">
              {tx.t(MARK_KEY[m])}
            </span>
          </span>
        {/each}
      </li>
    {/each}
  </ol>
{/if}
<p class="muted center">{tx.tf('vault.attempt', { n: st.attempts.length + 1 })}</p>
<div class="slots" aria-live="polite">
  {#each guess as d, i (i)}
    <span
      class="slot"
      class:fixed={st.revealed[i] !== null}
      class:cur={i === cursor}
      class:marked={marked.has(i)}
    >
      <span class="sr-only">{tx.tf('ui.digit', { n: i + 1 })}: </span>{d ?? ''}
    </span>
  {/each}
</div>
<div class="keys" role="group" aria-label={tx.t('vault.keys')}>
  {#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 0] as d (d)}
    <button
      class="btn key"
      disabled={paused || typed.length >= free.length}
      onclick={() => press(d)}
    >
      {d}
    </button>
  {/each}
</div>
<div class="row">
  <button
    class="btn"
    disabled={paused || typed.length === 0}
    onclick={() => (typed = typed.slice(0, -1))}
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
  .d {
    margin-right: 14px;
    font-family: var(--font-title);
    font-size: 1.5rem;
    font-weight: 800;
  }
  .sign {
    margin-left: 2px;
    font-size: 1.1rem;
  }
  .d.ok {
    color: var(--green);
  }
  .d.up,
  .d.down {
    color: var(--yellow);
  }
  .center {
    margin: 8px 0;
    text-align: center;
  }
  .slots {
    display: flex;
    justify-content: center;
    margin-bottom: 12px;
  }
  .slot {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 64px;
    margin: 0 5px;
    border: 3px solid var(--border);
    border-radius: 16px;
    background: var(--cream);
    color: var(--ink);
    font-family: var(--font-title);
    font-size: 2rem;
    font-weight: 800;
  }
  .slot.cur {
    border: 3px dashed var(--yellow);
    background: var(--panel);
  }
  .slot.fixed {
    background: var(--green);
  }
  .marked {
    outline: 4px dashed var(--pink);
    outline-offset: 2px;
  }
  .keys {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }
  .key {
    width: 56px;
    min-height: 52px;
    margin: 0 6px 6px 0;
    border-color: var(--border);
    font-size: 1.4rem;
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
