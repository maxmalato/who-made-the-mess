<script lang="ts">
  // Botão "Como jogar": com texto em tablet, computador e TV; só um "?" destacado no celular
  // (o nome do botão continua "Como jogar" para o leitor de tela). `text`: sempre com texto;
  // `compact`: sempre só o "?" (topo do celular, ao lado do relógio).
  import type { Text } from '../../game/text.ts'
  import HowToPlay from './HowToPlay.svelte'

  interface Props {
    tx: Text
    text?: boolean
    compact?: boolean
    /** Janela com letra maior (mesa). */
    big?: boolean
  }
  let { tx, text = false, compact = false, big = false }: Props = $props()
  let open = $state(false)
</script>

<button
  class="help"
  class:text
  class:compact
  aria-label={tx.t('how.open')}
  aria-haspopup="dialog"
  onclick={() => (open = true)}
>
  <span class="q" aria-hidden="true">?</span>
  <span class="txt" aria-hidden="true">{tx.t('how.open')}</span>
</button>
{#if open}<HowToPlay {tx} {big} onclose={() => (open = false)} />{/if}

<style>
  .help {
    display: inline-flex;
    flex: none;
    align-items: center;
    min-height: 44px;
    padding: 4px 14px 4px 4px;
    border: 3px solid var(--yellow);
    border-radius: 999px;
    background: var(--panel);
    color: var(--text);
    font-weight: 800;
    cursor: pointer;
    touch-action: manipulation;
  }
  .q {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--yellow);
    color: var(--ink);
    font-family: var(--font-title);
    font-size: 1.25rem;
    line-height: 1;
  }
  .txt {
    margin-left: 8px;
    white-space: nowrap;
  }
  .compact {
    width: 48px;
    height: 48px;
    padding: 0;
    justify-content: center;
    background: var(--yellow);
  }
  .compact .txt {
    display: none;
  }
  /* Celular: só o "?" (o botão inteiro amarelo, para destacar). */
  @media (max-width: 599px) {
    .help:not(.text) {
      width: 48px;
      height: 48px;
      padding: 0;
      justify-content: center;
      background: var(--yellow);
    }
    .help:not(.text) .txt {
      display: none;
    }
  }
</style>
