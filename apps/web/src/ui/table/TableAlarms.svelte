<script lang="ts">
  // Travessuras na mesa (mockup 18): espaço de altura fixa acima do mapa, para o mapa nunca
  // pular de lugar. Sem travessura: aviso calmo. Uma: faixa grande com o que fazer e a contagem.
  // Duas ou três: uma linha baixa por travessura (título curto e contagem).
  // Texto + ícone + contagem, nunca só cor. Sem o local da porta trancada (é público).
  import type { MansionMap, PrankType, PublicAlarm } from '@who-made-the-mess/engine'
  import { clockText, type Text } from '../../game/text.ts'
  import { repairRooms } from '../../lib/house-map.ts'
  import Icon, { type IconName } from '../pieces/Icon.svelte'

  interface Props {
    alarms: PublicAlarm[]
    now: number
    tx: Text
    map: MansionMap
  }
  let { alarms, now, tx, map }: Props = $props()

  const ICON: Record<PrankType, IconName> = {
    breakdown: 'valve',
    blackout: 'bolt',
    doorLock: 'lock',
  }
  const and = $derived(` ${tx.t('ui.and')} `)
  const names = (p: PrankType): string =>
    repairRooms(map, p)
      .map((r) => tx.room(r))
      .join(and)
  const places = (p: PrankType): string =>
    repairRooms(map, p)
      .map((r) => tx.inRoom(r))
      .join(and)

  function bigTitle(p: PrankType): string {
    if (p === 'breakdown') return tx.t('alarm.breakdown.big')
    return tx.t(p === 'blackout' ? 'alarm.blackout.title' : 'alarm.doorLock.title')
  }
  function bigText(p: PrankType): string {
    if (p === 'breakdown') return tx.tf('alarm.breakdown.table', { places: places(p) })
    return tx.t(p === 'blackout' ? 'alarm.blackout.text' : 'alarm.doorLock.text')
  }
  function shortTitle(p: PrankType): string {
    if (p === 'breakdown') return tx.tf('alarm.breakdown.title', { rooms: names(p) })
    if (p === 'blackout') return tx.tf('alarm.blackout.short', { room: names(p) })
    return tx.t('alarm.doorLock.title')
  }
  const left = (a: PublicAlarm): string => clockText(a.endsAt - now)
</script>

<div class="alarms" aria-live="assertive">
  {#if alarms.length === 0}
    <p class="calm"><Icon name="check" size={30} />{tx.t('table.calm')}</p>
  {:else if alarms.length === 1}
    {@const a = alarms[0] as PublicAlarm}
    <div class="alarm one" role="alert">
      <div class="words">
        <strong class="title"><Icon name={ICON[a.prank]} size={34} />{bigTitle(a.prank)}</strong>
        <span class="text">{bigText(a.prank)}</span>
      </div>
      <span class="count" role="timer" aria-label={tx.tf('ui.timeLeft', { time: left(a) })}>
        <span aria-hidden="true">{left(a)}</span>
      </span>
    </div>
  {:else}
    {#each alarms as a (a.prank)}
      <div class="alarm row" role="alert">
        <strong class="title">
          <Icon name={ICON[a.prank]} size={28} /><span class="clip">{shortTitle(a.prank)}</span>
        </strong>
        <span class="count" role="timer" aria-label={tx.tf('ui.timeLeft', { time: left(a) })}>
          <span aria-hidden="true">{left(a)}</span>
        </span>
      </div>
    {/each}
  {/if}
</div>

<style>
  .alarms {
    height: 164px;
    margin-bottom: 12px;
  }
  .calm {
    display: flex;
    align-items: center;
    height: 100%;
    margin: 0;
    padding: 0 24px;
    border: 3px dashed var(--border);
    border-radius: var(--radius);
    color: var(--text-3);
    font-size: 24px;
    font-weight: 800;
  }
  .calm :global(.icon) {
    margin-right: 14px;
  }
  .one,
  .row {
    display: flex;
    align-items: center;
    border: 4px dashed var(--ink);
    background: var(--yellow);
    color: var(--ink);
  }
  .one {
    height: 100%;
    padding: 0 24px;
    border-radius: var(--radius);
  }
  .words {
    flex: 1;
    min-width: 0;
  }
  .title {
    display: flex;
    align-items: center;
    min-width: 0;
    font-family: var(--font-title);
    font-weight: 700;
    line-height: 1.1;
  }
  .title :global(.icon) {
    margin-right: 10px;
  }
  .one .title {
    font-size: 32px;
  }
  .text {
    display: block;
    margin-top: 6px;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.25;
  }
  .count {
    flex: none;
    margin-left: 14px;
    font-family: var(--font-title);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .one .count {
    font-size: 60px;
  }
  .row {
    height: 49px;
    margin-bottom: 8px;
    padding: 0 18px;
    border-width: 3px;
    border-radius: 14px;
  }
  .row .title {
    flex: 1;
    font-size: 24px;
  }
  .clip {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .row .count {
    font-size: 30px;
  }
</style>
