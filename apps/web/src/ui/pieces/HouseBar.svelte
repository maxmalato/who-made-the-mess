<script lang="ts">
  // Barra "Casa arrumada" (pública): porcentagem, pontos e, se pedido, Traquinas do início.
  import type { PublicView } from '@who-made-the-mess/engine'
  import { housePercent, type Text } from '../../game/text.ts'

  interface Props {
    view: PublicView
    tx: Text
    /** compact: uma linha (aba Sala); card: painel grande (aba Casa e mesa). */
    variant?: 'compact' | 'card'
    /** Letras maiores (mesa: legível a 3 m). */
    big?: boolean
    showTricksters?: boolean
  }
  let { view, tx, variant = 'compact', showTricksters = false, big = false }: Props = $props()
  const pct = $derived(housePercent(view))
  const pts = $derived(
    tx.tf('ui.pointsOf', { earned: view.houseProgress.earned, total: view.houseProgress.total }),
  )
</script>

<section class="house {variant}" class:big aria-label={tx.t('ui.house')}>
  {#if variant === 'card'}
    <div class="top">
      <span class="name">{tx.t('ui.house')}</span>
      <span class="pct">{pct}%</span>
    </div>
  {:else}
    <div class="top">
      <span class="name">{tx.t('ui.house')} · {pct}%</span>
      <span class="pts">{pts}</span>
    </div>
  {/if}
  <div
    class="bar"
    role="progressbar"
    aria-label={tx.t('ui.house')}
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={pct}
    aria-valuetext="{pct}% · {pts}"
  >
    <div class="fill" style:width="{pct}%"></div>
  </div>
  {#if variant === 'card'}
    <p class="foot">
      {pts}{#if showTricksters}{` · ${tx.tf('ui.tricksStart', { n: view.tricksterCount })}`}{/if}
    </p>
  {/if}
</section>

<style>
  .house.card {
    padding: 18px 20px;
    border-radius: var(--radius);
    background: var(--panel);
  }
  .top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 8px;
    color: var(--text-3);
    font-weight: 800;
  }
  .pts {
    margin-left: 8px;
  }
  .pct {
    color: var(--yellow);
    font-family: var(--font-title);
    font-size: 3rem;
    line-height: 1;
  }
  .foot {
    margin: 10px 0 0;
    color: var(--text-2);
  }
  .big .top,
  .big .foot {
    font-size: 1.3rem;
  }
</style>
