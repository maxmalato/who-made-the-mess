<script lang="ts">
  // Painel do Traquinas (mockup 09): colega, susto a sós, travessuras e passagem secreta.
  // A escolha de quem pode levar susto é só da tela; quem confere é o motor.
  import { gameData } from '@who-made-the-mess/content'
  import type { Action, Door, PrankType, SeatView } from '@who-made-the-mess/engine'
  import { badgeOf, clockText, nameOf, secondsLeft, type Text } from '../../game/text.ts'
  import Badge from '../pieces/Badge.svelte'
  import Icon from '../pieces/Icon.svelte'

  interface Props {
    view: SeatView
    now: number
    tx: Text
    act: (a: Action) => void
  }
  let { view, now, tx, act }: Props = $props()

  const PRANKS: PrankType[] = ['blackout', 'doorLock', 'breakdown']
  let pickingDoor = $state(false)
  const me = $derived(view.me)
  const targets = $derived(
    view.room.people.flatMap((p) =>
      p.kind === 'person' && !me.partners.includes(p.seat) ? [p] : [],
    ),
  )
  const scareCd = $derived(secondsLeft(view.cooldowns.scare ?? 0, now))
  const passCd = $derived(secondsLeft(view.cooldowns.secretPassage ?? 0, now))
  const cd = (p: PrankType): number => secondsLeft(view.cooldowns.prank?.[p] ?? 0, now)
  const active = (p: PrankType): boolean => view.alarms.some((a) => a.prank === p)
  const scareRest = gameData.rules.scare.cooldownMs / 1000

  function prank(p: PrankType): void {
    if (p === 'doorLock') {
      pickingDoor = !pickingDoor
      return
    }
    act({ type: 'prank', prank: p })
  }
  function lock(door: Door): void {
    pickingDoor = false
    act({ type: 'prank', prank: 'doorLock', door })
  }
</script>

<section class="trick" aria-label={tx.side('trickster')}>
  {#if me.partners.length > 0}
    <p class="mates">
      {tx.t(me.partners.length === 1 ? 'role.partner' : 'role.partners')}
      {#each me.partners as p (p)}
        <span class="pill">
          <Badge badge={badgeOf(view, p)} name={nameOf(view, p)} size={28} />
          {nameOf(view, p)}
        </span>
      {/each}
    </p>
  {/if}

  {#if !me.movingTo}
    <div class="scare card">
      {#if targets.length === 0}
        <p class="muted">{tx.t('scare.nobody')}</p>
      {:else}
        {#each targets as t (t.seat)}
          <button
            class="btn btn-danger btn-block big"
            disabled={scareCd > 0}
            onclick={() => act({ type: 'scare', target: t.seat })}
          >
            {tx.tf('scare.button', { name: t.nickname })}
          </button>
        {/each}
        <p class="help">
          {scareCd > 0
            ? tx.tf('scare.resting', { time: clockText(scareCd * 1000) })
            : tx.tf('scare.ready', { s: scareRest })}
        </p>
      {/if}
    </div>
  {/if}

  <h3 class="pink">{tx.t('ui.pranks')}</h3>
  <div class="pranks">
    {#each PRANKS as p (p)}
      {@const wait = cd(p)}
      {@const on = active(p)}
      <button
        class="btn prank"
        class:ready={!on && wait === 0}
        disabled={on || wait > 0}
        aria-expanded={p === 'doorLock' ? pickingDoor : undefined}
        onclick={() => prank(p)}
      >
        <span class="pname">{tx.t(p === 'doorLock' ? 'prank.doorLock.action' : `prank.${p}`)}</span>
        <span class="pstate" class:ok={!on && wait === 0}>
          {on ? tx.t('prank.active') : wait > 0 ? clockText(wait * 1000) : tx.t('ui.ready')}
        </span>
      </button>
    {/each}
  </div>
  {#if pickingDoor}
    <div class="doors card" role="group" aria-label={tx.t('prank.chooseDoor')}>
      <p class="help">{tx.t('prank.chooseDoor')}</p>
      {#each gameData.map.doors as d (d.join('-'))}
        <button class="btn btn-block door" onclick={() => lock(d)}>
          <Icon name="lock" />
          {tx.room(d[0])} ↔ {tx.room(d[1])}
        </button>
      {/each}
    </div>
  {/if}

  {#if view.room.secretPassage && !me.movingTo}
    {@const to = view.room.secretPassage}
    <button
      class="btn btn-block passage"
      disabled={passCd > 0}
      onclick={() => act({ type: 'secret-passage', to })}
    >
      <span><Icon name="passage" /> {tx.tf('ui.secretPassage', { room: tx.room(to) })}</span>
      <span class="muted">
        {passCd > 0
          ? tx.tf('ui.restsFor', { s: passCd })
          : tx.tf('ui.seconds', { s: gameData.rules.secretPassageMs / 1000 })}
      </span>
    </button>
  {/if}
  <p class="help">{tx.t('trickster.note')}</p>
</section>

<style>
  .mates {
    margin: 0 0 12px;
    font-weight: 800;
  }
  .mates .pill {
    margin: 4px 6px 0 0;
  }
  .scare {
    margin-bottom: 12px;
  }
  .big {
    min-height: 64px;
    margin-bottom: 8px;
    font-family: var(--font-title);
    font-size: 1.35rem;
  }
  .help {
    margin: 8px 0 0;
    color: var(--text-2);
  }
  .pink {
    margin: 12px 0 8px;
    color: var(--pink);
  }
  .pranks {
    display: flex;
  }
  .prank {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 84px;
    padding: 6px;
    border-color: var(--border);
  }
  .prank + .prank {
    margin-left: 8px;
  }
  .prank.ready {
    border-color: var(--pink);
  }
  .prank:disabled {
    opacity: 1;
    color: var(--text-3);
  }
  .pstate.ok {
    color: var(--green);
  }
  .doors {
    margin-top: 10px;
  }
  .door {
    margin-top: 6px;
  }
  .passage {
    display: flex;
    justify-content: space-between;
    margin-top: 12px;
    border-color: var(--pink);
    border-style: dashed;
    background: transparent;
    text-align: left;
  }
</style>
