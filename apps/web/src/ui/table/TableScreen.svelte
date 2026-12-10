<script lang="ts">
  // Mesa (TV opcional; mockups 18 e 04): SÓ a TableView pública. Nunca mostra posições,
  // papéis (antes do fim) nem tarefas. Texto legível a 3 m na base 1280 × 720.
  // Partida: à esquerda a casa, o relógio e os avisos; no centro as travessuras (espaço fixo) e
  // o mapa da casa (sem pessoas); à direita quem está na partida.
  import { gameData } from '@who-made-the-mess/content'
  import type { TableView } from '@who-made-the-mess/engine'
  import type { Connection } from '../../game/connection.svelte.ts'
  import { partyClockText, partyRemaining, type Text } from '../../game/text.ts'
  import GameOverCard from '../pieces/GameOverCard.svelte'
  import HouseBar from '../pieces/HouseBar.svelte'
  import NoticeFeed from '../pieces/NoticeFeed.svelte'
  import SoundCues from '../pieces/SoundCues.svelte'
  import Stage from '../pieces/Stage.svelte'
  import TableAlarms from './TableAlarms.svelte'
  import TableMap from './TableMap.svelte'
  import TableMeeting from './TableMeeting.svelte'
  import TableRoster from './TableRoster.svelte'
  import symbol from '../../lib/symbol-nobg.svg'

  interface Props {
    conn: Connection
    tx: Text
    /** Código da sala (6 caracteres), quando houver servidor. */
    code?: string | null
    /** Sons dos eventos públicos (só na mesa de verdade; lib/sound.ts). */
    sound?: boolean
  }
  let { conn, tx, code = null, sound = false }: Props = $props()

  const update = $derived(conn.update)
  const view = $derived(update && update.view.kind === 'table' ? (update.view as TableView) : null)
  const now = $derived(conn.now())
</script>

{#if sound}<SoundCues {conn} />{/if}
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
          <img src={symbol} alt="" width="46" height="46" />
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
        <div class="notices"><NoticeFeed {view} {tx} big limit={5} /></div>
      </aside>
      <main class="mid">
        <TableAlarms alarms={view.alarms} {now} {tx} map={gameData.map} />
        <TableMap alarms={view.alarms} {tx} map={gameData.map} />
      </main>
      <aside class="right">
        <TableRoster {view} {tx} />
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
    display: flex;
    flex-direction: column;
    width: 300px;
    margin-right: 20px;
  }
  .mid {
    width: 504px;
    margin-right: 20px;
  }
  .right {
    width: 380px;
  }
  .brand {
    display: flex;
    align-items: center;
    min-height: 60px;
    margin-bottom: 12px;
  }
  .brand img {
    flex: none;
  }
  .app {
    margin-left: 8px;
    color: var(--yellow);
    font-family: var(--font-title);
    font-size: 24px;
    font-weight: 700;
    line-height: 1.05;
  }
  .game .app {
    width: 130px;
  }
  .over .app {
    margin-left: 10px;
    font-size: 1.7rem;
  }
  .code {
    margin-left: auto;
    color: var(--text-3);
    font-family: var(--font-title);
    font-size: 26px;
    letter-spacing: 0.14em;
  }
  .left :global(.house) {
    margin-bottom: 12px;
    padding: 14px 20px 16px;
  }
  .clock {
    margin-bottom: 12px;
    padding: 12px 20px 10px;
  }
  .clock p {
    margin: 0;
  }
  .clock .muted {
    font-size: 22px;
    font-weight: 700;
  }
  .big {
    font-family: var(--font-title);
    font-size: 60px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.05;
  }
  .notices {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .notices :global(.feed) {
    flex: 1;
    min-height: 0;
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
