<script lang="ts">
  // Parte pública comum a mesa e celular: relógio da festa, barra da casa e alarmes.
  import type { PublicView } from '@who-made-the-mess/engine'
  import { clockText, secondsLeft, type Text } from '../text.ts'

  interface Props {
    view: PublicView
    now: number
    tx: Text
  }
  let { view, now, tx }: Props = $props()

  const party = $derived(
    view.phase === 'playing'
      ? Math.max(0, view.partyRemainingMs - (now - view.now))
      : view.partyRemainingMs,
  )
  const pct = $derived(
    view.houseProgress.total > 0
      ? Math.floor((100 * view.houseProgress.earned) / view.houseProgress.total)
      : 0,
  )
</script>

<div class="status">
  <div class="row">
    <span class="clock" aria-label={tx.t('ui.party')}>⏱ {clockText(party)}</span>
    <span class="house">
      {tx.t('ui.house')}: <strong>{pct}%</strong>
      <small>({view.houseProgress.earned}/{view.houseProgress.total})</small>
    </span>
  </div>
  <div
    class="bar"
    role="progressbar"
    aria-label={tx.t('ui.house')}
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={pct}
  >
    <div class="fill" style:width="{pct}%"></div>
  </div>
  <div aria-live="polite">
    {#each view.alarms as alarm (alarm.prank)}
      <p class="alarm">
        ⚠ <strong>{tx.prank(alarm.prank)}</strong> · {tx.tf('ui.seconds', {
          s: secondsLeft(alarm.endsAt, now),
        })}
        {#if alarm.prank !== 'doorLock'}
          <br /><small>
            {tx.t(alarm.prank === 'breakdown' ? 'prank.breakdown.help' : 'prank.blackout.help')}
          </small>
        {/if}
      </p>
    {/each}
  </div>
</div>

<style>
  .status {
    margin-bottom: 8px;
  }
  .row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .row > * + * {
    margin-left: 8px;
  }
  .clock {
    font-size: 1.3em;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .bar {
    height: 10px;
    background: #2a2f55;
    border-radius: 5px;
    overflow: hidden;
    margin-top: 4px;
  }
  .fill {
    height: 100%;
    background: #7ee081;
  }
  .alarm {
    margin: 6px 0 0;
    padding: 6px 8px;
    background: #6b1f2e;
    border: 2px solid #ff6b9a;
    border-radius: 6px;
  }
</style>
