<script lang="ts">
  // Papel em segredo (mockup 06): "segure para ver", com aviso de privacidade. Mostra o lado,
  // o papel especial, os parceiros (só Traquinas) e a contagem inicial da casa.
  import { gameData } from '@who-made-the-mess/content'
  import type { SeatView } from '@who-made-the-mess/engine'
  import { badgeOf, nameOf, type Text } from '../../game/text.ts'
  import Badge from '../pieces/Badge.svelte'
  import HoldButton from '../pieces/HoldButton.svelte'

  interface Props {
    view: SeatView
    tx: Text
    onready: () => void
    /** Mostra o papel sem segurar (galeria de telas). */
    open?: boolean
  }
  let { view, tx, onready, open = false }: Props = $props()
  // svelte-ignore state_referenced_locally
  let showing = $state(open)
  // svelte-ignore state_referenced_locally
  let seen = $state(open)
  const me = $derived(view.me)
  const name = $derived(nameOf(view, me.seat))
  const residents = $derived(view.roster.length - view.tricksterCount)
  const sec = (ms: number): number => Math.round(ms / 1000)
  const ABILITY_TITLE = {
    watcher: 'ability.title.watcher',
    caretaker: 'ability.title.caretaker',
    sneaky: 'ability.title.sneaky',
  } as const
  const ability = $derived.by(() => {
    const r = gameData.rules
    switch (me.special) {
      case 'watcher':
        return tx.tf('ability.watcher', {
          s: sec(r.abilities.peek.viewMs),
          rest: sec(r.abilities.peek.cooldownMs),
        })
      case 'caretaker':
        return tx.t('ability.caretaker')
      case 'sneaky':
        return tx.tf('ability.sneaky', { s: sec(r.pranks.secretPassage.cooldownMs) })
      default:
        return null
    }
  })
</script>

<div class="reveal">
  <header class="head">
    <h1 class="app">{tx.t('appName')}</h1>
    <span class="pill"><Badge badge={badgeOf(view, me.seat)} {name} size={34} /> {name}</span>
  </header>
  <p class="warn">{tx.t('role.privacy')}</p>

  <div class="card-wrap">
    {#if showing}
      <section class="role-card {me.side}" aria-live="polite">
        <p class="kicker">{tx.t('role.yours')}</p>
        <h2>{tx.side(me.side)}</h2>
        {#if me.special}
          <p class="special">{tx.tf('role.special', { role: tx.special(me.special) })}</p>
        {/if}
        <p class="goal">
          {tx.t(me.side === 'trickster' ? 'role.trickster.goal' : 'role.resident.goal')}
        </p>
        {#if ability}
          <p class="ability">
            <strong>{tx.t(ABILITY_TITLE[me.special ?? 'watcher'])}</strong><br />{ability}
          </p>
        {/if}
        {#if me.partners.length > 0}
          <p class="partners">
            {tx.t(me.partners.length === 1 ? 'role.partner' : 'role.partners')}
            {#each me.partners as p (p)}
              <span class="pill mate">
                <Badge badge={badgeOf(view, p)} name={nameOf(view, p)} size={28} />
                {nameOf(view, p)}
              </span>
            {/each}
          </p>
        {/if}
      </section>
    {:else}
      <div class="hidden-card" aria-hidden="true">?</div>
    {/if}
  </div>

  {#if !open}
    <HoldButton
      label={tx.t('role.hold')}
      variant="btn-ghost"
      held={showing}
      onhold={() => {
        showing = true
        seen = true
      }}
      onrelease={() => (showing = false)}
    >
      {tx.t('role.hold')}
    </HoldButton>
  {/if}

  <p class="counts">
    {tx.tf('role.counts', { residents, tricksters: view.tricksterCount })}
    {tx.tf('role.levels', {
      easy: gameData.rules.points.easy,
      medium: gameData.rules.points.medium,
      hard: gameData.rules.points.hard,
    })}
  </p>
  <p class="muted">{tx.tf('role.protected', { s: sec(gameData.rules.startProtectionMs) })}</p>

  <div class="foot">
    <button class="btn btn-primary btn-block" disabled={!seen} onclick={onready}>
      {tx.t('role.ready')}
    </button>
  </div>
</div>

<style>
  .reveal {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    padding: 20px 16px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .app {
    margin: 0;
    color: var(--yellow);
    font-size: 1.5rem;
  }
  .warn {
    margin: 12px 0;
    color: var(--text-2);
  }
  .card-wrap {
    min-height: 240px;
    margin-bottom: 12px;
  }
  .hidden-card {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 240px;
    border: 4px dashed var(--border);
    border-radius: 28px;
    color: var(--border);
    font-family: var(--font-title);
    font-size: 6rem;
  }
  .role-card {
    padding: 22px;
    border-radius: 28px;
    background: var(--cream);
    color: var(--ink);
  }
  .role-card.trickster {
    border: 5px solid var(--pink);
  }
  .kicker {
    margin: 0;
    color: #3d4790;
    font-weight: 800;
  }
  h2 {
    margin: 4px 0 8px;
    font-size: 3.2rem;
  }
  .special {
    display: inline-block;
    margin: 0 0 8px;
    padding: 4px 14px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--yellow);
    font-weight: 800;
  }
  .goal {
    margin: 0 0 10px;
    font-size: 1.15rem;
  }
  .ability {
    margin: 0;
    padding: 12px 14px;
    border-radius: 16px;
    background: var(--cream-2);
  }
  .partners {
    margin: 10px 0 0;
    font-weight: 800;
  }
  .mate {
    margin: 6px 6px 0 0;
    background: var(--ink);
    color: var(--text);
  }
  .counts {
    margin: 16px 0 6px;
    color: var(--text-2);
  }
  .foot {
    margin-top: auto;
    padding-top: 16px;
  }
</style>
