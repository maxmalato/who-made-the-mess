<script lang="ts">
  // Avisos da casa (públicos), do mais novo para o mais antigo.
  // Mesa (big): até `limit` avisos e só os que cabem INTEIROS no cartão (pedido do dono do
  // projeto, 10/12/2026): o aviso que não cabe some, nunca aparece cortado embaixo.
  import type { PublicView } from '@who-made-the-mess/engine'
  import { noticeText, type Text } from '../../game/text.ts'

  interface Props {
    view: PublicView
    tx: Text
    big?: boolean
    limit?: number
  }
  let { view, tx, big = false, limit = 8 }: Props = $props()
  const list = $derived([...view.notices].reverse().slice(0, limit))
  /** Em destaque: o aviso mais novo de cada travessura que ainda está valendo. */
  const live = $derived(
    view.alarms.map((a) => list.find((n) => n.kind === 'prank-started' && n.prank === a.prank)?.id),
  )
  let box: HTMLElement | undefined = $state()

  /** Esconde, de cima para baixo, o primeiro aviso que passa do cartão e todos depois dele. */
  function fit(section: HTMLElement): void {
    const limitY = section.clientHeight - parseFloat(getComputedStyle(section).paddingBottom)
    let full = false
    for (const li of Array.prototype.slice.call(section.querySelectorAll('li')) as HTMLElement[]) {
      li.hidden = false
      if (full || li.offsetTop + li.offsetHeight > limitY) {
        li.hidden = true
        full = true
      }
    }
  }

  // A lista é um array novo a cada mensagem do servidor: o encaixe (que mede o layout) só roda
  // quando os avisos mostrados mudam de verdade.
  const shown = $derived(list.map((n) => n.id).join(','))
  $effect(() => {
    void shown
    const el = box
    if (!big || !el) return
    fit(el)
    // As fontes podem chegar depois do primeiro desenho e mudar a altura das linhas.
    if (document.fonts) void document.fonts.ready.then(() => fit(el))
  })
</script>

<section class="feed" class:big aria-labelledby="notices-title" bind:this={box}>
  <h2 id="notices-title" class="label">{tx.t('ui.notices')}</h2>
  {#if list.length === 0}
    <p class="muted">{tx.t('ui.noNotices')}</p>
  {:else}
    <ul class="plain" aria-live="polite">
      {#each list as n, i (n.id)}
        <li class:first={i === 0} class:old={i >= 2} class:alarm={live.includes(n.id)}>
          {noticeText(tx, view, n)}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .feed {
    padding: 16px 20px;
    border-radius: var(--radius);
    background: var(--panel);
  }
  h2 {
    margin: 0 0 8px;
    font-size: 1.25rem;
  }
  li {
    margin-bottom: 6px;
    font-size: 1.05rem;
  }
  li.alarm {
    color: var(--hard);
  }
  .big {
    position: relative;
    overflow: hidden;
    padding: 14px 20px;
  }
  .big h2 {
    color: var(--yellow);
    font-family: var(--font-title);
    font-size: 26px;
  }
  .big li {
    margin-bottom: 8px;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.3;
  }
  .big li.old {
    color: var(--text-3);
  }
  .big li.alarm {
    color: var(--alarm);
  }
  .big .muted {
    margin: 0;
    font-size: 20px;
  }
</style>
