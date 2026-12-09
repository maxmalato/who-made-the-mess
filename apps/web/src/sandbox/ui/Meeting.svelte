<script lang="ts">
  // Reunião: chat com tempo, votação e resultado. Na mesa é só leitura.
  import { ROOM_IDS, gameData } from '@who-made-the-mess/content'
  import type { ChatMode, PublicView, SeatView } from '@who-made-the-mess/engine'
  import type { Connection } from '../connection.svelte.ts'
  import { chatText, nameOf, secondsLeft, type Text } from '../text.ts'
  import Badge from './Badge.svelte'

  interface Props {
    view: PublicView
    now: number
    tx: Text
    chatMode: ChatMode
    conn?: Connection
    me?: SeatView['me']
  }
  let { view, now, tx, chatMode, conn, me }: Props = $props()

  const meeting = $derived(view.meeting)
  let text = $state('')
  let phraseId = $state(gameData.rules.chat.phrases[0]?.id ?? '')
  let args = $state<string[]>([])
  const phrase = $derived(gameData.rules.chat.phrases.find((p) => p.id === phraseId))
  const inGame = $derived(view.roster.filter((r) => r.status === 'inGame'))
  const canWrite = $derived(
    !!me && !!conn && me.alive && !me.muted && meeting?.phase === 'chat' && chatMode !== 'off',
  )

  function send(): void {
    if (!conn || text.trim() === '') return
    conn.act({ type: 'chat', text })
    text = ''
  }

  function sendPhrase(): void {
    if (!conn || !phrase) return
    const filled = phrase.args.map((kind, i) => args[i] ?? (kind === 'room' ? 'hall' : ''))
    conn.act({ type: 'quick-phrase', phraseId: phrase.id, args: filled })
  }
</script>

{#if meeting}
  <section class="meeting" aria-live="polite">
    <h3>{tx.t('ui.meeting')}</h3>
    <p>
      {#if meeting.reason === 'bell'}
        {tx.tf('ui.meetingBell', { name: nameOf(view, meeting.caller) })}
      {:else}
        {tx.tf('ui.meetingFinding', {
          name: nameOf(view, meeting.caller),
          victim: nameOf(view, meeting.victim),
          inRoom: meeting.room ? tx.inRoom(meeting.room) : '',
        })}
      {/if}
    </p>
    <p class="phase">
      <strong>{tx.t(`phase.${meeting.phase}`)}</strong> ·
      {tx.tf('ui.endsIn', { s: secondsLeft(meeting.phaseEndsAt, now) })}
    </p>

    <ol class="chat">
      {#each view.chat ?? [] as m (m.id)}
        {@const who = view.roster.find((r) => r.seat === m.from)}
        <li>
          <Badge badge={who?.badge ?? 0} name={who?.nickname ?? '?'} size={20} />
          <strong>{who?.nickname}:</strong>
          {chatText(tx, view, m)}
          {#if conn && me?.seat === 's1' && m.from !== me.seat}
            <button class="mini" onclick={() => conn.act({ type: 'mute', seat: m.from })}>
              {tx.t('ui.mute')}
            </button>
          {/if}
        </li>
      {/each}
    </ol>

    {#if me && meeting.phase === 'chat'}
      {#if !me.alive}
        <p class="note">{tx.t('ui.readOnly')}</p>
      {:else if chatMode === 'off'}
        <p class="note">{tx.t('ui.chatOff')}</p>
      {:else if canWrite}
        {#if chatMode === 'free'}
          <form
            onsubmit={(e) => {
              e.preventDefault()
              send()
            }}
          >
            <input
              bind:value={text}
              maxlength={gameData.rules.chat.maxLength}
              placeholder={tx.t('ui.chatPlaceholder')}
              aria-label={tx.t('ui.chatPlaceholder')}
            />
            <button type="submit">{tx.t('ui.send')}</button>
          </form>
        {/if}
        <div class="phrases">
          <label>
            {tx.t('ui.phrases')}
            <select bind:value={phraseId} onchange={() => (args = [])}>
              {#each gameData.rules.chat.phrases as p (p.id)}
                <option value={p.id}>{tx.phraseLabel(p.id)}</option>
              {/each}
            </select>
          </label>
          {#each phrase?.args ?? [] as kind, i (i)}
            <select bind:value={args[i]} aria-label={kind}>
              {#if kind === 'room'}
                {#each ROOM_IDS as r (r)}<option value={r}>{tx.room(r)}</option>{/each}
              {:else}
                {#each inGame as r (r.seat)}<option value={r.seat}>{r.nickname}</option>{/each}
              {/if}
            </select>
          {/each}
          <button onclick={sendPhrase}>{tx.t('ui.send')}</button>
        </div>
      {/if}
    {/if}

    {#if meeting.phase === 'vote'}
      <p>{tx.tf('ui.votes', { cast: meeting.votesCast, total: meeting.voters })}</p>
      {#if me && conn && me.alive}
        {#if me.myVote === null}
          <div class="votes">
            {#each inGame.filter((r) => r.seat !== me.seat) as r (r.seat)}
              <button onclick={() => conn.act({ type: 'vote', target: r.seat })}>
                <Badge badge={r.badge} name={r.nickname} size={20} />
                {r.nickname}
              </button>
            {/each}
            <button onclick={() => conn.act({ type: 'vote', target: 'skip' })}>
              {tx.t('ui.skip')}
            </button>
          </div>
        {:else}
          <p class="note">{tx.t('ui.youVoted')}</p>
        {/if}
      {/if}
    {/if}

    {#if meeting.outcome && meeting.tally}
      <ul class="tally">
        {#each Object.entries(meeting.tally.bySeat) as [seat, n] (seat)}
          <li>{nameOf(view, seat)}: {n}</li>
        {/each}
        <li>{tx.t('ui.skip')}: {meeting.tally.skip}</li>
      </ul>
      <p class="outcome">
        {#if meeting.outcome.eliminated === null}
          {tx.t('ui.nobodyOut')}
        {:else}
          {tx.tf('ui.votedOut', { name: nameOf(view, meeting.outcome.eliminated) })}
          {#if meeting.outcome.revealed}
            {tx.t(meeting.outcome.revealed === 'trickster' ? 'ui.wasTrickster' : 'ui.wasResident')}
          {/if}
        {/if}
      </p>
    {/if}
  </section>
{/if}

<style>
  .meeting {
    border: 2px solid #ffc857;
    border-radius: 8px;
    padding: 8px;
  }
  h3 {
    margin: 0 0 4px;
  }
  .chat {
    list-style: none;
    padding: 0;
    margin: 8px 0;
    max-height: 220px;
    overflow-y: auto;
  }
  .chat li {
    margin-bottom: 4px;
  }
  .note {
    color: #b9c0ee;
  }
  .phrases,
  form,
  .votes {
    display: flex;
    flex-wrap: wrap;
    margin-top: 6px;
  }
  .phrases > *,
  form > *,
  .votes > * {
    margin: 0 6px 6px 0;
  }
  input {
    flex: 1;
    min-width: 0;
  }
  .outcome {
    font-weight: 700;
    font-size: 1.1em;
  }
  .mini {
    min-height: 28px;
    padding: 0 6px;
    font-size: 0.8em;
  }
</style>
