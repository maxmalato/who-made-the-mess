<script lang="ts">
  // Aba Sala (mockups 07, 09 e 12): a sala atual, quem está nela, estações, portas e
  // habilidades. Mostra só o que a visão traz (no Apagão, Moradores veem "Alguém").
  import { ROOM_IDS, gameData } from '@who-made-the-mess/content'
  import type { SeatView } from '@who-made-the-mess/engine'
  import type { Connection } from '../../game/connection.svelte.ts'
  import { clockText, eventText, nameOf, secondsLeft, type Text } from '../../game/text.ts'
  import Badge from '../pieces/Badge.svelte'
  import HouseBar from '../pieces/HouseBar.svelte'
  import Icon from '../pieces/Icon.svelte'
  import StationCard from './StationCard.svelte'
  import TricksterPanel from './TricksterPanel.svelte'

  interface Props {
    view: SeatView
    now: number
    tx: Text
    conn: Connection
    onpeek: () => void
  }
  let { view, now, tx, conn, onpeek }: Props = $props()

  const act = (a: Parameters<Connection['act']>[0]): void => conn.act(a)
  const me = $derived(view.me)
  const trickster = $derived(me.side === 'trickster' && me.alive)
  const lockAlarm = $derived(view.alarms.find((a) => a.prank === 'doorLock') ?? null)
  const peekCd = $derived(secondsLeft(view.cooldowns.peek ?? 0, now))
  const walkS = gameData.rules.walkMs / 1000
  const seen = $derived(
    conn.log
      .map((entry) => ({ id: entry.id, text: eventText(tx, view, entry.event) }))
      .filter((x) => x.text !== null)
      .slice(0, 6),
  )
  const walking = $derived(me.movingTo)
  const walkPct = $derived(
    walking ? Math.min(100, 100 - (100 * (walking.arriveAt - now)) / gameData.rules.walkMs) : 0,
  )
</script>

{#if !trickster}
  <HouseBar {view} {tx} />
{/if}

{#if walking}
  <section class="walking card" aria-live="polite">
    <p class="muted">{tx.t('ui.walking')}</p>
    <h2>{tx.room(walking.room)}</h2>
    <div class="bar" aria-hidden="true"><div class="fill walk" style:width="{walkPct}%"></div></div>
    <p class="muted">{tx.tf('ui.seconds', { s: secondsLeft(walking.arriveAt, now) })}</p>
  </section>
{:else}
  <div class="room-head">
    <h2 class="room">{tx.room(view.room.id)}</h2>
    <span class="level {view.room.level}">
      {tx.levelPoints(view.room.level, gameData.rules.points[view.room.level])}
    </span>
  </div>

  <div class="people" aria-live="polite">
    <span class="with">{tx.t('ui.withYou')}</span>
    {#if view.room.people.length === 0}
      <span class="muted">{tx.t('ui.onlyYou')}</span>
    {:else}
      {#each view.room.people as person, i (i)}
        {#if person.kind === 'person'}
          <span class="pill chip">
            <Badge badge={person.badge} name={person.nickname} size={30} />
            {person.nickname}{#if person.working}<span class="sr-only">
                , {tx.t('ui.working')}
              </span><Icon name="star" size={16} />{/if}
          </span>
        {:else}
          <span class="pill chip someone">
            <span class="q" aria-hidden="true">?</span>
            {tx.t('ui.someone')}
          </span>
        {/if}
      {/each}
    {/if}
  </div>
  {#if view.alarms.some((a) => a.prank === 'blackout') && me.side === 'resident'}
    <p class="dark">{tx.t('blackout.resident')}</p>
  {:else if view.alarms.some((a) => a.prank === 'blackout')}
    <p class="dark">{tx.t('blackout.trickster')}</p>
  {/if}

  {#if view.room.finding && me.alive}
    {@const victim = view.room.finding.victim}
    <section class="finding" aria-live="assertive">
      <p><strong>{tx.tf('ui.findingHere', { name: nameOf(view, victim) })}</strong></p>
      <p class="help">{tx.t('finding.help')}</p>
      <button
        class="btn btn-primary btn-block"
        onclick={() => act({ type: 'report-finding', victim })}
      >
        {tx.t('ui.reportFinding')}
      </button>
    </section>
  {/if}

  {#if trickster}
    <TricksterPanel {view} {now} {tx} {act} />
  {/if}

  {#if view.presenceBoard}
    <section class="board card" aria-live="polite">
      <h3 class="label">
        {tx.t('ui.presenceTitle')} · {tx.tf('ui.seconds', {
          s: secondsLeft(view.presenceBoard.until, now),
        })}
      </h3>
      <ul class="plain grid3">
        {#each ROOM_IDS as r (r)}
          <li><span>{tx.room(r)}</span> <strong>{view.presenceBoard.counts[r] ?? 0}</strong></li>
        {/each}
      </ul>
    </section>
  {/if}

  <h3 class="sr-only">{tx.t('ui.stations')}</h3>
  {#each view.room.stations as st (st.id)}
    <StationCard {st} {view} {now} {tx} {act} />
  {/each}

  <h3 class="sr-only">{tx.t('ui.doors')}</h3>
  <div class="doors">
    {#each view.room.doors as d (d.to)}
      <button
        class="btn door"
        class:locked={d.locked}
        disabled={d.locked}
        onclick={() => act({ type: 'move', to: d.to })}
      >
        <span class="go">{tx.tf('ui.goTo', { room: tx.room(d.to) })}</span>
        <span class="sub">
          {#if d.locked}
            <Icon name="lock" size={18} />
            {tx.t('ui.locked')}{#if lockAlarm}
              · {clockText(lockAlarm.endsAt - now)}{/if}
          {:else}
            {tx.tf('ui.seconds', { s: walkS })}
          {/if}
        </span>
      </button>
    {/each}
  </div>

  {#if me.special === 'watcher' && me.alive}
    <button class="btn btn-block peek" disabled={peekCd > 0} onclick={onpeek}>
      <Icon name="eye" />
      {peekCd > 0 ? tx.tf('peek.resting', { s: peekCd }) : tx.t('peek.ready')}
    </button>
  {/if}
{/if}

{#if !me.alive}
  <p class="shade-note">{tx.t('ui.shade')}</p>
{/if}

{#if trickster}
  <div class="house-mini"><HouseBar {view} {tx} /></div>
{/if}

<details class="seen">
  <summary>{tx.t('ui.log')}</summary>
  {#if seen.length === 0}
    <p class="muted">{tx.t('ui.nothingSeen')}</p>
  {:else}
    <ul class="plain">
      {#each seen as entry (entry.id)}<li>{entry.text}</li>{/each}
    </ul>
  {/if}
</details>

<style>
  .room-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    margin: 14px 0 6px;
  }
  .room {
    margin: 0 12px 0 0;
    font-size: 3rem;
  }
  .level {
    white-space: nowrap;
    padding: 4px 12px;
    border-radius: 999px;
    color: var(--ink);
    font-weight: 800;
  }
  .level.easy {
    background: var(--easy);
  }
  .level.medium {
    background: var(--medium);
  }
  .level.hard {
    background: var(--hard);
  }
  .people {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin-bottom: 14px;
  }
  .people > * {
    margin: 0 8px 8px 0;
  }
  .with {
    color: var(--text-2);
    font-weight: 800;
  }
  .chip {
    min-height: 44px;
  }
  .someone {
    border: 2px dashed var(--text-3);
  }
  .q {
    display: inline-block;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--panel-2);
    text-align: center;
  }
  .dark {
    margin: 0 0 12px;
    padding: 8px 12px;
    border-left: 5px solid var(--yellow);
    background: var(--panel);
  }
  .finding {
    margin-bottom: 12px;
    padding: 16px;
    border: 4px solid var(--pink);
    border-radius: 24px;
    background: #3b2147;
  }
  .finding p {
    margin: 0 0 8px;
  }
  .help {
    color: var(--text-2);
  }
  .grid3 {
    display: flex;
    flex-wrap: wrap;
  }
  .grid3 li {
    display: flex;
    justify-content: space-between;
    width: 50%;
    padding: 2px 10px 2px 0;
  }
  .board {
    margin-bottom: 12px;
    border: 3px solid var(--accent-2);
  }
  .board h3 {
    margin: 0 0 8px;
  }
  .doors {
    display: flex;
    flex-wrap: wrap;
    margin-right: -12px;
  }
  .door {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: calc(50% - 12px);
    min-height: 72px;
    margin: 0 12px 12px 0;
    border-color: var(--door);
    font-size: 1.05rem;
  }
  .door.locked {
    border-style: dashed;
    border-color: var(--alarm);
  }
  .sub {
    color: var(--text-3);
  }
  .peek {
    min-height: 64px;
    border-color: var(--accent-2);
    background: var(--accent-2);
    color: var(--ink);
    font-size: 1.2rem;
  }
  .peek:disabled {
    background: transparent;
    color: var(--text-3);
    border-style: dashed;
    opacity: 1;
  }
  .walking {
    margin-top: 14px;
    text-align: center;
  }
  .walking h2 {
    margin: 4px 0 12px;
    font-size: 2.6rem;
  }
  .walk {
    background: var(--door);
  }
  .shade-note {
    margin: 12px 0;
    padding: 10px 14px;
    border: 2px dashed var(--door);
    border-radius: 16px;
    color: var(--text-2);
  }
  .house-mini {
    margin-top: 14px;
  }
  .seen {
    margin-top: 14px;
    padding: 10px 14px;
    border-radius: 16px;
    background: var(--panel);
  }
  .seen summary {
    min-height: 32px;
    cursor: pointer;
    font-weight: 800;
  }
  .seen li {
    margin-top: 4px;
  }
</style>
