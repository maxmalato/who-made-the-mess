<script lang="ts">
  // Quem está na partida (público): ficha, apelido e "na partida" ou "eliminado".
  // Nunca mostra posição, papel nem tarefa de ninguém.
  import type { PublicView, SeatId } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import Badge from './Badge.svelte'

  interface Props {
    view: PublicView
    tx: Text
    me?: SeatId | null
    big?: boolean
    /** Mostra "na partida" embaixo do nome (mesa). */
    status?: boolean
  }
  let { view, tx, me = null, big = false, status = false }: Props = $props()
</script>

<!-- Mesa com mais de 8 pessoas: 3 colunas, para caber nos 720 px do palco. -->
<ul class="plain roster" class:big class:dense={big && view.roster.length > 8}>
  {#each view.roster as r (r.seat)}
    {@const out = r.status === 'eliminated'}
    <li class:out>
      <Badge
        badge={r.badge}
        name={r.nickname}
        size={big ? (view.roster.length > 8 ? 48 : 60) : 36}
        {out}
      />
      <span class="who">
        <span class="nick">
          {r.nickname}{#if r.seat === me}<span class="nowrap">&nbsp;({tx.t('ui.you')})</span>{/if}
        </span>
        {#if out}
          <span class="state out-text">{tx.t('ui.eliminated')}</span>
        {:else if status}
          <span class="state in">{tx.t('ui.inGame')}</span>
        {/if}
      </span>
    </li>
  {/each}
</ul>

<style>
  .roster {
    display: flex;
    flex-wrap: wrap;
    margin-right: -10px;
  }
  li {
    display: flex;
    align-items: center;
    width: calc(50% - 10px);
    min-height: 56px;
    margin: 0 10px 10px 0;
    padding: 8px 12px;
    border: 3px solid transparent;
    border-radius: 18px;
    background: var(--panel);
  }
  li.out {
    border-color: var(--border);
    border-style: dashed;
    background: transparent;
  }
  .who {
    display: flex;
    flex-direction: column;
    margin-left: 12px;
    min-width: 0;
  }
  .nick {
    overflow-wrap: anywhere;
    font-size: 1.15rem;
    font-weight: 800;
  }
  .nowrap {
    white-space: nowrap;
  }
  .state {
    white-space: nowrap;
    font-weight: 800;
  }
  .in {
    color: var(--green);
  }
  .out-text {
    color: var(--yellow);
  }
  .big li {
    min-height: 84px;
    padding: 10px 18px;
  }
  .big .nick {
    font-size: 1.8rem;
    line-height: 1.15;
  }
  .big .state {
    font-size: 1.35rem;
  }
  .dense li {
    width: calc(33.333% - 10px);
    min-height: 72px;
    padding: 8px 12px;
  }
  .dense .nick {
    font-size: 1.5rem;
  }
  .dense .state {
    font-size: 1.2rem;
  }
</style>
