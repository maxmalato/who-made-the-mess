<script lang="ts">
  // Servidor cheio (limite diário do plano gratuito) ou sala que não aceita mais gente.
  import type { Text } from '../../game/text.ts'
  import symbol from '../../lib/symbol-nobg.svg'

  let { tx, reason = 'server' }: { tx: Text; reason?: 'server' | 'room' } = $props()
</script>

<div class="full" role="alert">
  <img src={symbol} alt="" width="120" height="120" />
  <h1>{tx.t(reason === 'server' ? 'full.serverTitle' : 'full.roomTitle')}</h1>
  <p>{tx.t(reason === 'server' ? 'full.serverText' : 'full.roomText')}</p>
</div>

<style>
  .full {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 24px;
    text-align: center;
  }
  h1 {
    color: var(--yellow);
    font-size: 2rem;
  }
  p {
    color: var(--text-2);
    font-size: 1.15rem;
  }
</style>
