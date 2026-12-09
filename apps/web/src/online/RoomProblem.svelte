<script lang="ts">
  // Problema final da conexão com a sala: sala inexistente ou encerrada, lugar que não vale
  // mais, outra aba, versão antiga. Sempre com texto e um caminho de saída.
  import type { Text } from '../game/text.ts'
  import type { FatalError } from '../net/net-connection.svelte.ts'
  import symbol from '../lib/symbol-nobg.svg'
  import ServerFull from '../ui/lobby/ServerFull.svelte'

  interface Props {
    error: FatalError
    tx: Text
    onplayhere?: () => void
  }
  let { error, tx, onplayhere }: Props = $props()

  const keys = $derived.by(() => {
    switch (error) {
      case 'not-found':
        return ['room.notFoundTitle', 'room.notFoundText'] as const
      case 'room-closed':
        return ['room.closedTitle', 'room.closedText'] as const
      case 'bad-token':
        return ['room.badTokenTitle', 'room.badTokenText'] as const
      case 'replaced':
        return ['room.replacedTitle', 'room.replacedText'] as const
      case 'version':
        return ['room.versionTitle', 'room.versionText'] as const
      default:
        return ['room.errorTitle', 'room.errorText'] as const
    }
  })
</script>

<div class="page">
  {#if error === 'server-full'}
    <ServerFull {tx} reason="server" />
  {:else if error === 'room-full' || error === 'game-started'}
    <ServerFull {tx} reason="room" />
  {:else}
    <div class="box" role="alert">
      <img src={symbol} alt="" width="110" height="110" />
      <h1>{tx.t(keys[0])}</h1>
      <p>{tx.t(keys[1])}</p>
      {#if error === 'replaced' && onplayhere}
        <button class="btn btn-primary btn-block" onclick={onplayhere}>
          {tx.t('room.playHere')}
        </button>
      {:else if error === 'version'}
        <button class="btn btn-primary btn-block" onclick={() => location.reload()}>
          {tx.t('room.reload')}
        </button>
      {/if}
    </div>
  {/if}
  <a class="btn btn-ghost back" href="#/">{tx.t('home.back')}</a>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-height: 100vh;
    min-height: 100dvh;
    padding: 24px 20px;
  }
  .box {
    max-width: 440px;
    margin-top: 32px;
    text-align: center;
  }
  h1 {
    margin: 12px 0 8px;
    color: var(--yellow);
  }
  p {
    margin: 0 0 20px;
    color: var(--text-2);
  }
  .back {
    margin-top: 16px;
    text-decoration: none;
  }
</style>
