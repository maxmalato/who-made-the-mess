<script lang="ts">
  // Lobby do celular: apelido (gerado por listas, sem nome real), quem já entrou e, para o
  // anfitrião, as opções da sala, os bots e o botão de começar.
  import { gameData } from '@who-made-the-mess/content'
  import type { ChatMode } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import Badge from '../pieces/Badge.svelte'
  import Icon from '../pieces/Icon.svelte'
  import symbol from '../../lib/symbol-nobg.svg'
  import OptionsSummary from './OptionsSummary.svelte'
  import type { LobbyInfo, LobbyOptions } from './types.ts'

  interface Props {
    lobby: LobbyInfo
    tx: Text
    isHost: boolean
    onreroll?: () => void
    onoptions?: (o: LobbyOptions) => void
    onaddbot?: () => void
    onremovebot?: (index: number) => void
    onstart?: () => void
    onleave?: () => void
  }
  let { lobby, tx, isHost, onreroll, onoptions, onaddbot, onremovebot, onstart, onleave }: Props =
    $props()
  const me = $derived(lobby.seats.find((s) => s.you) ?? null)
  const humans = $derived(lobby.seats.filter((s) => !s.bot).length)
  const enoughSeats = $derived(lobby.seats.length >= lobby.minPlayers)
  const enough = $derived(lobby.canStart ?? enoughSeats)
  const waitText = $derived.by(() => {
    if (enough) return tx.t('lobby.ready')
    if (!enoughSeats) return tx.tf('lobby.needMore', { n: lobby.minPlayers - lobby.seats.length })
    const min = lobby.minHumans ?? 0
    return tx.tf('lobby.needHumans', { n: Math.max(1, min - humans), min })
  })
  const full = $derived(lobby.seats.length >= lobby.maxPlayers)
  const CHATS: ChatMode[] = ['free', 'phrasesOnly', 'off']
  const CHAT_KEY = {
    free: 'lobby.chat.free',
    phrasesOnly: 'lobby.chat.phrasesOnly',
    off: 'lobby.chat.off',
  } as const

  function set(patch: Partial<LobbyOptions>): void {
    onoptions?.({ ...lobby.options, ...patch })
  }
</script>

<div class="lobby">
  <header class="brand">
    <img src={symbol} alt="" width="44" height="44" />
    <h1>{tx.t('appName')}</h1>
    <span class="code" aria-label={tx.tf('table.codeLabel', { code: lobby.code })}>
      {lobby.code}
    </span>
  </header>

  {#if me}
    <section class="card you">
      <Badge badge={me.badge} name={me.nickname} size={56} />
      <div class="who">
        <span class="muted">{tx.t('lobby.yourNick')}</span>
        <strong class="nick">{me.nickname}</strong>
      </div>
      {#if onreroll}
        <button class="btn" onclick={onreroll}>{tx.t('lobby.reroll')}</button>
      {/if}
    </section>
  {/if}

  <h2 class="label">{tx.tf('lobby.players', { n: lobby.seats.length, max: lobby.maxPlayers })}</h2>
  <ul class="plain list">
    {#each lobby.seats as s, i (i)}
      <li>
        <Badge badge={s.badge} name={s.nickname} size={34} />
        <span class="n">
          {s.nickname}{#if s.you}&nbsp;({tx.t('ui.you')}){/if}
        </span>
        {#if s.host}<span class="tag">{tx.t('lobby.host')}</span>{/if}
        {#if s.bot}<span class="tag"><Icon name="robot" size={16} /> {tx.t('lobby.bot')}</span>{/if}
        {#if s.bot && isHost && onremovebot}
          <button class="btn btn-ghost small" onclick={() => onremovebot(i)}>
            {tx.t('lobby.removeBot')}
          </button>
        {/if}
      </li>
    {/each}
  </ul>

  {#if isHost}
    <section class="card host">
      <h2 class="label">{tx.t('lobby.options')}</h2>
      <fieldset>
        <legend>{tx.t('lobby.duration')}</legend>
        {#each gameData.rules.partyDurationsMs.options as ms (ms)}
          <button
            class="btn chip"
            aria-pressed={lobby.options.partyMs === ms}
            onclick={() => set({ partyMs: ms })}
          >
            {tx.tf('lobby.minutes', { n: ms / 60000 })}
          </button>
        {/each}
      </fieldset>
      <fieldset>
        <legend>{tx.t('lobby.chat')}</legend>
        {#each CHATS as c (c)}
          <button
            class="btn chip"
            aria-pressed={lobby.options.chatMode === c}
            onclick={() => set({ chatMode: c })}
          >
            {tx.t(CHAT_KEY[c])}
          </button>
        {/each}
        <p class="hint">{tx.t('lobby.chatHint')}</p>
      </fieldset>
      <label class="switch">
        <input
          type="checkbox"
          checked={lobby.options.specialsOn}
          onchange={(e) => set({ specialsOn: e.currentTarget.checked })}
        />
        {tx.t('lobby.specials')}
      </label>
      <label class="switch">
        <input
          type="checkbox"
          checked={lobby.options.revealRole}
          onchange={(e) => set({ revealRole: e.currentTarget.checked })}
        />
        {tx.t('lobby.reveal')}
      </label>
      <button class="btn btn-block" disabled={full} onclick={onaddbot}>
        <Icon name="robot" />
        {tx.t('lobby.addBot')}
      </button>
    </section>
    <div class="foot">
      <p class="muted center">{waitText}</p>
      <button class="btn btn-primary btn-block" disabled={!enough} onclick={onstart}>
        {tx.t('lobby.start')}
      </button>
    </div>
  {:else}
    <section class="card">
      <OptionsSummary options={lobby.options} {tx} />
    </section>
    <p class="wait" aria-live="polite">{tx.t('lobby.waitHost')}</p>
  {/if}
  {#if onleave}
    <button class="btn btn-ghost btn-block leave" onclick={onleave}>{tx.t('lobby.leave')}</button>
  {/if}
</div>

<style>
  .lobby {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 16px;
  }
  .brand {
    display: flex;
    align-items: center;
    margin-bottom: 14px;
  }
  h1 {
    margin: 0 0 0 10px;
    color: var(--yellow);
    font-size: 1.5rem;
  }
  .code {
    margin-left: auto;
    color: var(--text-3);
    font-family: var(--font-title);
    font-size: 1.3rem;
    letter-spacing: 0.12em;
  }
  .you {
    display: flex;
    align-items: center;
  }
  .who {
    display: flex;
    flex: 1;
    flex-direction: column;
    margin-left: 12px;
  }
  .nick {
    font-family: var(--font-title);
    font-size: 1.5rem;
  }
  h2 {
    margin: 16px 0 8px;
    font-size: 1.2rem;
  }
  .list li {
    display: flex;
    align-items: center;
    padding: 6px 0;
  }
  .n {
    margin-left: 10px;
  }
  .tag {
    margin-left: 8px;
    padding: 0 8px;
    border-radius: 999px;
    background: var(--panel-2);
    color: var(--text-3);
    font-size: 0.85rem;
  }
  .host {
    margin-top: 14px;
  }
  .host h2 {
    margin-top: 0;
  }
  fieldset {
    margin: 0 0 12px;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: 6px;
    font-weight: 800;
  }
  .chip {
    margin: 0 8px 8px 0;
    border-radius: 999px;
    border-color: var(--border);
  }
  .chip[aria-pressed='true'] {
    border-color: var(--yellow);
    background: var(--yellow);
    color: var(--ink);
  }
  .hint {
    margin: 0;
    color: var(--text-3);
    font-size: 0.9rem;
  }
  .switch {
    display: flex;
    align-items: center;
    min-height: 44px;
    margin-bottom: 6px;
  }
  .switch input {
    width: 26px;
    height: 26px;
    margin-right: 10px;
  }
  .foot {
    margin-top: 14px;
  }
  .center {
    text-align: center;
  }
  .small {
    margin-left: auto;
    min-height: 44px;
    padding: 0 12px;
    font-size: 0.9rem;
  }
  .leave {
    margin-top: 16px;
  }
  .wait {
    margin-top: 20px;
    color: var(--accent-2);
    font-size: 1.2rem;
    text-align: center;
  }
</style>
