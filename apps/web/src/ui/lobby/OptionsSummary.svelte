<script lang="ts">
  // Resumo das opções da sala (lobby): duração, papéis especiais, chat e revelação.
  import type { Text } from '../../game/text.ts'
  import type { LobbyOptions } from './types.ts'

  let { options, tx, big = false }: { options: LobbyOptions; tx: Text; big?: boolean } = $props()
  const CHAT_KEY = {
    free: 'lobby.chat.free',
    phrasesOnly: 'lobby.chat.phrasesOnly',
    off: 'lobby.chat.off',
  } as const
</script>

<ul class="plain opts" class:big>
  <li>
    <span>{tx.t('lobby.duration')}</span><strong>
      {tx.tf('lobby.minutes', { n: options.partyMs / 60000 })}
    </strong>
  </li>
  <li><span>{tx.t('lobby.chat')}</span><strong>{tx.t(CHAT_KEY[options.chatMode])}</strong></li>
  <li>
    <span>{tx.t('lobby.specials')}</span><strong>
      {tx.t(options.specialsOn ? 'lobby.on' : 'lobby.off')}
    </strong>
  </li>
  <li>
    <span>{tx.t('lobby.reveal')}</span><strong>
      {tx.t(options.revealRole ? 'lobby.on' : 'lobby.off')}
    </strong>
  </li>
</ul>

<style>
  li {
    display: flex;
    justify-content: space-between;
    padding: 6px 0;
    border-bottom: 2px solid var(--panel-2);
  }
  strong {
    margin-left: 12px;
    color: var(--yellow);
  }
  .big li {
    font-size: 1.4rem;
  }
</style>
