<script lang="ts">
  // Mensagens da reunião (efêmeras: só em memória). Texto puro, nunca HTML.
  import type { PublicView, SeatId } from '@who-made-the-mess/engine'
  import { badgeOf, chatText, nameOf, type Text } from '../../game/text.ts'
  import Badge from './Badge.svelte'

  interface Props {
    view: PublicView
    tx: Text
    me?: SeatId | null
    big?: boolean
    /** Anfitrião: botão de silenciar ao lado de cada mensagem de outra pessoa. */
    onmute?: ((seat: SeatId) => void) | null
  }
  let { view, tx, me = null, big = false, onmute = null }: Props = $props()
  const list = $derived(view.chat ?? [])
  let box: HTMLOListElement | undefined = $state()
  // Só a mensagem mais nova importa: um voto ou outro evento não puxa a leitura para baixo.
  const lastId = $derived(list.at(-1)?.id ?? 0)
  $effect(() => {
    // Rola para a última mensagem quando chega uma nova.
    if (lastId > 0 && box) box.scrollTop = box.scrollHeight
  })
</script>

<ol class="plain chat" class:big bind:this={box} aria-live="polite" aria-label={tx.t('ui.chatLog')}>
  {#if list.length === 0}
    <li class="empty muted">{tx.t('ui.chatEmpty')}</li>
  {/if}
  {#each list as m (m.id)}
    {@const mine = m.from === me}
    <li class="msg">
      <Badge badge={badgeOf(view, m.from)} name={nameOf(view, m.from)} size={big ? 52 : 36} />
      <div class="bubble" class:mine>
        <span class="from">{mine ? tx.t('ui.youCap') : nameOf(view, m.from)}</span>
        <span class="text">{chatText(tx, view, m)}</span>
      </div>
      {#if onmute && !mine}
        <button class="btn mute" onclick={() => onmute(m.from)}>{tx.t('ui.mute')}</button>
      {/if}
    </li>
  {/each}
</ol>

<style>
  .chat {
    overflow-y: auto;
  }
  .msg {
    display: flex;
    align-items: flex-start;
    margin-bottom: 10px;
  }
  .bubble {
    display: flex;
    flex-direction: column;
    margin-left: 10px;
    padding: 8px 14px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--panel);
    overflow-wrap: anywhere;
  }
  .bubble.mine {
    border-color: var(--green);
    background: var(--panel-2);
  }
  .from {
    color: var(--yellow);
    font-weight: 800;
  }
  .text {
    font-size: 1.1rem;
    white-space: pre-wrap;
  }
  .mute {
    min-height: 44px;
    margin-left: 6px;
    padding: 4px 10px;
    border-color: var(--border);
    font-size: 0.85rem;
  }
  .big .text {
    font-size: 1.6rem;
  }
  .big .from {
    font-size: 1.3rem;
  }
</style>
