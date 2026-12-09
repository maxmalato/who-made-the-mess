<script lang="ts">
  // Ajuda do puzzle (regras, 6.4): a 1ª é grátis e chega na hora; as outras esperam alguns
  // segundos (o puzzle para). Trocar de puzzle também espera. O tipo de ajuda vem do servidor.
  import { gameData, type MessageKey } from '@who-made-the-mess/content'
  import type { PuzzleView } from '@who-made-the-mess/engine'
  import { secondsLeft, type Text } from '../../game/text.ts'
  import Icon from '../pieces/Icon.svelte'

  interface Props {
    puzzle: PuzzleView
    now: number
    tx: Text
    blink: boolean
    data: Record<string, unknown> | null
    canRestart: boolean
    onask: () => void
    onswap: () => void
    onrestart: () => void
  }
  let { puzzle, now, tx, blink, data, canRestart, onask, onswap, onrestart }: Props = $props()

  const waitS = gameData.rules.hints.waitMs / 1000
  const swapS = gameData.rules.swapPuzzleWaitMs / 1000
  const pending = $derived(puzzle.hint && !puzzle.hint.ready ? puzzle.hint : null)
  const ready = $derived(puzzle.hint?.ready ? puzzle.hint : null)
  const paused = $derived(puzzle.pausedUntil !== null && now < puzzle.pausedUntil)
  const swapping = $derived(puzzle.view === null)

  const text = $derived.by(() => {
    if (!ready) return null
    if (ready.kind === 'almost') return tx.t('hint.almost')
    if (ready.kind === 'restart') return tx.t('hint.restart')
    if (ready.kind === 'reminder')
      return tx.tf('hint.reminder', { rule: tx.t(`rule.${puzzle.type}` as MessageKey) })
    const d = data
    if (!d) return tx.t('hint.reveal.none')
    if (d.restart === true) return tx.t('hint.restart')
    const n = (x: unknown): number => (typeof x === 'number' ? x + 1 : 0)
    switch (puzzle.type) {
      case 'wires':
        return tx.tf('hint.reveal.wires', { left: n(d.left), right: n(d.right) })
      case 'pipes':
        return tx.tf('hint.reveal.pipes', { turns: Number(d.turns) })
      case 'sudoku':
        return tx.tf('hint.reveal.sudoku', { value: Number(d.value) })
      case 'sequence':
        return tx.tf('hint.reveal.sequence', { pad: n(d.pad) })
      case 'vault':
        return tx.tf('hint.reveal.vault', { position: n(d.position), digit: Number(d.digit) })
      case 'words':
        return tx.tf('hint.reveal.words', { position: n(d.position), letter: String(d.letter) })
      case 'lights':
        return tx.t('hint.reveal.lights')
      default:
        return tx.t('hint.reveal.sliding')
    }
  })
  const KIND_KEY = {
    reveal: 'hint.kind.reveal',
    almost: 'hint.kind.almost',
    reminder: 'hint.kind.reminder',
    restart: 'hint.kind.restart',
  } as const
</script>

<section class="hints" aria-live="polite">
  {#if pending}
    <div class="box wait">
      <p><strong>{tx.tf('ui.hintWait', { s: secondsLeft(pending.readyAt, now) })}</strong></p>
      <div class="bar" aria-hidden="true">
        <div
          class="fill"
          style:width="{100 -
            (100 * Math.max(0, pending.readyAt - now)) / gameData.rules.hints.waitMs}%"
        ></div>
      </div>
      <p class="muted">{tx.t('hint.paused')}</p>
    </div>
  {:else if ready && text}
    <div class="box">
      <p>
        <strong class="label">
          {tx.t(KIND_KEY[ready.kind as keyof typeof KIND_KEY] ?? 'hint.kind.reveal')}:
        </strong>
        {text}
      </p>
      {#if ready.kind === 'restart' && canRestart}
        <button class="btn" onclick={onrestart}>{tx.t('hint.restartButton')}</button>
      {/if}
    </div>
  {/if}

  <div class="row">
    <button class="btn ask" class:blink disabled={paused || swapping} onclick={onask}>
      <Icon name="star" />
      {tx.t('ui.hint')}
      <small>
        {puzzle.nextHintFree ? tx.t('hint.freeNow') : tx.tf('hint.waits', { s: waitS })}
      </small>
    </button>
    <button class="btn swap" disabled={paused || swapping} onclick={onswap}>
      {tx.t('ui.swap')}
      <small>{tx.tf('hint.waits', { s: swapS })}</small>
    </button>
  </div>
</section>

<style>
  .box {
    margin-bottom: 12px;
    padding: 14px 16px;
    border-radius: 20px;
    background: var(--panel-2);
  }
  .box p {
    margin: 0 0 6px;
  }
  .wait {
    border: 3px dashed var(--yellow);
  }
  .wait .fill {
    background: var(--yellow);
  }
  .row {
    display: flex;
  }
  .row .btn {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    min-height: 64px;
  }
  .row .btn + .btn {
    margin-left: 10px;
  }
  .ask {
    border-color: var(--yellow);
  }
  small {
    color: var(--text-3);
    font-weight: 700;
  }
  .blink {
    animation: pulse 1s infinite alternate;
  }
  @keyframes pulse {
    to {
      background: var(--yellow);
      color: var(--ink);
    }
  }
</style>
