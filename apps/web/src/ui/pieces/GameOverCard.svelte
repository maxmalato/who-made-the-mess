<script lang="ts">
  // Fim da partida: quem venceu, o motivo e os papéis de todos (revelados só agora).
  import type { PublicView, Side } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import Badge from './Badge.svelte'
  import Icon from './Icon.svelte'

  interface Props {
    view: PublicView
    tx: Text
    /** Lado de quem olha (celular), para "Você venceu!". */
    mySide?: Side | null
    big?: boolean
  }
  let { view, tx, mySide = null, big = false }: Props = $props()
  const result = $derived(view.result)
</script>

{#if result}
  <section class="over" class:big aria-live="polite">
    <div class="banner {result.winner}">
      <p class="small">{tx.t('ui.gameOver')}</p>
      <h2>
        <Icon name={result.winner === 'resident' ? 'house' : 'mask'} size={big ? 56 : 34} />
        {tx.t(result.winner === 'resident' ? 'winner.resident' : 'winner.trickster')}
      </h2>
      <p class="reason">{tx.t(`reason.${result.reason}`)}</p>
      {#if mySide}
        <p class="you">{tx.t(mySide === result.winner ? 'ui.youWon' : 'ui.youLost')}</p>
      {/if}
    </div>
    <h3 class="label">{tx.t('ui.roles')}</h3>
    <ul class="plain roles">
      {#each view.roster as r (r.seat)}
        {@const side = result.roles[r.seat] ?? 'resident'}
        <li class={side}>
          <Badge
            badge={r.badge}
            name={r.nickname}
            size={big ? 52 : 34}
            out={r.status === 'eliminated'}
          />
          <span class="who">
            <span class="nick">{r.nickname}</span>
            <span class="side">{tx.side(side)}</span>
          </span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .banner {
    padding: 20px;
    border-radius: 28px;
    color: var(--ink);
  }
  .banner.resident {
    background: var(--green);
  }
  .banner.trickster {
    background: var(--pink);
  }
  .small {
    margin: 0;
    font-weight: 800;
  }
  h2 {
    margin: 4px 0 8px;
    font-size: 2rem;
  }
  .reason {
    margin: 0;
    font-size: 1.1rem;
  }
  .you {
    margin: 10px 0 0;
    font-family: var(--font-title);
    font-size: 1.5rem;
    font-weight: 800;
  }
  h3 {
    margin: 18px 0 8px;
  }
  .roles {
    display: flex;
    flex-wrap: wrap;
    margin-right: -8px;
  }
  .roles li {
    display: flex;
    align-items: center;
    width: calc(50% - 8px);
    margin: 0 8px 8px 0;
    padding: 6px 10px;
    border-radius: 14px;
    background: var(--panel);
  }
  .roles li.trickster {
    border: 3px solid var(--pink);
  }
  .who {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    margin-left: 8px;
  }
  .nick {
    font-weight: 800;
    overflow-wrap: break-word;
  }
  .side {
    font-size: 0.9rem;
    color: var(--text-3);
  }
  .trickster .side {
    color: var(--pink);
  }
  .big .small {
    font-size: 1.3rem;
  }
  .big .side {
    font-size: 1.15rem;
  }
  .big h2 {
    font-size: 3.4rem;
  }
  .big .reason {
    font-size: 1.6rem;
  }
  .big .roles li {
    width: calc(25% - 8px);
    font-size: 1.4rem;
  }
</style>
