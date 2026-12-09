<script lang="ts">
  // Resultado da reunião: quem saiu (ou ninguém) e, se a revelação estiver ligada, o papel.
  import type { PublicMeeting, PublicView } from '@who-made-the-mess/engine'
  import { badgeOf, nameOf, secondsLeft, type Text } from '../../game/text.ts'
  import Badge from './Badge.svelte'

  interface Props {
    view: PublicView
    meeting: PublicMeeting
    now: number
    tx: Text
    big?: boolean
  }
  let { view, meeting, now, tx, big = false }: Props = $props()
  const out = $derived(meeting.outcome?.eliminated ?? null)
  const revealed = $derived(meeting.outcome?.revealed ?? null)
</script>

<section class="outcome" class:big aria-live="polite">
  {#if out}
    <div class="who">
      <Badge badge={badgeOf(view, out)} name={nameOf(view, out)} size={big ? 150 : 96} />
      <p class="name">{nameOf(view, out)}</p>
    </div>
    <p class="verb">{tx.t('ui.leftTheGame')}</p>
    {#if revealed}
      <p class="role {revealed}">
        {tx.t(revealed === 'trickster' ? 'ui.wasTrickster' : 'ui.wasResident')}
      </p>
    {/if}
  {:else}
    <p class="name">{tx.t('ui.nobodyOut')}</p>
    <p class="verb small">{tx.t('ui.nobodyOutWhy')}</p>
  {/if}
  <p class="next">
    {#if view.tricksterRemaining !== null}
      {tx.tf('ui.tricksLeft', { n: view.tricksterRemaining })}
    {/if}
    {tx.tf('ui.backIn', { s: secondsLeft(meeting.phaseEndsAt, now) })}
  </p>
</section>

<style>
  .outcome {
    padding: 24px;
    border-radius: 28px;
    background: var(--cream);
    color: var(--ink);
  }
  .who {
    display: flex;
    align-items: center;
  }
  .name {
    margin: 0 0 0 16px;
    font-family: var(--font-title);
    font-size: 2.6rem;
    font-weight: 800;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .verb {
    margin: 8px 0 12px;
    font-family: var(--font-title);
    font-size: 1.9rem;
    font-weight: 800;
  }
  .verb.small {
    font-size: 1.2rem;
  }
  .role {
    display: inline-block;
    margin: 0 0 12px;
    padding: 6px 22px;
    border-radius: 999px;
    font-family: var(--font-title);
    font-size: 1.6rem;
    font-weight: 800;
  }
  .role.trickster {
    background: var(--alarm);
  }
  .role.resident {
    background: var(--green);
  }
  .next {
    margin: 0;
    font-size: 1.1rem;
  }
  .big {
    text-align: center;
  }
  .big .who {
    flex-direction: column;
  }
  .big .name {
    margin: 16px 0 0;
    font-size: 3.6rem;
  }
  .big .verb {
    font-size: 2.6rem;
  }
  .big .next {
    font-size: 1.6rem;
  }
</style>
