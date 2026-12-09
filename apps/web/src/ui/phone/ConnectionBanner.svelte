<script lang="ts">
  // Faixa de conexão: perdida (tentando de novo) ou bot jogando por você. Sempre com texto.
  import type { Text } from '../../game/text.ts'
  import Icon from '../pieces/Icon.svelte'

  interface Props {
    online: boolean
    bot: boolean
    tx: Text
    /** Modo mesa: a mesa saiu do ar (a partida continua nos celulares). */
    tableOffline?: boolean
  }
  let { online, bot, tx, tableOffline = false }: Props = $props()
</script>

<div aria-live="polite">
  {#if !online}
    <p class="band offline" role="status">
      <Icon name="signal" />
      <span><strong>{tx.t('ui.offlineTitle')}</strong> {tx.t('ui.offlineText')}</span>
    </p>
  {:else if bot}
    <p class="band bot" role="status">
      <Icon name="robot" />
      <span><strong>{tx.t('ui.botTitle')}</strong> {tx.t('ui.botText')}</span>
    </p>
  {:else if tableOffline}
    <p class="band table" role="status">
      <Icon name="signal" />
      <span>{tx.t('ui.tableOffline')}</span>
    </p>
  {/if}
</div>

<style>
  .band {
    display: flex;
    align-items: center;
    margin: 0;
    padding: 10px 16px;
    font-size: 0.95rem;
  }
  .band > span {
    margin-left: 10px;
  }
  .offline {
    background: var(--alarm);
    color: var(--ink);
  }
  .bot,
  .table {
    background: var(--panel-2);
    border-bottom: 3px dashed var(--accent-2);
  }
</style>
