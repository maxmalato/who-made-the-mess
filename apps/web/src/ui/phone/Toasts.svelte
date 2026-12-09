<script lang="ts">
  // Avisos rápidos (3,5 s): tarefa concluída (+pontos), ajuda que chegou, recusas do motor.
  import type { SeatView } from '@who-made-the-mess/engine'
  import { ticker, type Connection } from '../../game/connection.svelte.ts'
  import type { Text } from '../../game/text.ts'
  import Icon from '../pieces/Icon.svelte'

  interface Props {
    conn: Connection
    view: SeatView
    tx: Text
    rejectText: string | null
  }
  let { conn, view, tx, rejectText }: Props = $props()

  const SHOW_MS = 3500
  const nameOf = (seat: string): string => view.roster.find((r) => r.seat === seat)?.nickname ?? '?'
  /** Avisos da sala (servidor): bot assumiu, alguém voltou, a mesa saiu ou voltou. */
  const roomToast = $derived.by(() => {
    const entry = conn.roomLog[0]
    if (!entry || ticker.real - entry.real > SHOW_MS) return null
    const n = entry.notice
    if (n.kind === 'bot-took-over') return tx.tf('notice.botTookOver', { name: nameOf(n.seat) })
    if (n.kind === 'player-returned')
      return tx.tf('notice.playerReturned', { name: nameOf(n.seat) })
    if (n.kind === 'seat-away') return tx.tf('notice.seatAway', { name: nameOf(n.seat) })
    if (n.kind === 'table-away') return tx.t('notice.tableAway')
    return tx.t('notice.tableBack')
  })
  const toast = $derived.by(() => {
    for (const entry of conn.log) {
      if (ticker.real - entry.real > SHOW_MS) break
      const p = entry.event.payload
      if (p.type === 'task-done')
        return { kind: 'done', text: tx.tf('ui.taskDoneToast', { n: p.points }) }
      if (p.type === 'hint-ready') return { kind: 'info', text: tx.t('event.hintReady') }
      if (p.type === 'scare-witnessed' && p.victim !== view.me.seat) {
        return {
          kind: 'scare',
          text: p.actor
            ? tx.tf('event.scare', {
                actor: view.roster.find((r) => r.seat === p.actor)?.nickname ?? '?',
                victim: view.roster.find((r) => r.seat === p.victim)?.nickname ?? '?',
              })
            : tx.tf('event.scareSomeone', {
                victim: view.roster.find((r) => r.seat === p.victim)?.nickname ?? '?',
              }),
        }
      }
    }
    return null
  })
</script>

<div class="toasts" aria-live="polite">
  {#if rejectText}
    <p class="toast reject" role="status"><Icon name="scare" /> {rejectText}</p>
  {:else if roomToast}
    <p class="toast info" role="status"><Icon name="signal" /> {roomToast}</p>
  {:else if toast}
    <p class="toast {toast.kind}" role="status">
      <Icon name={toast.kind === 'done' ? 'check' : toast.kind === 'scare' ? 'scare' : 'star'} />
      {toast.text}
    </p>
  {/if}
</div>

<style>
  .toasts {
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: 92px;
    pointer-events: none;
  }
  .toast {
    margin: 0;
    padding: 12px 16px;
    border-radius: 16px;
    background: var(--cream);
    color: var(--ink);
    font-weight: 800;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4);
  }
  .done {
    background: var(--green);
  }
  .scare {
    background: var(--pink);
  }
  .reject {
    background: var(--yellow);
  }
</style>
