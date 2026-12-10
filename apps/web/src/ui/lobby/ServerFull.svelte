<script lang="ts">
  // Servidor cheio (teto diário de partidas ou limite diário da Cloudflare, que volta às 00:00
  // UTC, mostrado no horário do aparelho) ou sala que não aceita mais gente.
  import type { Text } from '../../game/text.ts'
  import symbol from '../../lib/symbol-nobg.svg'
  import { resetTime } from '../../net/server-status.ts'

  let { tx, reason = 'server' }: { tx: Text; reason?: 'server' | 'room' } = $props()
  const text = $derived(
    reason === 'server'
      ? tx.tf('full.serverText', { time: resetTime(tx.locale, Date.now()) })
      : tx.t('full.roomText'),
  )
</script>

<div class="full" role="alert">
  <img src={symbol} alt="" width="120" height="120" />
  <h1>{tx.t(reason === 'server' ? 'full.serverTitle' : 'full.roomTitle')}</h1>
  <p>{text}</p>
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
