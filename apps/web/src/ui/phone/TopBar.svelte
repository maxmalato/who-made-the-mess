<script lang="ts">
  // Topo do celular: ficha + apelido + papel (ou "eliminado"), o relógio da festa e o "?" do
  // "Como jogar" (só nos aparelhos; a mesa tem o próprio botão).
  import type { SeatView } from '@who-made-the-mess/engine'
  import { badgeOf, nameOf, partyClockText, partyRemaining, type Text } from '../../game/text.ts'
  import HelpButton from '../help/HelpButton.svelte'
  import Badge from '../pieces/Badge.svelte'

  interface Props {
    view: SeatView
    now: number
    tx: Text
  }
  let { view, now, tx }: Props = $props()
  const name = $derived(nameOf(view, view.me.seat))
  const role = $derived(view.me.alive ? tx.side(view.me.side) : tx.t('ui.eliminated'))
  const clock = $derived(partyClockText(partyRemaining(view, now)))
</script>

<header class="top">
  <span class="pill who" class:trickster={view.me.side === 'trickster' && view.me.alive}>
    <Badge badge={badgeOf(view, view.me.seat)} {name} size={34} out={!view.me.alive} />
    <span class="txt" class:out={!view.me.alive}>{name} · {role}</span>
  </span>
  <span class="end">
    <span class="pill clock" role="timer" aria-label={tx.tf('ui.partyLeft', { time: clock })}>
      <span aria-hidden="true">{clock}</span>
    </span>
    <span class="help"><HelpButton {tx} compact /></span>
  </span>
</header>

<style>
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }
  .who {
    min-height: 48px;
    min-width: 0;
    border: 3px solid transparent;
    font-size: 1.1rem;
  }
  .who.trickster {
    border-color: var(--pink);
    background: #3b2147;
  }
  .txt {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .out {
    color: var(--text-3);
  }
  .end {
    display: flex;
    flex: none;
    align-items: center;
  }
  .help {
    margin-left: 8px;
  }
  .clock {
    min-height: 48px;
    margin-left: 8px;
    padding: 4px 18px;
    color: var(--yellow);
    font-family: var(--font-title);
    font-size: 1.6rem;
    font-variant-numeric: tabular-nums;
  }
</style>
