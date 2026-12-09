<script lang="ts">
  // Avisos da casa (públicos), do mais novo para o mais antigo. O mais novo em destaque.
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
</script>

<section class="feed" class:big aria-labelledby="notices-title">
  <h2 id="notices-title" class="label">{tx.t('ui.notices')}</h2>
  {#if list.length === 0}
    <p class="muted">{tx.t('ui.noNotices')}</p>
  {:else}
    <ul class="plain" aria-live="polite">
      {#each list as n, i (n.id)}
        <li class:first={i === 0} class:alarm={n.kind === 'prank-started'}>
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
  li.first.alarm {
    color: var(--hard);
  }
  .big h2 {
    font-size: 2rem;
  }
  .big li {
    margin-bottom: 14px;
    font-size: 1.45rem;
  }
</style>
