<script lang="ts">
  // Reunião no celular (mockups 10, 15 e 16): abertura, chat com tempo, votação e resultado.
  import { ROOM_IDS, gameData } from '@who-made-the-mess/content'
  import type { RoomId, SeatId, SeatView } from '@who-made-the-mess/engine'
  import type { Connection, RoomSettings } from '../../game/connection.svelte.ts'
  import { clockText, nameOf, type Text } from '../../game/text.ts'
  import Badge from '../pieces/Badge.svelte'
  import ChatLog from '../pieces/ChatLog.svelte'
  import OutcomeCard from '../pieces/OutcomeCard.svelte'
  import VoteBars from '../pieces/VoteBars.svelte'

  interface Props {
    view: SeatView
    now: number
    tx: Text
    conn: Connection
    settings: RoomSettings
  }
  let { view, now, tx, conn, settings }: Props = $props()

  const meeting = $derived(view.meeting)
  const me = $derived(view.me)
  const phrases = gameData.rules.chat.phrases
  const maxLength = gameData.rules.chat.maxLength
  let text = $state('')
  let picking = $state<{ id: string; args: string[] } | null>(null)
  let choice = $state<SeatId | 'skip' | null>(null)

  const left = $derived(meeting ? Math.max(0, meeting.phaseEndsAt - now) : 0)
  const total = $derived(
    meeting?.phase === 'chat'
      ? gameData.rules.meeting.chatMs
      : meeting?.phase === 'vote'
        ? gameData.rules.meeting.voteMs
        : 1,
  )
  const PHASE_KEY = {
    opening: 'meeting.phase.opening',
    chat: 'meeting.phase.chat',
    vote: 'meeting.phase.vote',
    result: 'meeting.phase.result',
  } as const
  const candidates = $derived(
    view.roster.filter((r) => r.status === 'inGame' && r.seat !== me.seat),
  )
  const canTalk = $derived(me.alive && !me.muted && settings.chatMode !== 'off')
  const isHost = $derived(settings.hostSeat === me.seat && me.alive)

  function send(): void {
    const value = text.trim()
    if (value === '') return
    conn.act({ type: 'chat', text: value })
    text = ''
  }

  function startPhrase(id: string): void {
    const def = phrases.find((p) => p.id === id)
    if (!def) return
    if (def.args.length === 0) {
      conn.act({ type: 'quick-phrase', phraseId: id, args: [] })
      return
    }
    picking = { id, args: [] }
  }

  function pickArg(value: string): void {
    if (!picking) return
    const def = phrases.find((p) => p.id === picking?.id)
    const args = [...picking.args, value]
    if (def && args.length >= def.args.length) {
      conn.act({ type: 'quick-phrase', phraseId: picking.id, args })
      picking = null
    } else {
      picking = { id: picking.id, args }
    }
  }

  const nextArgKind = $derived.by(() => {
    if (!picking) return null
    const def = phrases.find((p) => p.id === picking?.id)
    return def?.args[picking.args.length] ?? null
  })

  function caller(): string {
    if (!meeting) return ''
    return meeting.reason === 'bell'
      ? tx.tf('ui.meetingBell', { name: nameOf(view, meeting.caller) })
      : tx.tf('ui.meetingFinding', {
          name: nameOf(view, meeting.caller),
          victim: nameOf(view, meeting.victim),
          inRoom: meeting.room ? tx.inRoom(meeting.room as RoomId) : '',
        })
  }
</script>

{#if meeting}
  <div class="meeting">
    <header class="head">
      <div>
        <h2>{tx.t('ui.meeting')}</h2>
        <p class="phase">{tx.t(PHASE_KEY[meeting.phase])}</p>
      </div>
      {#if meeting.phase !== 'result'}
        <span class="pill timer" class:hot={meeting.phase === 'vote'} role="timer">
          {clockText(left)}
        </span>
      {/if}
    </header>
    {#if meeting.phase === 'chat' || meeting.phase === 'vote'}
      <div class="bar thin" aria-hidden="true">
        <div class="fill yellow" style:width="{100 - (100 * left) / total}%"></div>
      </div>
    {/if}
    <p class="intro" aria-live="polite">
      {caller()}
      {#if meeting.phase === 'chat'}
        {tx.tf('meeting.chatThenVote', { s: gameData.rules.meeting.voteMs / 1000 })}
      {:else if meeting.phase === 'vote'}
        {tx.t('meeting.voteNow')}
      {/if}
    </p>

    {#if meeting.phase === 'opening'}
      <div class="splash" aria-hidden="true">{tx.t('meeting.splash')}</div>
    {:else if meeting.phase === 'chat'}
      <div class="chatbox">
        <ChatLog
          {view}
          {tx}
          me={me.seat}
          onmute={isHost ? (seat) => conn.act({ type: 'mute', seat }) : null}
        />
      </div>
      <div class="compose">
        {#if !me.alive}
          <p class="note">{tx.t('ui.readOnly')}</p>
        {:else if settings.chatMode === 'off'}
          <p class="note">{tx.t('ui.chatOff')}</p>
        {:else if me.muted}
          <p class="note">{tx.t('reject.muted')}</p>
        {/if}
        {#if canTalk}
          {#if picking && nextArgKind}
            <div class="picker" role="group" aria-label={tx.phraseLabel(picking.id)}>
              <p class="muted">
                {tx.phraseLabel(picking.id)} · {tx.t(
                  nextArgKind === 'room' ? 'meeting.pickRoom' : 'meeting.pickPerson',
                )}
              </p>
              <div class="wrap">
                {#if nextArgKind === 'room'}
                  {#each ROOM_IDS as r (r)}
                    <button class="btn opt" onclick={() => pickArg(r)}>{tx.room(r)}</button>
                  {/each}
                {:else}
                  {#each candidates as r (r.seat)}
                    <button class="btn opt" onclick={() => pickArg(r.seat)}>
                      <Badge badge={r.badge} name={r.nickname} size={24} />
                      {r.nickname}
                    </button>
                  {/each}
                {/if}
                <button class="btn btn-ghost opt" onclick={() => (picking = null)}>
                  {tx.t('ui.cancel')}
                </button>
              </div>
            </div>
          {:else}
            <div class="wrap phrases">
              {#each phrases as p (p.id)}
                <button class="btn phrase" onclick={() => startPhrase(p.id)}>
                  {tx.phraseLabel(p.id)}
                </button>
              {/each}
            </div>
          {/if}
          {#if settings.chatMode === 'free'}
            <form
              class="write"
              onsubmit={(e) => {
                e.preventDefault()
                send()
              }}
            >
              <label class="field">
                <span class="sr-only">{tx.t('ui.chatPlaceholder')}</span>
                <input
                  bind:value={text}
                  maxlength={maxLength}
                  placeholder={tx.t('ui.chatPlaceholder')}
                  autocomplete="off"
                />
                <span class="count" aria-hidden="true">{text.length}/{maxLength}</span>
              </label>
              <button class="btn btn-primary send" type="submit" disabled={text.trim() === ''}>
                {tx.t('ui.send')}
              </button>
            </form>
          {:else if settings.chatMode === 'phrasesOnly'}
            <p class="note small">{tx.t('meeting.phrasesOnly')}</p>
          {/if}
        {/if}
      </div>
    {:else if meeting.phase === 'vote'}
      {#if !me.alive}
        <p class="note">{tx.t('meeting.shadeNoVote')}</p>
      {:else if me.myVote !== null}
        <p class="voted" aria-live="polite">
          {me.myVote === 'skip'
            ? tx.t('meeting.youSkipped')
            : tx.tf('meeting.youVotedFor', { name: nameOf(view, me.myVote) })}
        </p>
      {:else}
        <div class="votes" role="radiogroup" aria-label={tx.t('ui.vote')}>
          {#each candidates as r (r.seat)}
            <button
              class="btn cand"
              role="radio"
              aria-checked={choice === r.seat}
              onclick={() => (choice = r.seat)}
            >
              <Badge badge={r.badge} name={r.nickname} size={40} />
              <span class="cname">{r.nickname}</span>
              {#if choice === r.seat}<span class="mark">{tx.t('meeting.yourVote')}</span>{/if}
            </button>
          {/each}
          <button
            class="btn btn-ghost cand skip"
            role="radio"
            aria-checked={choice === 'skip'}
            onclick={() => (choice = 'skip')}
          >
            {tx.t('meeting.skipLong')}
          </button>
        </div>
      {/if}
      <div class="foot">
        <p class="muted center">
          {tx.tf('meeting.votesSent', { n: meeting.votesCast, m: meeting.voters })}
        </p>
        {#if me.alive && me.myVote === null}
          <button
            class="btn btn-primary btn-block"
            disabled={choice === null}
            onclick={() => choice !== null && conn.act({ type: 'vote', target: choice })}
          >
            {choice === null
              ? tx.t('meeting.chooseFirst')
              : choice === 'skip'
                ? tx.t('meeting.confirmSkip')
                : tx.tf('meeting.confirmVote', { name: nameOf(view, choice) })}
          </button>
        {/if}
      </div>
    {:else}
      <div class="result">
        <OutcomeCard {view} {meeting} {now} {tx} />
        {#if meeting.tally}
          <div class="space"><VoteBars {view} tally={meeting.tally} {tx} /></div>
        {/if}
        {#if me.myVote !== null}
          <p class="muted">
            {me.myVote === 'skip'
              ? tx.t('meeting.youSkipped')
              : tx.tf('meeting.youVotedFor', { name: nameOf(view, me.myVote) })}
          </p>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .meeting {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: 16px;
  }
  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
  }
  h2 {
    margin: 0;
    color: var(--yellow);
    font-size: 2.2rem;
  }
  .phase {
    margin: 0;
    color: var(--text-3);
    font-weight: 800;
  }
  .timer {
    padding: 8px 18px;
    color: var(--yellow);
    font-family: var(--font-title);
    font-size: 1.7rem;
    font-variant-numeric: tabular-nums;
  }
  .timer.hot {
    background: var(--alarm);
    color: var(--ink);
  }
  .thin {
    height: 10px;
    margin-top: 10px;
  }
  .yellow {
    background: var(--yellow);
  }
  .intro {
    margin: 10px 0;
    color: var(--text-2);
  }
  .splash {
    margin: auto;
    color: var(--yellow);
    font-family: var(--font-title);
    font-size: 3rem;
    font-weight: 800;
  }
  .chatbox {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }
  .compose {
    flex: none;
    padding-top: 8px;
  }
  .note {
    margin: 6px 0;
    padding: 10px 14px;
    border: 2px dashed var(--door);
    border-radius: 16px;
    color: var(--text-2);
  }
  .note.small {
    font-size: 0.9rem;
  }
  .wrap {
    display: flex;
    flex-wrap: wrap;
  }
  .phrase,
  .opt {
    margin: 0 8px 8px 0;
    border-radius: 999px;
    border-color: var(--door);
  }
  .write {
    display: flex;
    align-items: stretch;
  }
  .field {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
    min-height: 56px;
    padding: 0 14px;
    border: 3px solid var(--border);
    border-radius: 18px;
    background: var(--panel);
  }
  .field input {
    flex: 1;
    align-self: stretch;
    min-width: 0;
    min-height: 44px;
    border: 0;
    background: transparent;
    font-size: 1.05rem;
  }
  .field input:focus {
    outline: none;
  }
  .field:focus-within {
    outline: 3px solid var(--accent-2);
  }
  .count {
    margin-left: 6px;
    color: var(--text-3);
  }
  .send {
    flex: none;
    margin-left: 10px;
  }
  .votes {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .cand {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 60px;
    margin-bottom: 10px;
    border-color: var(--border);
    text-align: left;
  }
  .cand[aria-checked='true'] {
    border-color: var(--yellow);
    background: var(--panel-2);
  }
  .cname {
    flex: 1;
    margin-left: 14px;
    font-size: 1.3rem;
  }
  .mark {
    color: var(--yellow);
  }
  .skip {
    justify-content: center;
  }
  .voted {
    padding: 16px;
    border-radius: 20px;
    background: var(--panel);
    font-size: 1.2rem;
  }
  .foot {
    flex: none;
    margin-top: auto;
  }
  .center {
    text-align: center;
  }
  .result {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .space {
    margin: 12px 0;
  }
</style>
