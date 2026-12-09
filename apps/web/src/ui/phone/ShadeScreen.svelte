<script lang="ts">
  // Sombra (mockup 11): quem levou um susto ou saiu na votação. A eliminação só vira pública
  // quando acham a sombra; esta tela é só do próprio celular.
  import type { SeatView } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import TopBar from './TopBar.svelte'

  interface Props {
    view: SeatView
    now: number
    tx: Text
    oncontinue: () => void
  }
  let { view, now, tx, oncontinue }: Props = $props()
  const mine = $derived(view.tasks.filter((t) => !t.decoy))
  const done = $derived(mine.filter((t) => t.done).length)
  const isResident = $derived(view.me.side === 'resident')
</script>

<div class="shade">
  <TopBar {view} {now} {tx} />
  <section class="big-card">
    <h2>{tx.t('shade.title')}</h2>
    <p>{tx.t('shade.text')}</p>
  </section>
  <section class="card">
    <h3 class="label">{tx.t('shade.canTitle')}</h3>
    {#if isResident}<p>{tx.t('shade.canTasks')}</p>{/if}
    <p>{tx.t('shade.canWalk')}</p>
  </section>
  <section class="card">
    <h3 class="label">{tx.t('shade.cannotTitle')}</h3>
    <p>{tx.t('shade.cannotVote')}</p>
    <p>{tx.t('shade.cannotTalk')}</p>
  </section>
  {#if isResident}
    <div class="progress">
      <span class="muted">{tx.t('ui.myTasks')}</span>
      <span class="muted">{tx.tf('ui.nOfM', { n: done, m: mine.length })}</span>
    </div>
    <div class="bar" aria-hidden="true">
      <div class="fill" style:width="{mine.length ? (100 * done) / mine.length : 0}%"></div>
    </div>
  {/if}
  <div class="foot">
    <button class="btn btn-primary btn-block" onclick={oncontinue}>
      {tx.t(isResident ? 'shade.continue' : 'shade.continueWalk')}
    </button>
  </div>
</div>

<style>
  .shade {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    padding: 16px;
  }
  .big-card {
    margin-bottom: 12px;
    padding: 22px;
    border: 3px dashed var(--door);
    border-radius: 28px;
    background: var(--panel);
  }
  h2 {
    margin: 0 0 10px;
    font-size: 2.4rem;
  }
  .big-card p {
    margin: 0;
    color: var(--text-2);
    font-size: 1.15rem;
  }
  h3 {
    margin: 0 0 6px;
    font-size: 1.2rem;
  }
  .card p {
    margin: 0 0 6px;
  }
  .progress {
    display: flex;
    justify-content: space-between;
    margin: 16px 0 6px;
  }
  .foot {
    margin-top: auto;
    padding-top: 16px;
  }
</style>
