<script lang="ts">
  // Totais da votação (públicos): por pessoa e Pular. Quem votou em quem nunca aparece aqui.
  import type { PublicView, VoteTally } from '@who-made-the-mess/engine'
  import { nameOf, type Text } from '../../game/text.ts'
  import { BADGES } from '../../lib/badges.ts'

  interface Props {
    view: PublicView
    tally: VoteTally
    tx: Text
    big?: boolean
  }
  let { view, tally, tx, big = false }: Props = $props()

  const rows = $derived.by(() => {
    const list = Object.entries(tally.bySeat)
      .filter(([, n]) => n > 0)
      .map(([seat, n]) => {
        const badge = view.roster.find((r) => r.seat === seat)?.badge ?? 0
        return {
          key: seat,
          name: nameOf(view, seat),
          n,
          color: BADGES[badge % BADGES.length]?.color ?? '#fff',
        }
      })
      .sort((a, b) => b.n - a.n)
    list.push({ key: 'skip', name: tx.t('ui.skip'), n: tally.skip, color: '#7C87D6' })
    return list
  })
  const max = $derived(Math.max(1, ...rows.map((r) => r.n)))
</script>

<section class="votes" class:big aria-labelledby="votes-title">
  <h2 id="votes-title" class="label">{tx.t('ui.votesTitle')}</h2>
  <ul class="plain">
    {#each rows as r (r.key)}
      <li>
        <span class="name">{r.name}</span>
        <span class="track" aria-hidden="true">
          <span class="fill" style:width="{(100 * r.n) / max}%" style:background={r.color}></span>
        </span>
        <span class="n">{r.n}<span class="sr-only"> {tx.t('ui.votesWord')}</span></span>
      </li>
    {/each}
  </ul>
</section>

<style>
  .votes {
    padding: 16px 20px;
    border-radius: var(--radius);
    background: var(--panel);
  }
  h2 {
    margin: 0 0 10px;
    font-size: 1.2rem;
  }
  li {
    display: flex;
    align-items: center;
    margin-bottom: 10px;
    font-weight: 800;
  }
  .name {
    width: 30%;
    overflow-wrap: anywhere;
  }
  .track {
    flex: 1;
    height: 22px;
    margin: 0 12px;
    overflow: hidden;
    border-radius: 999px;
    background: var(--panel-2);
  }
  .fill {
    display: block;
    height: 100%;
    border-radius: 999px;
  }
  .n {
    min-width: 1.5em;
    text-align: right;
    font-size: 1.2rem;
  }
  .big h2 {
    font-size: 2rem;
  }
  .big li {
    margin-bottom: 18px;
    font-size: 1.6rem;
  }
  .big .track {
    height: 36px;
  }
</style>
