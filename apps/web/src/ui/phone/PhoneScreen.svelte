<script lang="ts">
  // Celular de uma pessoa (spec, seção 11): só desenha a própria SeatView e envia ações.
  // Nunca calcula regra; recusas do motor aparecem como aviso. Opção A: abas no rodapé
  // (Sala · Tarefas · Casa · Mapa) e alerta fixo no topo.
  import type { Snippet } from 'svelte'
  import { gameData } from '@who-made-the-mess/content'
  import type { SeatView } from '@who-made-the-mess/engine'
  import { ticker, type Connection } from '../../game/connection.svelte.ts'
  import type { Text } from '../../game/text.ts'
  import AlarmBanner from '../pieces/AlarmBanner.svelte'
  import GameOverCard from '../pieces/GameOverCard.svelte'
  import SoundCues from '../pieces/SoundCues.svelte'
  import PuzzleHost from '../puzzles/PuzzleHost.svelte'
  import ConnectionBanner from './ConnectionBanner.svelte'
  import HouseTab from './HouseTab.svelte'
  import MapTab from './MapTab.svelte'
  import MeetingScreen from './MeetingScreen.svelte'
  import PeekScreen from './PeekScreen.svelte'
  import RoleReveal from './RoleReveal.svelte'
  import RoomTab from './RoomTab.svelte'
  import ShadeScreen from './ShadeScreen.svelte'
  import TasksTab from './TasksTab.svelte'
  import Toasts from './Toasts.svelte'
  import TopBar from './TopBar.svelte'

  interface Props {
    conn: Connection
    tx: Text
    /** Vibrar em alarmes e sustos (só no aparelho de verdade, onde existir). */
    haptics?: boolean
    /** Sons dos eventos públicos (só no aparelho de verdade; lib/sound.ts). */
    sound?: boolean
    /** Pula a revelação do papel (galeria de telas). */
    skipReveal?: boolean
    /** Aba inicial (galeria de telas). */
    initialTab?: Tab
    /** Começa com a tela de espiar aberta (galeria de telas). */
    initialPeek?: boolean
    /** Botões embaixo da tela final (jogar de novo, sair), quando a sala é online. */
    endActions?: Snippet | undefined
  }
  let {
    conn,
    tx,
    haptics = false,
    sound = false,
    skipReveal = false,
    initialTab = 'room',
    initialPeek = false,
    endActions,
  }: Props = $props()

  type Tab = 'room' | 'tasks' | 'house' | 'map'
  const TAB_KEY = {
    room: 'ui.tabRoom',
    tasks: 'ui.tabTasks',
    house: 'ui.tabHouse',
    map: 'ui.tabMap',
  } as const
  const update = $derived(conn.update)
  const view = $derived(update && update.view.kind === 'seat' ? (update.view as SeatView) : null)
  const now = $derived(conn.now())

  // Estado só da tela (não é regra): aba, papel já visto, sombra já vista, espiar aberto.
  // svelte-ignore state_referenced_locally
  let tab = $state<Tab>(initialTab)
  // svelte-ignore state_referenced_locally
  let roleSeen = $state(skipReveal)
  let shadeSeen = $state(false)
  // svelte-ignore state_referenced_locally
  let peekOpen = $state(initialPeek)
  let seenNotices = $state(0)
  let lastNow = 0
  $effect(() => {
    // Partida nova (o relógio voltou): começa do papel em segredo de novo.
    const n = view?.now ?? 0
    if (n < lastNow) {
      roleSeen = skipReveal
      shadeSeen = false
      peekOpen = false
      tab = 'room'
      seenNotices = 0
    }
    lastNow = n
  })

  const newNotices = $derived(view ? Math.max(0, view.notices.length - seenNotices) : 0)
  $effect(() => {
    if (tab === 'house' && view) seenNotices = view.notices.length
  })

  const rejectText = $derived(
    conn.reject && ticker.real - conn.reject.real < 3500
      ? tx.tf('ui.rejected', { reason: tx.reject(conn.reject.reason) })
      : null,
  )

  // Vibração opcional (sempre junto do alerta visual).
  let lastBuzz = 0
  $effect(() => {
    const first = conn.log[0]
    if (!haptics || !first || first.id === lastBuzz) return
    lastBuzz = first.id
    const p = first.event.payload
    const strong = p.type === 'prank-started' || p.type === 'meeting-started'
    const mine = p.type === 'scare-witnessed' && view && p.victim === view.me.seat
    if ((strong || mine) && typeof navigator.vibrate === 'function') navigator.vibrate(200)
  })

  const screen = $derived.by(() => {
    if (!view) return 'waiting'
    if (view.result) return 'over'
    if (view.meeting) return 'meeting'
    if (!roleSeen) return 'role'
    if (!view.me.alive && !shadeSeen) return 'shade'
    if (view.puzzle) return 'puzzle'
    if (peekOpen) return 'peek'
    return 'tabs'
  })
</script>

{#if sound}
  <!-- Modo mesa com a mesa ligada: só a mesa toca (os celulares ficam quietos). -->
  <SoundCues {conn} quiet={conn.room?.mode === 'table' && conn.room.tableOnline === true} />
{/if}
<div class="phone" class:trickster={view?.me.side === 'trickster'}>
  {#if !view || !update}
    <div class="center">
      <p class="muted">{tx.t('ui.waiting')}</p>
    </div>
  {:else}
    <ConnectionBanner
      online={conn.online}
      bot={update.bot}
      {tx}
      tableOffline={conn.room?.mode === 'table' && conn.room.tableOnline === false}
    />
    {#if screen === 'role'}
      <RoleReveal {view} {tx} onready={() => (roleSeen = true)} />
    {:else if screen === 'over'}
      <div class="scroll">
        <GameOverCard {view} {tx} mySide={view.me.side} />
        {#if endActions}<div class="end">{@render endActions()}</div>{/if}
      </div>
    {:else if screen === 'meeting'}
      <MeetingScreen {view} {now} {tx} {conn} settings={update.settings} />
    {:else if screen === 'shade'}
      <ShadeScreen {view} {now} {tx} oncontinue={() => (shadeSeen = true)} />
    {:else if screen === 'puzzle' && view.puzzle}
      <div class="sticky">
        <AlarmBanner alarms={view.alarms} {now} {tx} map={gameData.map} />
      </div>
      <PuzzleHost {view} puzzle={view.puzzle} {now} {tx} {conn} />
    {:else if screen === 'peek'}
      <PeekScreen {view} {now} {tx} {conn} onclose={() => (peekOpen = false)} />
    {:else}
      <div class="sticky">
        <TopBar {view} {now} {tx} />
        <AlarmBanner alarms={view.alarms} {now} {tx} map={gameData.map} />
      </div>
      <!-- tabindex: a área rola e precisa ser alcançável pelo teclado (aba Casa não tem botões). -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="scroll" role="region" aria-label={tx.t(TAB_KEY[tab])} tabindex="0">
        {#if tab === 'room'}
          <RoomTab {view} {now} {tx} {conn} onpeek={() => (peekOpen = true)} />
        {:else if tab === 'tasks'}
          <TasksTab {view} {tx} />
        {:else if tab === 'house'}
          <HouseTab {view} {tx} />
        {:else}
          <MapTab {view} {tx} />
        {/if}
      </div>
      <nav class="tabs" aria-label={tx.t('ui.tabs')}>
        <button class="btn" aria-pressed={tab === 'room'} onclick={() => (tab = 'room')}>
          {tx.t('ui.tabRoom')}
        </button>
        <button class="btn" aria-pressed={tab === 'tasks'} onclick={() => (tab = 'tasks')}>
          {tx.t('ui.tabTasks')}
        </button>
        <button class="btn" aria-pressed={tab === 'house'} onclick={() => (tab = 'house')}>
          {tx.t('ui.tabHouse')}
          {#if newNotices > 0 && tab !== 'house'}
            <span class="dot">
              {newNotices}<span class="sr-only"> {tx.t('ui.newNotices')}</span>
            </span>
          {/if}
        </button>
        <button class="btn" aria-pressed={tab === 'map'} onclick={() => (tab = 'map')}>
          {tx.t('ui.tabMap')}
        </button>
      </nav>
    {/if}
    <Toasts {conn} {view} {tx} {rejectText} />
  {/if}
</div>

<style>
  .phone {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    background: var(--bg);
    color: var(--text);
  }
  .center {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    padding: 24px;
    text-align: center;
  }
  .sticky {
    flex: none;
    padding: 16px 16px 0;
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 8px 16px 16px;
  }
  .end {
    margin-top: 16px;
  }
  .tabs {
    display: flex;
    flex: none;
    padding: 10px 16px 16px;
  }
  .tabs .btn {
    flex: 1;
    min-width: 0;
    min-height: 56px;
    padding-right: 4px;
    padding-left: 4px;
    border-color: var(--border);
    font-size: 1rem;
  }
  .tabs .btn + .btn {
    margin-left: 6px;
  }
  .tabs .btn[aria-pressed='true'] {
    border-color: var(--text-3);
    background: var(--yellow);
    color: var(--ink);
  }
  .dot {
    display: inline-block;
    min-width: 26px;
    margin-left: 6px;
    padding: 0 7px;
    border-radius: 999px;
    background: var(--alarm);
    color: var(--ink);
    font-size: 0.95rem;
  }
</style>
