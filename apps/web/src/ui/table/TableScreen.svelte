<script lang="ts">
  // Mesa (TV opcional; mockups 03 e 04): SÓ a TableView pública. Nunca mostra posições,
  // papéis (antes do fim) nem tarefas. Texto legível a 3 m na base 1280 × 720.
  import { gameData } from '@who-made-the-mess/content'
  import type { TableView } from '@who-made-the-mess/engine'
  import type { Connection } from '../../game/connection.svelte.ts'
  import { partyClockText, partyRemaining, type Text } from '../../game/text.ts'
  import AlarmBanner from '../pieces/AlarmBanner.svelte'
  import GameOverCard from '../pieces/GameOverCard.svelte'
  import HouseBar from '../pieces/HouseBar.svelte'
  import NoticeFeed from '../pieces/NoticeFeed.svelte'
  import Roster from '../pieces/Roster.svelte'
  import Stage from '../pieces/Stage.svelte'
  import TableMeeting from './TableMeeting.svelte'
  import symbol from '../../lib/symbol-nobg.svg'

  interface Props {
    conn: Connection
    tx: Text
    /** Código da sala (6 caracteres), quando houver servidor. */
    code?: string | null
  }
  let { conn, tx, code = null }: Props = $props()

  const update = $derived(conn.update)
  const view = $derived(update && update.view.kind === 'table' ? (update.view as TableView) : null)
  const now = $derived(conn.now())
</script>

<Stage label={tx.t('table.label')}>
  {#if !view}
    <div class="wait"><p>{tx.t('ui.waiting')}</p></div>
  {:else if view.result}
    <div class="over">
      <header class="brand">
        <img src={symbol} alt="" width="56" height="56" />
        <span class="app">{tx.t('appName')}</span>
      </header>
      <GameOverCard {view} {tx} big />
      {#if code}<p class="again">{tx.t('table.playAgain')}</p>{/if}
    </div>
  {:else if view.meeting}
    <TableMeeting {view} meeting={view.meeting} {now} {tx} />
  {:else}
    <div class="game">
      <aside class="left">
        <header class="brand">
          <img src={symbol} alt="" width="48" height="48" />
          <span class="app">{tx.t('appName')}</span>
          {#if code}<span class="code" aria-label={tx.tf('table.codeLabel', { code })}>
              {code}
            </span>{/if}
        </header>
        <HouseBar {view} {tx} variant="card" big />
        <section class="clock card">
          <p class="muted">{tx.t('table.partyIn')}</p>
          <p class="big" role="timer">{partyClockText(partyRemaining(view, now))}</p>
        </section>
        <p class="card info">{tx.t('table.noPositions')}</p>
      </aside>
      <main class="mid">
        <AlarmBanner alarms={view.alarms} {now} {tx} map={gameData.map} big />
        <Roster {view} {tx} big status />
      </main>
      <aside class="right">
        <NoticeFeed {view} {tx} big limit={7} />
      </aside>
    </div>
  {/if}
</Stage>

<style>
  .wait {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    font-size: 2rem;
  }
  .game {
    display: flex;
    height: 100%;
    padding: 28px;
  }
  .left {
    width: 340px;
    margin-right: 20px;
  }
  .mid {
    flex: 1;
    margin-right: 20px;
  }
  .right {
    width: 300px;
  }
  .right :global(.feed) {
    height: 100%;
  }
  .brand {
    display: flex;
    align-items: center;
    margin-bottom: 16px;
  }
  .app {
    margin-left: 10px;
    color: var(--yellow);
    font-family: var(--font-title);
    font-size: 1.7rem;
    font-weight: 700;
  }
  .code {
    margin-left: auto;
    color: var(--text-3);
    font-family: var(--font-title);
    font-size: 1.5rem;
    letter-spacing: 0.15em;
  }
  .left :global(.house) {
    margin-bottom: 16px;
  }
  .clock {
    margin-bottom: 16px;
  }
  .clock p {
    margin: 0;
  }
  .clock .muted {
    font-size: 1.4rem;
  }
  .big {
    font-family: var(--font-title);
    font-size: 4.4rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }
  .info {
    margin: 0;
    font-size: 1.35rem;
  }
  .over {
    height: 100%;
    padding: 28px 40px;
    overflow: hidden;
  }
  .again {
    margin: 10px 0 0;
    color: var(--accent-2);
    font-size: 1.25rem;
    font-weight: 800;
    text-align: center;
  }
</style>
