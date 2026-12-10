<script lang="ts">
  // Janela "Como jogar" (diálogo nativo: prende o foco, fecha com Esc e fica por cima de tudo,
  // inclusive do palco escalado da mesa). As regras vêm de `howToPlay`, que lê os dados do jogo.
  import { gameData } from '@who-made-the-mess/content'
  import { onMount } from 'svelte'
  import type { Text } from '../../game/text.ts'
  import { howToPlay } from '../../lib/how-to-play.ts'

  interface Props {
    tx: Text
    onclose: () => void
    /** Letra maior (mesa, lida de longe). */
    big?: boolean
  }
  let { tx, onclose, big = false }: Props = $props()
  let dialog: HTMLDialogElement
  const sections = $derived(howToPlay(tx, gameData))

  onMount(() => {
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
  })
</script>

<dialog bind:this={dialog} class="how" class:big aria-labelledby="how-title" {onclose}>
  <header class="head">
    <h2 id="how-title">{tx.t('how.title')}</h2>
    <button class="btn" onclick={() => dialog.close()}>{tx.t('how.close')}</button>
  </header>
  <div class="body">
    {#each sections as s (s.id)}
      <section>
        <h3>{s.title}</h3>
        {#each s.lines as line, i (i)}
          {#if typeof line === 'string'}
            <p>{line}</p>
          {:else}
            <p class="lead">{line.text}</p>
            <ul>
              {#each line.items as item, j (j)}<li>{item}</li>{/each}
            </ul>
          {/if}
        {/each}
      </section>
    {/each}
  </div>
  <div class="foot">
    <button class="btn btn-primary btn-block" onclick={() => dialog.close()}>
      {tx.t('how.close')}
    </button>
  </div>
</dialog>

<style>
  .how {
    width: 92%;
    max-width: 640px;
    max-height: 90vh;
    margin: auto;
    padding: 0;
    border: 3px solid var(--yellow);
    border-radius: var(--radius);
    background: var(--panel);
    color: var(--text);
    text-align: left;
    overflow-y: auto;
  }
  .how::backdrop {
    background: rgba(10, 12, 30, 0.8);
  }
  .big {
    max-width: 960px;
    font-size: 1.3rem;
  }
  .head {
    display: flex;
    position: sticky;
    top: 0;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
    border-bottom: 2px solid var(--panel-2);
    background: var(--panel);
  }
  h2 {
    margin: 0;
    color: var(--yellow);
    font-size: 1.6em;
  }
  .body {
    padding: 4px 16px 0;
  }
  h3 {
    margin: 16px 0 6px;
    color: var(--accent-2);
    font-size: 1.2em;
  }
  p {
    margin: 0 0 8px;
    line-height: 1.45;
  }
  .lead {
    margin-bottom: 4px;
  }
  ul {
    margin: 0 0 8px;
    padding-left: 1.4em;
    line-height: 1.45;
  }
  li {
    margin-bottom: 2px;
  }
  .foot {
    padding: 8px 16px 16px;
  }
</style>
