<script lang="ts">
  // Sequência: ver os botões acenderem e repetir na mesma ordem. Cada botão tem cor, forma e
  // número. Errar zera a entrada; dá para ver de novo.
  import type { SequenceInst, SequenceState } from '@who-made-the-mess/puzzles'
  import type { Text } from '../../game/text.ts'
  import { PAD_SHAPES, PUZZLE_COLORS, type PuzzleCommon } from './palette.ts'

  interface Props extends PuzzleCommon {
    view: SequenceInst
    st: SequenceState
    tx: Text
    now: number
  }
  let { view, st, paused, marked, tx, play, now }: Props = $props()
  const STEP_MS = 700
  // svelte-ignore state_referenced_locally
  let showStart = $state<number | null>(now)
  const index = $derived(showStart === null ? Infinity : Math.floor((now - showStart) / STEP_MS))
  const showing = $derived(index < view.steps.length)
  // Pisca: aceso na 1ª parte de cada passo (para dois passos iguais seguidos aparecerem).
  const lit = $derived(
    showing && showStart !== null && (now - showStart) % STEP_MS < STEP_MS * 0.7
      ? (view.steps[index] ?? null)
      : null,
  )
</script>

<p class="status" aria-live="polite">
  {showing
    ? tx.t('sequence.watch')
    : tx.tf('sequence.turn', { n: st.input.length, m: view.steps.length })}
</p>
<div class="dots" aria-hidden="true">
  {#each view.steps.map((_, k) => k) as k (k)}<span class="d" class:ok={k < st.input.length}
    ></span>{/each}
</div>
<div class="pads">
  {#each Array.from({ length: view.pads }, (_, p) => p) as p (p)}
    <button
      class="pad"
      class:lit={lit === p}
      class:marked={marked.has(p)}
      aria-label={tx.tf('ui.pad', { n: p + 1 })}
      disabled={paused || showing}
      onclick={() => play({ pad: p })}
    >
      <svg viewBox="0 0 100 100" width="64" height="64" aria-hidden="true">
        <path
          d={PAD_SHAPES[p % PAD_SHAPES.length]}
          fill={lit === p ? '#FFF4DC' : PUZZLE_COLORS[(p * 2) % 8]}
        />
        <text x="50" y="62" text-anchor="middle" font-size="30" font-weight="800" fill="#161A33">
          {p + 1}
        </text>
      </svg>
    </button>
  {/each}
</div>
<button class="btn btn-block again" disabled={paused || showing} onclick={() => (showStart = now)}>
  {tx.t('ui.showSequence')}
</button>

<style>
  .status {
    margin: 0 0 6px;
    color: var(--text-2);
    text-align: center;
  }
  .dots {
    display: flex;
    justify-content: center;
    margin-bottom: 10px;
  }
  .d {
    width: 14px;
    height: 14px;
    margin: 0 4px;
    border: 2px solid var(--door);
    border-radius: 50%;
  }
  .d.ok {
    background: var(--green);
    border-color: var(--green);
  }
  .pads {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    width: 300px;
    margin: 0 auto;
  }
  .pad {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 132px;
    height: 112px;
    margin: 6px;
    border: 4px solid var(--border);
    border-radius: 24px;
    background: var(--panel);
    cursor: pointer;
  }
  .pad.lit {
    border-color: var(--cream);
    background: var(--panel-2);
    transform: scale(1.05);
  }
  .marked {
    outline: 4px dashed var(--pink);
    outline-offset: 2px;
  }
  .again {
    margin-top: 10px;
  }
</style>
