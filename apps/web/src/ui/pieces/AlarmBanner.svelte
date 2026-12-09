<script lang="ts">
  // Alarmes públicos (Pane, Apagão, Porta trancada): texto + contagem + cor, nunca só cor.
  // Fixo no topo do celular e em destaque na mesa. Sem local da porta (é público).
  import type { MansionMap, PrankType, PublicAlarm } from '@who-made-the-mess/engine'
  import { clockText, type Text } from '../../game/text.ts'
  import Icon, { type IconName } from './Icon.svelte'

  interface Props {
    alarms: PublicAlarm[]
    now: number
    tx: Text
    map: MansionMap
    big?: boolean
  }
  let { alarms, now, tx, map, big = false }: Props = $props()

  const ICON: Record<PrankType, IconName> = {
    breakdown: 'valve',
    blackout: 'bolt',
    doorLock: 'lock',
  }
  const valveRooms = $derived(
    map.rooms
      .filter((r) => r.stations.some((s) => s.kind === 'valve'))
      .map((r) => tx.room(r.id))
      .join(` ${tx.t('ui.and')} `),
  )

  function title(prank: PrankType): string {
    if (prank === 'breakdown')
      return tx.tf(big ? 'alarm.breakdown.table' : 'alarm.breakdown.title', { rooms: valveRooms })
    return tx.t(prank === 'blackout' ? 'alarm.blackout.title' : 'alarm.doorLock.title')
  }
  function text(prank: PrankType): string {
    if (prank === 'breakdown') return tx.t('alarm.breakdown.text')
    return tx.t(prank === 'blackout' ? 'alarm.blackout.text' : 'alarm.doorLock.text')
  }
</script>

<div class="alarms" class:big aria-live="assertive">
  {#each alarms as alarm (alarm.prank)}
    <div class="alarm {alarm.prank}" role="alert">
      <div class="words">
        <strong class="title">
          <Icon name={ICON[alarm.prank]} size={big ? 34 : 22} />
          {title(alarm.prank)}
        </strong>
        <span class="text">{text(alarm.prank)}</span>
      </div>
      <span
        class="count"
        role="timer"
        aria-label={tx.tf('ui.timeLeft', { time: clockText(alarm.endsAt - now) })}
      >
        <span aria-hidden="true">{clockText(alarm.endsAt - now)}</span>
      </span>
    </div>
  {/each}
</div>

<style>
  .alarm {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    padding: 12px 16px;
    border: 3px solid transparent;
    border-radius: var(--radius);
    color: var(--ink);
  }
  .breakdown {
    background: var(--alarm);
  }
  .blackout {
    background: var(--yellow);
    border-color: var(--ink);
    border-style: dashed;
  }
  .doorLock {
    background: #aab3f0;
  }
  .words {
    display: flex;
    flex-direction: column;
  }
  .title {
    font-family: var(--font-title);
    font-size: 1.25rem;
    line-height: 1.15;
  }
  .text {
    margin-top: 2px;
    font-weight: 800;
  }
  .count {
    margin-left: 12px;
    font-family: var(--font-title);
    font-size: 2.2rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .big .alarm {
    padding: 20px 28px;
  }
  .big .title {
    font-size: 2.2rem;
  }
  .big .text {
    font-size: 1.3rem;
  }
  .big .count {
    font-size: 4rem;
  }
</style>
