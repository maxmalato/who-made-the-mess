<script lang="ts">
  // Lobby do celular: o nome que a pessoa digita (conferido aqui para avisar logo e de novo no
  // servidor), quem já entrou e, para o anfitrião, as opções da sala, os bots e o botão de
  // começar. Opções com controles nativos (rádio e caixa de marcar) por baixo do visual.
  import { blockedWords, checkName, gameData, roomParams } from '@who-made-the-mess/content'
  import type { ChatMode } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import { loadLastName } from '../../lib/last-name.ts'
  import HelpButton from '../help/HelpButton.svelte'
  import SoundToggle from '../pieces/SoundToggle.svelte'
  import Badge from '../pieces/Badge.svelte'
  import Icon from '../pieces/Icon.svelte'
  import symbol from '../../lib/symbol-nobg.svg'
  import OptionsSummary from './OptionsSummary.svelte'
  import type { LobbyInfo, LobbyOptions } from './types.ts'

  interface Props {
    lobby: LobbyInfo
    tx: Text
    isHost: boolean
    /** Motivo da última recusa do nome pelo servidor (`name-taken`, por exemplo). */
    nameError?: string | null
    /** Última recusa de outro comando do lobby (já em texto). */
    error?: string | null
    onname?: (name: string) => void
    onoptions?: (o: LobbyOptions) => void
    onaddbot?: () => void
    onremovebot?: (index: number) => void
    onstart?: () => void
    onleave?: () => void
  }
  let {
    lobby,
    tx,
    isHost,
    nameError = null,
    error = null,
    onname,
    onoptions,
    onaddbot,
    onremovebot,
    onstart,
    onleave,
  }: Props = $props()
  const me = $derived(lobby.seats.find((s) => s.you) ?? null)
  const humans = $derived(lobby.seats.filter((s) => !s.bot).length)
  const enoughSeats = $derived(lobby.seats.length >= lobby.minPlayers)
  const unnamed = $derived(lobby.seats.some((s) => s.nickname === ''))
  const enough = $derived(lobby.canStart ?? enoughSeats)
  const waitText = $derived.by(() => {
    if (enough) return tx.t('lobby.ready')
    const missing = lobby.minPlayers - lobby.seats.length
    if (!enoughSeats)
      return missing === 1 ? tx.t('lobby.needMoreOne') : tx.tf('lobby.needMore', { n: missing })
    const min = lobby.minHumans ?? 0
    if (humans < min)
      return min - humans === 1
        ? tx.tf('lobby.needHumansOne', { min })
        : tx.tf('lobby.needHumans', { n: min - humans, min })
    return unnamed ? tx.t('lobby.needNames') : tx.t('lobby.ready')
  })
  const full = $derived(lobby.seats.length >= lobby.maxPlayers)
  const CHATS: ChatMode[] = ['free', 'phrasesOnly', 'off']
  const CHAT_KEY = {
    free: 'lobby.chat.free',
    phrasesOnly: 'lobby.chat.phrasesOnly',
    off: 'lobby.chat.off',
  } as const
  const LIMITS = roomParams.nameLength
  const NAME_KEY = {
    'name-short': 'name.short',
    'name-long': 'name.long',
    'name-chars': 'name.chars',
    'name-blocked': 'name.blocked',
    'name-taken': 'name.taken',
  } as const

  // ---------- Nome ----------
  let draft = $state(loadLastName())
  let renaming = $state(false)
  let tried = $state(false)
  /** O último nome enviado: quando ele aparece no lobby, o formulário fecha. */
  let sent = $state<string | null>(null)
  const asking = $derived(me !== null && (me.nickname === '' || renaming))
  const taken = $derived(
    lobby.seats.filter((s) => !s.you && s.nickname !== '').map((s) => s.nickname),
  )
  const local = $derived(checkName(draft, taken, LIMITS, blockedWords))
  const shownError = $derived.by(() => {
    if (tried && !local.ok) return nameText(local.reason)
    if (sent !== null && nameError) return nameText(nameError)
    return null
  })
  $effect(() => {
    if (sent !== null && me?.nickname === sent) {
      renaming = false
      sent = null
      tried = false
    }
  })

  function nameText(reason: string): string {
    const key = NAME_KEY[reason as keyof typeof NAME_KEY]
    return key ? tx.tf(key, { min: LIMITS.min, max: LIMITS.max }) : tx.reject(reason)
  }

  function submitName(e: SubmitEvent): void {
    e.preventDefault()
    tried = true
    if (!local.ok) return
    sent = local.name
    onname?.(local.name)
  }

  function rename(): void {
    draft = me?.nickname ?? ''
    renaming = true
  }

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
    <span class="help"><HelpButton {tx} /></span>
  </header>

  {#if me && asking}
    <form class="card you-form" onsubmit={submitName} novalidate>
      <label for="my-name" class="name-label">{tx.t('lobby.yourName')}</label>
      <div class="name-row">
        <input
          id="my-name"
          class="name-input"
          bind:value={draft}
          oninput={() => (sent = null)}
          maxlength={LIMITS.max}
          autocomplete="nickname"
          autocapitalize="words"
          spellcheck="false"
          enterkeyhint="done"
          aria-invalid={shownError ? 'true' : undefined}
          aria-describedby="my-name-hint"
        />
        <button class="btn btn-primary save" type="submit">{tx.t('lobby.nameSave')}</button>
      </div>
      <p id="my-name-hint" class="hint" class:err={shownError} aria-live="polite">
        {shownError ?? tx.tf('lobby.nameHint', { min: LIMITS.min, max: LIMITS.max })}
      </p>
    </form>
  {:else if me}
    <section class="card you">
      <Badge badge={me.badge} name={me.nickname} size={56} />
      <div class="who">
        <span class="muted">{tx.t('lobby.yourName')}</span>
        <strong class="nick">{me.nickname}</strong>
      </div>
      {#if onname}
        <button class="btn" onclick={rename}>{tx.t('lobby.rename')}</button>
      {/if}
    </section>
  {/if}

  <h2 class="label">{tx.tf('lobby.players', { n: lobby.seats.length, max: lobby.maxPlayers })}</h2>
  <ul class="plain list">
    {#each lobby.seats as s, i (i)}
      <li>
        <Badge badge={s.badge} name={s.nickname || '?'} size={34} />
        <span class="n" class:pending={s.nickname === ''}>
          {s.nickname || tx.t('lobby.noName')}{#if s.you}&nbsp;({tx.t('ui.you')}){/if}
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

      <fieldset class="opt">
        <legend class="opt-title"><Icon name="clock" size={20} /> {tx.t('lobby.duration')}</legend>
        <div class="seg">
          {#each gameData.rules.partyDurationsMs.options as ms (ms)}
            <label class="seg-item">
              <input
                type="radio"
                name="party"
                checked={lobby.options.partyMs === ms}
                onchange={() => set({ partyMs: ms })}
              />
              <span>{tx.tf('lobby.minutes', { n: ms / 60000 })}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      <fieldset class="opt">
        <legend class="opt-title"><Icon name="chat" size={20} /> {tx.t('lobby.chat')}</legend>
        {#each CHATS as c (c)}
          <label class="choice">
            <input
              type="radio"
              name="chat"
              checked={lobby.options.chatMode === c}
              onchange={() => set({ chatMode: c })}
            />
            <span class="choice-box"><span class="dot"></span>{tx.t(CHAT_KEY[c])}</span>
          </label>
        {/each}
        <p class="hint">{tx.t('lobby.chatHint')}</p>
      </fieldset>

      <label class="toggle">
        <input
          type="checkbox"
          role="switch"
          checked={lobby.options.specialsOn}
          onchange={(e) => set({ specialsOn: e.currentTarget.checked })}
        />
        <span class="toggle-box">
          <span class="toggle-text">
            <span class="opt-title"><Icon name="star" size={20} /> {tx.t('lobby.specials')}</span>
            <span class="hint">{tx.t('lobby.specialsHint')}</span>
          </span>
          <span class="track" aria-hidden="true"><span class="knob"></span></span>
        </span>
      </label>
      <label class="toggle">
        <input
          type="checkbox"
          role="switch"
          checked={lobby.options.revealRole}
          onchange={(e) => set({ revealRole: e.currentTarget.checked })}
        />
        <span class="toggle-box">
          <span class="toggle-text">
            <span class="opt-title"><Icon name="mask" size={20} /> {tx.t('lobby.reveal')}</span>
            <span class="hint">{tx.t('lobby.revealHint')}</span>
          </span>
          <span class="track" aria-hidden="true"><span class="knob"></span></span>
        </span>
      </label>

      <button class="btn btn-block addbot" disabled={full} onclick={onaddbot}>
        <Icon name="robot" />
        {tx.t('lobby.addBot')}
      </button>
    </section>
    <div class="foot">
      <p class="muted center" aria-live="polite">{waitText}</p>
      {#if error}<p class="err center" role="alert">{error}</p>{/if}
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
  <p class="sound-row"><SoundToggle {tx} /></p>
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
  .help {
    margin-left: 10px;
  }
  .sound-row {
    margin: 14px 0 0;
    text-align: center;
  }
  .code {
    margin-left: auto;
    color: var(--text-3);
    font-family: var(--font-title);
    font-size: 1.3rem;
    letter-spacing: 0.12em;
  }

  /* ---------- Nome ---------- */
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
  .you-form {
    border: 3px solid var(--yellow);
  }
  .name-label {
    display: block;
    margin-bottom: 8px;
    font-family: var(--font-title);
    font-size: 1.25rem;
  }
  .name-row {
    display: flex;
    align-items: stretch;
  }
  .name-input {
    flex: 1;
    width: 100%;
    min-width: 0;
    min-height: 56px;
    padding: 0 14px;
    border: 3px solid var(--door);
    border-radius: 16px;
    background: var(--bg);
    font-family: var(--font-title);
    font-size: 1.5rem;
  }
  .name-input[aria-invalid='true'] {
    border-color: var(--alarm);
  }
  .save {
    margin-left: 10px;
    padding: 0 18px;
  }
  .err {
    color: var(--alarm);
  }
  .hint.err {
    color: var(--alarm);
    font-weight: 800;
  }

  /* ---------- Quem entrou ---------- */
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
  .n.pending {
    color: var(--text-3);
    font-style: italic;
  }
  .tag {
    margin-left: 8px;
    padding: 0 8px;
    border-radius: 999px;
    background: var(--panel-2);
    color: var(--text-3);
    font-size: 0.85rem;
  }

  /* ---------- Opções (anfitrião) ---------- */
  .host {
    margin-top: 14px;
  }
  .host h2 {
    margin-top: 0;
  }
  .opt {
    margin: 0 0 18px;
    padding: 0;
    border: 0;
  }
  .opt-title {
    display: flex;
    align-items: center;
    margin-bottom: 8px;
    padding: 0;
    color: var(--text);
    font-weight: 800;
  }
  .opt-title :global(svg) {
    margin-right: 8px;
    color: var(--accent-2);
  }
  .hint {
    margin: 4px 0 0;
    color: var(--text-3);
    font-size: 0.9rem;
  }
  /* O controle nativo cobre a peça toda (clique, toque e leitor de tela), invisível. */
  .seg-item input,
  .choice input,
  .toggle input {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .seg-item input:focus + span,
  .choice input:focus + .choice-box,
  .toggle input:focus + .toggle-box {
    outline: 3px solid var(--accent-2);
    outline-offset: 2px;
  }
  .seg-item input:focus:not(:focus-visible) + span,
  .choice input:focus:not(:focus-visible) + .choice-box,
  .toggle input:focus:not(:focus-visible) + .toggle-box {
    outline: none;
  }

  .seg {
    display: flex;
    border: 3px solid var(--border);
    border-radius: 16px;
    background: var(--bg);
  }
  .seg-item {
    position: relative;
    flex: 1;
  }
  .seg-item span {
    display: block;
    min-height: 48px;
    padding: 12px 4px;
    border-radius: 12px;
    font-weight: 800;
    line-height: 24px;
    text-align: center;
  }
  .seg-item input:checked + span {
    background: var(--yellow);
    color: var(--ink);
  }

  .choice {
    display: block;
    position: relative;
    margin-bottom: 8px;
  }
  .choice-box {
    display: flex;
    align-items: center;
    min-height: 48px;
    padding: 8px 14px;
    border: 3px solid var(--border);
    border-radius: 14px;
    background: var(--bg);
  }
  .dot {
    flex: none;
    width: 22px;
    height: 22px;
    margin-right: 12px;
    border: 3px solid var(--door);
    border-radius: 50%;
  }
  .choice input:checked + .choice-box {
    border-color: var(--yellow);
  }
  .choice input:checked + .choice-box .dot {
    border-color: var(--yellow);
    background: var(--yellow);
    box-shadow: inset 0 0 0 3px var(--bg);
  }

  .toggle {
    display: block;
    position: relative;
    margin-bottom: 10px;
  }
  .toggle-box {
    display: flex;
    align-items: center;
    min-height: 56px;
    padding: 10px 14px;
    border: 3px solid var(--border);
    border-radius: 16px;
    background: var(--bg);
  }
  .toggle-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    margin-right: 12px;
  }
  .toggle-text .opt-title {
    margin-bottom: 0;
  }
  .track {
    position: relative;
    flex: none;
    width: 56px;
    height: 32px;
    border: 3px solid var(--door);
    border-radius: 999px;
    background: var(--panel-2);
  }
  .knob {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--text-3);
  }
  .toggle input:checked + .toggle-box {
    border-color: var(--green);
  }
  .toggle input:checked + .toggle-box .track {
    border-color: var(--green);
    background: var(--green);
  }
  .toggle input:checked + .toggle-box .knob {
    background: var(--ink);
    transform: translateX(24px);
  }
  @media (prefers-reduced-motion: no-preference) {
    .knob {
      transition: transform 0.15s ease;
    }
  }
  .addbot {
    margin-top: 6px;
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
