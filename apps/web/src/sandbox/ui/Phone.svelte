<script lang="ts">
  // Celular do protótipo de sensação: só desenha a SeatView do próprio assento e envia ações.
  // Nunca calcula regra; quem decide é o motor (recusas aparecem como aviso).
  import { ROOM_IDS, gameData } from '@who-made-the-mess/content'
  import type { PrankType, SeatView, StationView } from '@who-made-the-mess/engine'
  import { untrack } from 'svelte'
  import { ticker, type Connection } from '../connection.svelte.ts'
  import { FakePuzzles } from '../fake-puzzle.ts'
  import { eventText, nameOf, noticeText, secondsLeft, type Text } from '../text.ts'
  import Badge from './Badge.svelte'
  import Meeting from './Meeting.svelte'
  import Result from './Result.svelte'
  import Status from './Status.svelte'

  interface Props {
    conn: Connection
    tx: Text
  }
  let { conn, tx }: Props = $props()

  const PRANKS: PrankType[] = ['blackout', 'doorLock', 'breakdown']
  const update = $derived(conn.update)
  const view = $derived(update && update.view.kind === 'seat' ? (update.view as SeatView) : null)
  const now = $derived(conn.now())
  let tab = $state<'room' | 'tasks' | 'house'>('room')
  let showRole = $state(false)
  let doorIndex = $state(0)
  let peekRoom = $state(ROOM_IDS[0])
  let hintNote = $state<string | null>(null)

  const puzzles = new FakePuzzles(gameData.rules.hints.waitMs, gameData.rules.hints.freeCount)
  const openStation = $derived(
    view?.me.activity?.kind === 'puzzle' ? view.me.activity.station : null,
  )
  $effect(() => {
    const station = openStation
    untrack(() => {
      puzzles.sync(station, conn.now())
      hintNote = null
    })
  })

  const openTask = $derived(view?.tasks.find((t) => t.station === openStation && !t.decoy) ?? null)
  const need = $derived(openTask && update ? update.options.solveMs[openTask.level] : 0)
  const progress = $derived(openStation ? puzzles.progress(now) : 0)
  const hintWait = $derived(openStation ? puzzles.waitingUntil(now) : null)
  const rejectText = $derived(
    conn.reject && ticker.real - conn.reject.real < 3000
      ? tx.tf('ui.rejected', { reason: tx.reject(conn.reject.reason) })
      : null,
  )
  const seen = $derived(
    view
      ? conn.log
          .map((entry) => ({ id: entry.id, text: eventText(tx, view, entry.event) }))
          .filter((x) => x.text !== null)
          .slice(0, 8)
      : [],
  )
  const myName = $derived(view ? nameOf(view, view.me.seat) : '')
  const myBadge = $derived(view?.roster.find((r) => r.seat === view.me.seat)?.badge ?? 0)

  function cd(until: number | null | undefined): number {
    return until === null || until === undefined ? 0 : secondsLeft(until, now)
  }

  function hint(): void {
    const until = puzzles.hint(now)
    hintNote = until === null ? tx.t('ui.hintFake') : null
  }

  function alarmOn(prank: PrankType): boolean {
    return !!view?.alarms.some((a) => a.prank === prank)
  }

  function repairAlarm(st: StationView): boolean {
    return st.kind === 'fuses' ? alarmOn('blackout') : alarmOn('breakdown')
  }
</script>

<div class="phone">
  {#if !view || !update}
    <p>{tx.t('ui.waiting')}</p>
  {:else}
    <div class="head">
      <Badge badge={myBadge} name={myName} />
      <strong>{myName}</strong>
      {#if update.bot}<span class="tag">bot</span>{/if}
      <button class="role" onclick={() => (showRole = !showRole)} aria-expanded={showRole}>
        {showRole ? tx.t('ui.hideRole') : tx.t('ui.showRole')}
      </button>
    </div>
    {#if showRole}
      <div class="secret {view.me.side}">
        <strong>{tx.tf('ui.youAre', { role: tx.side(view.me.side) })}</strong>
        {#if view.me.special}· {tx.special(view.me.special)}{/if}
        <br />{tx.t(view.me.side === 'trickster' ? 'role.trickster.goal' : 'role.resident.goal')}
        {#if view.me.partners.length > 0}
          <br />{tx.tf('ui.partners', {
            names: view.me.partners.map((p) => nameOf(view, p)).join(', '),
          })}
        {/if}
      </div>
    {/if}

    <Status {view} {now} {tx} />
    {#if rejectText}<p class="reject" role="alert">{rejectText}</p>{/if}

    {#if view.result}
      <Result {view} {tx} />
    {:else if view.meeting}
      <Meeting {view} {now} {tx} chatMode={update.options.chatMode} {conn} me={view.me} />
    {:else}
      <nav class="tabs" aria-label="{tx.t('ui.tabs')} · {myName}">
        <button aria-pressed={tab === 'room'} onclick={() => (tab = 'room')}>
          {tx.t('ui.tabRoom')}
        </button>
        <button aria-pressed={tab === 'tasks'} onclick={() => (tab = 'tasks')}>
          {tx.t('ui.tabTasks')}
        </button>
        <button aria-pressed={tab === 'house'} onclick={() => (tab = 'house')}>
          {tx.t('ui.tabHouse')}
        </button>
      </nav>

      {#if tab === 'room'}
        {#if !view.me.alive}<p class="shade">{tx.t('ui.shade')}</p>{/if}

        {#if view.me.movingTo}
          <p class="walking">
            {tx.tf('ui.walkingTo', { room: tx.room(view.me.movingTo.room) })}
            {tx.tf('ui.seconds', { s: secondsLeft(view.me.movingTo.arriveAt, now) })}
          </p>
        {:else}
          <h3>
            {tx.room(view.room.id)}
            <small>
              · {tx.levelPoints(view.room.level, gameData.rules.points[view.room.level])}
            </small>
          </h3>

          {#if openTask}
            <section class="puzzle">
              <strong>{tx.station(openTask.station)} · {tx.puzzle(openTask.puzzleType)}</strong>
              <p class="note">{tx.t('ui.fakePuzzle')}</p>
              <div class="bar">
                <div
                  class="fill"
                  style:width="{Math.min(100, (100 * progress) / Math.max(1, need))}%"
                ></div>
              </div>
              <div class="buttons">
                <button
                  class="primary"
                  disabled={progress < need}
                  onclick={() =>
                    conn.act({
                      type: 'puzzle-submit',
                      station: openTask.station,
                      finalState: 'solved',
                    })}
                >
                  {tx.t('ui.finish')}
                </button>
                <button disabled={hintWait !== null} onclick={hint}>{tx.t('ui.hint')}</button>
                <button onclick={() => conn.act({ type: 'leave-station' })}>
                  {tx.t('ui.leave')}
                </button>
              </div>
              {#if hintWait !== null}<p class="note">
                  {tx.tf('ui.hintWait', { s: secondsLeft(hintWait, now) })}
                </p>{/if}
              {#if hintNote}<p class="note">{hintNote}</p>{/if}
            </section>
          {/if}

          {#if view.room.finding && view.me.alive}
            <p class="finding">
              {tx.tf('ui.findingHere', { name: nameOf(view, view.room.finding.victim) })}
              <button
                class="primary"
                onclick={() =>
                  view.room.finding &&
                  conn.act({ type: 'report-finding', victim: view.room.finding.victim })}
              >
                {tx.t('ui.reportFinding')}
              </button>
            </p>
          {/if}

          <h4>{tx.t('ui.peopleHere')}</h4>
          {#if view.room.people.length === 0}
            <p class="note">{tx.t('ui.onlyYou')}</p>
          {:else}
            <ul class="people">
              {#each view.room.people as person, i (i)}
                <li>
                  {#if person.kind === 'person'}
                    <Badge badge={person.badge} name={person.nickname} size={22} />
                    {person.nickname}
                    {#if person.working}<small>({tx.t('ui.working')})</small>{/if}
                    {#if view.me.side === 'trickster' && view.me.alive && !view.me.partners.includes(person.seat)}
                      <button
                        class="danger"
                        disabled={cd(view.cooldowns.scare) > 0}
                        onclick={() => conn.act({ type: 'scare', target: person.seat })}
                      >
                        {tx.tf('ui.scare', { name: person.nickname })}
                        {#if cd(view.cooldowns.scare) > 0}({cd(view.cooldowns.scare)} s){/if}
                      </button>
                    {/if}
                  {:else}
                    <span class="someone">?</span> {tx.t('ui.someone')}
                  {/if}
                </li>
              {/each}
            </ul>
          {/if}

          {#if view.presenceBoard}
            <section class="board">
              <strong>{tx.t('ui.presenceTitle')}</strong>
              {tx.tf('ui.seconds', { s: secondsLeft(view.presenceBoard.until, now) })}
              <ul>
                {#each ROOM_IDS as r (r)}<li>
                    {tx.room(r)}: {view.presenceBoard.counts[r] ?? 0}
                  </li>{/each}
              </ul>
            </section>
          {/if}
          {#if view.peek}
            <section class="board">
              <strong>{tx.tf('ui.peeking', { room: tx.room(view.peek.room) })}</strong>
              {tx.tf('ui.seconds', { s: secondsLeft(view.peek.until, now) })}
              <p>
                {view.peek.people
                  .map((p) => (p.kind === 'person' ? p.nickname : tx.t('ui.someone')))
                  .join(', ') || '—'}
              </p>
            </section>
          {/if}

          <h4>{tx.t('ui.stations')}</h4>
          <ul class="stations">
            {#each view.room.stations as st (st.id)}
              {@const task = view.tasks.find((t) => t.station === st.id)}
              <li>
                <span>{tx.station(st.id)}</span>
                {#if st.kind === 'puzzle'}
                  {#if task && !task.decoy}
                    {#if task.done}
                      <em>✓ {tx.t('ui.done')}</em>
                    {:else if openStation !== st.id}
                      <button
                        class="primary"
                        onclick={() => conn.act({ type: 'open-station', station: st.id })}
                      >
                        {tx.t('ui.openTask')} ({tx.levelPoints(task.level, task.points)})
                      </button>
                    {/if}
                  {:else if task?.decoy}
                    {#if view.me.activity?.kind === 'decoy' && view.me.activity.station === st.id}
                      <em>{tx.t('ui.pretending')}</em>
                    {:else}
                      <button onclick={() => conn.act({ type: 'fake-task', station: st.id })}>
                        {tx.t('ui.fakeTask')}
                      </button>
                    {/if}
                  {/if}
                {:else if st.kind === 'fuses' || st.kind === 'valve'}
                  {#if view.me.activity?.kind === 'repair' && view.me.activity.station === st.id}
                    <em>{tx.t('ui.holding')}</em>
                    <button
                      onclick={() => conn.act({ type: 'repair', station: st.id, hold: false })}
                    >
                      {tx.t('ui.releaseRepair')}
                    </button>
                  {:else if repairAlarm(st)}
                    <button
                      class="primary"
                      onclick={() => conn.act({ type: 'repair', station: st.id, hold: true })}
                    >
                      {tx.t('ui.holdRepair')}
                    </button>
                  {/if}
                {:else if st.kind === 'presenceBoard'}
                  <button
                    disabled={cd(view.cooldowns.presenceBoard) > 0}
                    onclick={() => conn.act({ type: 'use-presence-board' })}
                  >
                    {tx.t('ui.presenceBoard')}
                    {#if cd(view.cooldowns.presenceBoard) > 0}({cd(view.cooldowns.presenceBoard)} s){/if}
                  </button>
                {:else if st.kind === 'bell'}
                  <button
                    class="primary"
                    disabled={view.me.bellUsesLeft === 0}
                    onclick={() => conn.act({ type: 'ring-bell' })}
                  >
                    🔔 {tx.t('ui.ringBell')} ({view.me.bellUsesLeft})
                  </button>
                {/if}
              </li>
            {/each}
          </ul>

          <h4>{tx.t('ui.doors')}</h4>
          <div class="buttons">
            {#each view.room.doors as d (d.to)}
              <button disabled={d.locked} onclick={() => conn.act({ type: 'move', to: d.to })}>
                {tx.tf('ui.goTo', { room: tx.room(d.to) })}
                {#if d.locked}🔒 {tx.t('ui.locked')}{/if}
              </button>
            {/each}
            {#if view.room.secretPassage}
              <button
                class="secret-btn"
                disabled={cd(view.cooldowns.secretPassage) > 0}
                onclick={() =>
                  view.room.secretPassage &&
                  conn.act({ type: 'secret-passage', to: view.room.secretPassage })}
              >
                {tx.tf('ui.secretPassage', { room: tx.room(view.room.secretPassage) })}
                {#if cd(view.cooldowns.secretPassage) > 0}({cd(view.cooldowns.secretPassage)} s){/if}
              </button>
            {/if}
          </div>
        {/if}

        {#if view.me.side === 'trickster' && view.me.alive && view.cooldowns.prank}
          {@const prankCds = view.cooldowns.prank}
          <h4>{tx.t('ui.pranks')}</h4>
          <div class="buttons">
            {#each PRANKS as prank (prank)}
              <button
                class="danger"
                disabled={cd(prankCds[prank]) > 0 || alarmOn(prank)}
                onclick={() => {
                  const door = gameData.map.doors[doorIndex]
                  conn.act(
                    prank === 'doorLock' && door
                      ? { type: 'prank', prank, door }
                      : { type: 'prank', prank },
                  )
                }}
              >
                {tx.prank(prank)}
                {#if cd(prankCds[prank]) > 0}({cd(prankCds[prank])} s){/if}
              </button>
            {/each}
          </div>
          <label>
            {tx.t('ui.chooseDoor')}
            <select bind:value={doorIndex}>
              {#each gameData.map.doors as d, i (i)}
                <option value={i}>{tx.room(d[0])} ↔ {tx.room(d[1])}</option>
              {/each}
            </select>
          </label>
        {/if}

        {#if view.me.special === 'watcher' && view.me.alive}
          <h4>{tx.special('watcher')}</h4>
          <div class="buttons">
            <select bind:value={peekRoom} aria-label={tx.t('ui.peek')}>
              {#each ROOM_IDS as r (r)}<option value={r}>{tx.room(r)}</option>{/each}
            </select>
            <button
              disabled={cd(view.cooldowns.peek) > 0}
              onclick={() => conn.act({ type: 'use-ability', ability: 'peek', room: peekRoom })}
            >
              {tx.t('ui.peek')}
              {#if cd(view.cooldowns.peek) > 0}({cd(view.cooldowns.peek)} s){/if}
            </button>
          </div>
        {/if}

        <h4>{tx.t('ui.log')}</h4>
        <ul class="log" aria-live="polite">
          {#each seen as entry (entry.id)}<li>{entry.text}</li>{/each}
        </ul>
      {:else if tab === 'tasks'}
        <h3>{tx.t('ui.myTasks')}</h3>
        {#if view.me.side === 'trickster'}<p class="note">{tx.t('ui.decoyNote')}</p>{/if}
        <ul class="tasks">
          {#each view.tasks as task (task.station)}
            <li class:done={task.done}>
              {task.done ? '✓' : '○'}
              <strong>{tx.station(task.station)}</strong>
              · {tx.room(task.room)} · {tx.levelPoints(task.level, task.points)}
              {#if !task.decoy}· {tx.puzzle(task.puzzleType)}{/if}
            </li>
          {/each}
        </ul>
      {:else}
        <p>
          {tx.tf('ui.tricksterCount', { n: view.tricksterCount })}
          {#if view.tricksterRemaining !== null}· {tx.tf('ui.tricksterRemaining', {
              n: view.tricksterRemaining,
            })}{/if}
        </p>
        <h4>{tx.t('ui.roster')}</h4>
        <ul class="people">
          {#each view.roster as r (r.seat)}
            <li class:out={r.status === 'eliminated'}>
              <Badge badge={r.badge} name={r.nickname} size={22} />
              {r.nickname}
              {#if r.status === 'eliminated'}<small>({tx.t('ui.eliminated')})</small>{/if}
            </li>
          {/each}
        </ul>
        <h4>{tx.t('ui.notices')}</h4>
        {#if view.notices.length === 0}
          <p class="note">{tx.t('ui.noNotices')}</p>
        {:else}
          <ul class="log">
            {#each [...view.notices].reverse() as n (n.id)}<li>{noticeText(tx, view, n)}</li>{/each}
          </ul>
        {/if}
      {/if}
    {/if}
  {/if}
</div>

<style>
  .phone {
    background: #1e2347;
    border: 2px solid #3a4180;
    border-radius: 16px;
    padding: 10px;
    width: 100%;
    max-width: 420px;
  }
  .head {
    display: flex;
    align-items: center;
  }
  .head > * + * {
    margin-left: 6px;
  }
  .role {
    margin-left: auto;
  }
  .tag {
    background: #3a4180;
    border-radius: 4px;
    padding: 0 6px;
    font-size: 0.8em;
  }
  .secret {
    margin: 6px 0;
    padding: 6px;
    border-radius: 6px;
    border: 2px dashed #b9c0ee;
  }
  .secret.trickster {
    border-color: #ff6b9a;
  }
  .reject {
    background: #4a3a10;
    border-left: 4px solid #ffc857;
    padding: 4px 8px;
  }
  .tabs {
    display: flex;
    margin: 6px 0;
  }
  .tabs button {
    flex: 1;
  }
  .tabs button + button {
    margin-left: 4px;
  }
  .tabs button[aria-pressed='true'] {
    background: #ffc857;
    color: #161a33;
  }
  h3 {
    margin: 8px 0 4px;
  }
  h4 {
    margin: 10px 0 4px;
    color: #b9c0ee;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .people li,
  .stations li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin-bottom: 4px;
  }
  .people li > *,
  .stations li > * {
    margin-right: 6px;
  }
  .out {
    text-decoration: line-through;
    opacity: 0.7;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
  }
  .buttons > * {
    margin: 0 6px 6px 0;
  }
  .puzzle,
  .board,
  .finding {
    border: 2px solid #5ec8ff;
    border-radius: 8px;
    padding: 6px;
    margin: 6px 0;
  }
  .finding {
    border-color: #ff6b9a;
  }
  .bar {
    height: 14px;
    background: #2a2f55;
    border-radius: 7px;
    overflow: hidden;
    margin: 6px 0;
  }
  .fill {
    height: 100%;
    background: #5ec8ff;
  }
  .note {
    color: #b9c0ee;
    font-size: 0.9em;
  }
  .shade {
    border: 2px dashed #b9c0ee;
    padding: 6px;
    border-radius: 6px;
  }
  .walking {
    font-size: 1.2em;
    padding: 20px 0;
  }
  .someone {
    display: inline-block;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 2px dashed #b9c0ee;
    text-align: center;
  }
  .log li {
    font-size: 0.9em;
    margin-bottom: 2px;
  }
  .done {
    opacity: 0.7;
  }
</style>
