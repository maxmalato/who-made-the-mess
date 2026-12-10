<script lang="ts">
  // Uma estação da sala: tarefa (puzzle), tarefa de fachada, sino, quadro de presença,
  // fusíveis ou válvula. Mostra nível e pontos da sala ("Médio · 2 pontos"); nada de regra aqui.
  import { gameData } from '@who-made-the-mess/content'
  import type { Action, SeatView, StationView } from '@who-made-the-mess/engine'
  import { secondsLeft, type Text } from '../../game/text.ts'
  import { repairRooms } from '../../lib/house-map.ts'
  import HoldButton from '../pieces/HoldButton.svelte'
  import Icon from '../pieces/Icon.svelte'

  interface Props {
    st: StationView
    view: SeatView
    now: number
    tx: Text
    act: (a: Action) => void
  }
  let { st, view, now, tx, act }: Props = $props()

  const me = $derived(view.me)
  const task = $derived(view.tasks.find((t) => t.station === st.id))
  const activity = $derived(me.activity)
  const alarmOn = (p: 'blackout' | 'breakdown'): boolean => view.alarms.some((a) => a.prank === p)
  const name = $derived(tx.station(st.id))
  // Tempo de segurar só para o texto de ajuda; o progresso de verdade vem do motor (`repair`).
  const holdMs = $derived(
    (st.kind === 'fuses' ? gameData.rules.repair.fusesHoldMs : gameData.rules.repair.valveHoldMs) *
      (me.special === 'caretaker' ? gameData.rules.abilities.quickHands.repairFactor : 1),
  )
  const repair = $derived(view.repair?.station === st.id ? view.repair : null)
  const holding = $derived(repair !== null)
  const counting = $derived(repair && !repair.waiting ? repair : null)
  const heldFor = $derived(counting ? Math.max(0, now - counting.startedAt) : 0)
  const progress = $derived(
    counting ? Math.min(1, heldFor / Math.max(1, counting.doneAt - counting.startedAt)) : null,
  )
  /** Válvula: a outra sala do conserto (pública), para "esperando alguém na Garagem". */
  const otherValve = $derived(
    repairRooms(gameData.map, 'breakdown').find((r) => r !== view.room.id) ?? null,
  )
  const pretending = $derived(activity?.kind === 'decoy' && activity.station === st.id)
  const boardCd = $derived(secondsLeft(view.cooldowns.presenceBoard, now))
</script>

{#if st.kind === 'puzzle'}
  {#if task && !task.decoy && task.done}
    <div class="station done">
      <span class="title">{name} · {tx.puzzle(task.puzzleType)}</span>
      <span class="state ok"><Icon name="check" /> {tx.t('ui.done')} +{task.points}</span>
    </div>
  {:else if task && !task.decoy}
    <button class="station mine" onclick={() => act({ type: 'open-station', station: st.id })}>
      <span class="title">{name} · {tx.puzzle(task.puzzleType)}</span>
      <span class="state">{tx.levelPoints(st.level, task.points)}</span>
    </button>
  {:else if task?.decoy && me.alive}
    {#if task.done}
      <div class="station done">
        <span class="title">{tx.tf('decoy.label', { name })}</span>
        <span class="state ok"><Icon name="check" /> {tx.t('decoy.done')}</span>
      </div>
    {:else if pretending && activity?.kind === 'decoy'}
      <div class="station decoy busy" aria-live="polite">
        <span class="title">{tx.t('ui.pretending')}</span>
        <span class="state">{tx.tf('ui.seconds', { s: secondsLeft(activity.until, now) })}</span>
      </div>
    {:else}
      <button class="station decoy" onclick={() => act({ type: 'fake-task', station: st.id })}>
        <span class="title">
          <Icon name="mask" />
          {tx.tf('decoy.fake', { name, puzzle: tx.puzzle(task.puzzleType) })}
        </span>
        <span class="state">{tx.tf('ui.seconds', { s: gameData.rules.tasks.decoyMs / 1000 })}</span>
      </button>
    {/if}
  {:else}
    <div class="station other">
      <span class="title">{name}</span>
      <span class="state">{tx.t('ui.notYourTask')}</span>
    </div>
  {/if}
{:else if st.kind === 'bell'}
  <div class="station special">
    <span class="title"><Icon name="bell" /> {name}</span>
    <p class="help">{tx.t('bell.help')}</p>
    {#if !me.alive}
      <p class="help">{tx.t('shade.noBell')}</p>
    {:else if alarmOn('breakdown')}
      <p class="help warn">{tx.t('reject.bell-disabled')}</p>
    {:else if me.bellUsesLeft === 0}
      <p class="help">{tx.t('reject.bell-used')}</p>
    {:else}
      <button class="btn btn-primary btn-block" onclick={() => act({ type: 'ring-bell' })}>
        <Icon name="bell" />
        {tx.tf('bell.ring', { n: me.bellUsesLeft })}
      </button>
    {/if}
  </div>
{:else if st.kind === 'presenceBoard'}
  <div class="station special">
    <span class="title"><Icon name="board" /> {name}</span>
    <p class="help">
      {tx.tf('board.help', { s: gameData.rules.presenceBoard.viewMs / 1000 })}
    </p>
    {#if me.alive}
      <button
        class="btn btn-block"
        disabled={boardCd > 0 || activity?.kind === 'presenceBoard'}
        onclick={() => act({ type: 'use-presence-board' })}
      >
        {tx.t('ui.presenceBoard')}{#if boardCd > 0}
          · {tx.tf('ui.restsFor', { s: boardCd })}{/if}
      </button>
    {/if}
  </div>
{:else if st.kind === 'fuses' || st.kind === 'valve'}
  {@const needed = st.kind === 'fuses' ? alarmOn('blackout') : alarmOn('breakdown')}
  <div class="station special" class:urgent={needed}>
    <span class="title"><Icon name={st.kind === 'fuses' ? 'fuse' : 'valve'} /> {name}</span>
    {#if !needed}
      <span class="state">{tx.t('repair.fine')}</span>
    {:else if !me.alive}
      <p class="help">{tx.t('shade.noRepair')}</p>
    {:else}
      <p class="help">
        {tx.tf(st.kind === 'fuses' ? 'repair.fusesHelp' : 'repair.valveHelp', {
          s: holdMs / 1000,
        })}
      </p>
      <HoldButton
        held={holding}
        {progress}
        onhold={() => act({ type: 'repair', station: st.id, hold: true })}
        onrelease={() => act({ type: 'repair', station: st.id, hold: false })}
      >
        {counting
          ? tx.tf('repair.holding', { s: Math.floor(heldFor / 1000) })
          : repair
            ? tx.t('repair.holdingWait')
            : tx.t('repair.hold')}
      </HoldButton>
      {#if repair?.waiting}
        <p class="help wait" role="status">
          {otherValve
            ? tx.tf('repair.waitingValve', { inRoom: tx.inRoom(otherValve) })
            : tx.t('repair.holdingWait')}
        </p>
      {/if}
    {/if}
  </div>
{/if}

<style>
  .station {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: 64px;
    margin-bottom: 12px;
    padding: 14px 20px;
    border: 3px solid transparent;
    border-radius: 24px;
    background: var(--panel);
    color: var(--text);
    font-size: 1.05rem;
    text-align: left;
  }
  button.station {
    cursor: pointer;
  }
  .title {
    margin-right: 10px;
    font-family: var(--font-title);
    font-size: 1.3rem;
    font-weight: 700;
  }
  .state {
    white-space: nowrap;
    font-weight: 800;
  }
  .mine {
    background: var(--yellow);
    color: var(--ink);
  }
  .done,
  .other {
    border-color: var(--border);
    border-style: dashed;
    background: transparent;
    color: var(--text-3);
  }
  .ok {
    color: var(--green);
  }
  .decoy {
    border-color: var(--pink);
    border-style: dashed;
    background: transparent;
    color: var(--text);
  }
  .decoy.busy {
    border-style: solid;
  }
  .special {
    display: block;
  }
  .special .btn,
  .special :global(.btn) {
    margin-top: 8px;
  }
  .urgent {
    border-color: var(--alarm);
  }
  .help {
    margin: 6px 0 0;
    color: var(--text-2);
    font-weight: 600;
  }
  .wait {
    font-weight: 800;
  }
  .warn {
    color: var(--alarm);
  }
</style>
