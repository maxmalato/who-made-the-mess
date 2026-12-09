<script lang="ts">
  // Vigia espiando (mockup 17): escolhe uma sala e vê quem está lá por alguns segundos.
  import { ROOM_IDS, gameData } from '@who-made-the-mess/content'
  import type { RoomId, SeatView } from '@who-made-the-mess/engine'
  import type { Connection } from '../../game/connection.svelte.ts'
  import { partyClockText, partyRemaining, secondsLeft, type Text } from '../../game/text.ts'
  import Badge from '../pieces/Badge.svelte'

  interface Props {
    view: SeatView
    now: number
    tx: Text
    conn: Connection
    onclose: () => void
  }
  let { view, now, tx, conn, onclose }: Props = $props()
  const peek = $derived(view.peek)
  const cd = $derived(secondsLeft(view.cooldowns.peek ?? 0, now))
  const viewS = gameData.rules.abilities.peek.viewMs / 1000
  const restS = gameData.rules.abilities.peek.cooldownMs / 1000

  function pick(room: RoomId): void {
    conn.act({ type: 'use-ability', ability: 'peek', room })
  }
</script>

<div class="peek-screen">
  <header class="head">
    <button class="btn" onclick={onclose}>{tx.t('ui.back')}</button>
    <h2>{tx.t('ui.peek')}</h2>
    <span class="pill clock">{partyClockText(partyRemaining(view, now))}</span>
  </header>
  <p class="intro">{tx.tf('peek.intro', { s: viewS })}</p>
  <div class="rooms">
    {#each ROOM_IDS as r (r)}
      {@const mine = r === view.me.room}
      {@const on = peek?.room === r}
      <button
        class="btn room"
        class:mine
        class:on
        disabled={mine || cd > 0 || !!peek}
        onclick={() => pick(r)}
      >
        {tx.room(r)}
        {#if mine}<small>{tx.t('ui.you')}</small>{:else if on}<small class="cyan">
            {tx.t('peek.peeking')}
          </small>{/if}
      </button>
    {/each}
  </div>
  {#if peek}
    <section class="result" aria-live="polite">
      <div class="rhead">
        <h3>{tx.tf('peek.now', { room: tx.room(peek.room) })}</h3>
        <span class="cyan big">{tx.tf('ui.seconds', { s: secondsLeft(peek.until, now) })}</span>
      </div>
      {#if peek.people.length === 0}
        <p>{tx.t('peek.empty')}</p>
      {:else}
        <p class="who">
          {#each peek.people as p, i (i)}
            {#if p.kind === 'person'}
              <span class="pill">
                <Badge badge={p.badge} name={p.nickname} size={30} />
                {p.nickname}
              </span>
            {:else}
              <span class="pill">? {tx.t('ui.someone')}</span>
            {/if}
          {/each}
        </p>
      {/if}
      <p class="muted">{tx.t('peek.noRoles')}</p>
    </section>
  {/if}
  <p class="rest">
    {cd > 0 ? tx.tf('peek.resting', { s: cd }) : tx.tf('peek.restNote', { s: restS })}
  </p>
</div>

<style>
  .peek-screen {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    padding: 16px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .head h2 {
    margin: 0;
    color: var(--yellow);
    font-size: 2rem;
  }
  .clock {
    padding: 8px 16px;
    color: var(--yellow);
    font-family: var(--font-title);
    font-size: 1.4rem;
  }
  .intro {
    color: var(--text-2);
  }
  .rooms {
    display: flex;
    flex-wrap: wrap;
    margin-right: -8px;
  }
  .room {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: calc(33.33% - 8px);
    min-height: 76px;
    margin: 0 8px 8px 0;
    padding: 4px;
    border-color: var(--border);
    font-size: 1rem;
  }
  .room.mine {
    border-style: dashed;
    opacity: 1;
    color: var(--text-3);
  }
  .room.on {
    border-color: var(--accent-2);
    background: var(--panel-2);
    opacity: 1;
  }
  .cyan {
    color: var(--accent-2);
  }
  .result {
    margin-top: 8px;
    padding: 16px;
    border: 3px solid var(--accent-2);
    border-radius: 24px;
    background: var(--panel);
  }
  .rhead {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .rhead h3 {
    margin: 0;
    font-size: 1.8rem;
  }
  .big {
    font-family: var(--font-title);
    font-size: 1.6rem;
    font-weight: 800;
  }
  .who .pill {
    margin: 0 8px 8px 0;
  }
  .rest {
    margin-top: auto;
    padding: 14px;
    border: 3px dashed var(--border);
    border-radius: 20px;
    color: var(--text-3);
    text-align: center;
  }
</style>
