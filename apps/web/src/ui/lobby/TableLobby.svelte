<script lang="ts">
  // Lobby da mesa: logo, código de 6 caracteres e QR (sempre visíveis), quem já entrou e as
  // opções da sala. Quem começa é o anfitrião no celular; a mesa só tem o "Como jogar".
  import type { Text } from '../../game/text.ts'
  import HelpButton from '../help/HelpButton.svelte'
  import SoundToggle from '../pieces/SoundToggle.svelte'
  import Badge from '../pieces/Badge.svelte'
  import Icon from '../pieces/Icon.svelte'
  import Stage from '../pieces/Stage.svelte'
  import { displayLink } from '../../lib/links.ts'
  import symbol from '../../lib/symbol-nobg.svg'
  import OptionsSummary from './OptionsSummary.svelte'
  import QrBlock from './QrBlock.svelte'
  import type { LobbyInfo } from './types.ts'

  /** `tip`: dica no fim (por exemplo, quando a TV não deixa pedir a tela acesa). */
  let { lobby, tx, tip = null }: { lobby: LobbyInfo; tx: Text; tip?: string | null } = $props()
  const enough = $derived(lobby.seats.length >= lobby.minPlayers)
  const unnamed = $derived(lobby.seats.some((s) => s.nickname === ''))
</script>

<Stage label={tx.t('table.label')}>
  <div class="lobby">
    <section class="join">
      <header class="brand">
        <img src={symbol} alt="" width="72" height="72" />
        <h1>{tx.t('appName')}</h1>
      </header>
      <p class="how">{tx.t('lobby.tableHow')}</p>
      <p class="address">{displayLink(lobby.joinUrl)}</p>
      <div class="codebox">
        <span class="muted">{tx.t('lobby.code')}</span>
        <span class="code">{lobby.code}</span>
      </div>
      <QrBlock code={lobby.code} url={lobby.joinUrl} {tx} size={220} caption={false} />
    </section>
    <section class="people">
      <h2 class="label">
        {tx.tf('lobby.players', { n: lobby.seats.length, max: lobby.maxPlayers })}
      </h2>
      <ul class="plain grid">
        {#each lobby.seats as s, i (i)}
          <li class:off={!s.connected}>
            <Badge badge={s.badge} name={s.nickname || '?'} size={52} />
            <span class="nick" class:pending={s.nickname === ''}>
              {s.nickname || tx.t('lobby.noName')}
            </span>
            {#if s.host}<span class="tag">{tx.t('lobby.host')}</span>{/if}
            {#if s.bot}<span class="tag">
                <Icon name="robot" size={18} />
                {tx.t('lobby.bot')}
              </span>{/if}
          </li>
        {/each}
      </ul>
      <p class="status" aria-live="polite">
        {enough
          ? unnamed
            ? tx.t('lobby.needNames')
            : tx.t('lobby.waitHost')
          : lobby.minPlayers - lobby.seats.length === 1
            ? tx.t('lobby.needMoreOne')
            : tx.tf('lobby.needMore', { n: lobby.minPlayers - lobby.seats.length })}
      </p>
      <OptionsSummary options={lobby.options} {tx} big />
      {#if tip}<p class="tip">{tip}</p>{/if}
      <div class="help">
        <HelpButton {tx} text big />
        <span class="snd"><SoundToggle {tx} big /></span>
      </div>
    </section>
  </div>
</Stage>

<style>
  .lobby {
    display: flex;
    height: 100%;
    padding: 36px;
  }
  .join {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 420px;
    margin-right: 32px;
  }
  .brand {
    display: flex;
    align-items: center;
  }
  h1 {
    margin: 0 0 0 14px;
    color: var(--yellow);
    font-size: 2.6rem;
  }
  .how {
    margin: 12px 0;
    color: var(--text-2);
    font-size: 1.4rem;
    text-align: center;
  }
  .address {
    margin: 0 0 10px;
    color: var(--text);
    font-size: 1.8rem;
    font-weight: 800;
    overflow-wrap: anywhere;
    text-align: center;
  }
  .codebox {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-bottom: 14px;
  }
  .codebox .muted {
    font-size: 1.2rem;
  }
  .code {
    color: var(--text);
    font-family: var(--font-title);
    font-size: 4.2rem;
    font-weight: 800;
    letter-spacing: 0.18em;
  }
  .people {
    flex: 1;
    padding: 24px 28px;
    border-radius: 28px;
    background: var(--panel);
  }
  h2 {
    margin: 0 0 14px;
    font-size: 2rem;
  }
  .grid {
    display: flex;
    flex-wrap: wrap;
  }
  .grid li {
    display: flex;
    align-items: center;
    width: 33.33%;
    padding: 6px 10px 6px 0;
    font-size: 1.4rem;
    font-weight: 800;
  }
  .grid li.off {
    opacity: 0.6;
  }
  .nick {
    margin-left: 10px;
  }
  .nick.pending {
    color: var(--text-3);
    font-style: italic;
  }
  .tag {
    margin-left: 8px;
    padding: 0 8px;
    border-radius: 999px;
    background: var(--panel-2);
    color: var(--text-3);
    font-size: 1.15rem;
  }
  .help {
    margin-top: 16px;
    font-size: 1.2rem;
  }
  .snd {
    margin-left: 14px;
  }
  .tip {
    margin: 14px 0 0;
    color: var(--text-2);
    font-size: 1.2rem;
  }
  .status {
    margin: 14px 0;
    color: var(--accent-2);
    font-size: 1.5rem;
  }
</style>
