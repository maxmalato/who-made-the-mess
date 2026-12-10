<script lang="ts">
  // Reunião na mesa (mockup 04): quem chamou, tempo, chat (só leitura), votos enviados e o
  // resultado com os totais. Quem votou em quem nunca aparece aqui.
  import { gameData } from '@who-made-the-mess/content'
  import type { PublicMeeting, RoomId, TableView } from '@who-made-the-mess/engine'
  import { clockText, nameOf, type Text } from '../../game/text.ts'
  import ChatLog from '../pieces/ChatLog.svelte'
  import OutcomeCard from '../pieces/OutcomeCard.svelte'
  import Roster from '../pieces/Roster.svelte'
  import VoteBars from '../pieces/VoteBars.svelte'

  interface Props {
    view: TableView
    meeting: PublicMeeting
    now: number
    tx: Text
  }
  let { view, meeting, now, tx }: Props = $props()
  const PHASE_KEY = {
    opening: 'meeting.phase.opening',
    chat: 'meeting.phase.chat',
    vote: 'meeting.phase.vote',
    result: 'meeting.phase.result',
  } as const
  const title = $derived(
    meeting.reason === 'bell'
      ? tx.tf('ui.meetingBell', { name: nameOf(view, meeting.caller) })
      : tx.tf('ui.meetingFinding', {
          name: nameOf(view, meeting.caller),
          victim: nameOf(view, meeting.victim),
          inRoom: meeting.room ? tx.inRoom(meeting.room as RoomId) : '',
        }),
  )
  const left = $derived(Math.max(0, meeting.phaseEndsAt - now))
</script>

<div class="meeting">
  <header class="head">
    <div>
      <h1>{tx.t('ui.meeting')}: {title}</h1>
      <p class="sub">
        {#if meeting.phase === 'chat'}
          {tx.tf('meeting.chatThenVote', { s: gameData.rules.meeting.voteMs / 1000 })}
        {:else if meeting.phase === 'vote'}
          {tx.t('meeting.voteNow')}
        {:else if meeting.phase === 'result'}
          {tx.t('table.voteClosed')}
        {:else}
          {tx.t('table.toHall')}
        {/if}
      </p>
    </div>
    <div class="phase" class:hot={meeting.phase === 'vote'}>
      <span class="small">{tx.t(PHASE_KEY[meeting.phase])}</span>
      {#if meeting.phase !== 'result'}
        <span class="time" role="timer">{clockText(left)}</span>
      {/if}
    </div>
  </header>

  <div class="body">
    <section class="panel main">
      {#if meeting.phase === 'result' && meeting.tally}
        <VoteBars {view} tally={meeting.tally} {tx} big />
        <p class="note">{tx.t('table.votesPrivate')}</p>
      {:else if meeting.phase === 'vote'}
        <p class="huge">
          {tx.tf('meeting.votesSent', { n: meeting.votesCast, m: meeting.voters })}
        </p>
        <div class="bar big-bar" aria-hidden="true">
          <div
            class="fill"
            style:width="{meeting.voters ? (100 * meeting.votesCast) / meeting.voters : 0}%"
          ></div>
        </div>
        <p class="note">{tx.t('table.votesPrivate')}</p>
      {:else}
        <h2 class="label">{tx.t('ui.chatLog')}</h2>
        <div class="chat"><ChatLog {view} {tx} big /></div>
      {/if}
    </section>
    <section class="panel side" class:result={meeting.phase === 'result'}>
      {#if meeting.phase === 'result'}
        <OutcomeCard {view} {meeting} {now} {tx} big />
      {:else}
        <Roster {view} {tx} />
      {/if}
    </section>
  </div>
</div>

<style>
  .meeting {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 28px 36px;
  }
  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 18px;
  }
  h1 {
    margin: 0;
    color: var(--yellow);
    font-size: 2.6rem;
  }
  .sub {
    margin: 6px 0 0;
    color: var(--text-2);
    font-size: 1.4rem;
  }
  .phase {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 200px;
    margin-left: 20px;
    padding: 10px 22px;
    border-radius: 22px;
    background: var(--panel);
  }
  .phase.hot {
    background: var(--alarm);
    color: var(--ink);
  }
  .small {
    font-size: 1.25rem;
    font-weight: 800;
  }
  .time {
    font-family: var(--font-title);
    font-size: 3rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .panel {
    min-height: 0;
    padding: 22px;
    border-radius: 28px;
    background: var(--panel);
  }
  .main {
    display: flex;
    flex: 1.4;
    flex-direction: column;
    margin-right: 20px;
  }
  .side {
    flex: 1;
    overflow: hidden;
  }
  .side.result {
    display: flex;
    align-items: center;
    justify-content: center;
    border: 4px solid var(--yellow);
    background: transparent;
  }
  .side :global(.roster li) {
    background: var(--panel-2);
  }
  .chat {
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  .chat :global(.chat) {
    height: 100%;
  }
  .huge {
    margin: 20px 0;
    font-family: var(--font-title);
    font-size: 3rem;
    font-weight: 800;
  }
  .big-bar {
    height: 30px;
  }
  .note {
    margin-top: auto;
    color: var(--text-2);
    font-size: 1.3rem;
  }
  h2 {
    margin: 0 0 12px;
    font-size: 1.8rem;
  }
</style>
