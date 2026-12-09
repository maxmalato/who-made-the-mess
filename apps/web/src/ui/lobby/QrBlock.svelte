<script lang="ts">
  // Bloco do QR da sala. O gerador de QR é dependência de produção e aguarda aprovação do
  // dono do projeto (CLAUDE.md); até lá, o bloco mostra o código e o endereço em texto.
  import type { Text } from '../../game/text.ts'

  interface Props {
    code: string
    url: string
    tx: Text
    size?: number
  }
  let { code, url, tx, size = 260 }: Props = $props()
</script>

<figure class="qr" style:width="{size}px">
  <div class="box" style:height="{size}px" role="img" aria-label={tx.tf('lobby.qrLabel', { code })}>
    <span class="ph">QR</span>
    <span class="small">{tx.t('lobby.qrPending')}</span>
  </div>
  <figcaption>{url}</figcaption>
</figure>

<style>
  .qr {
    margin: 0;
  }
  .box {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border: 6px dashed var(--ink);
    border-radius: 20px;
    background: var(--cream);
    color: var(--ink);
  }
  .ph {
    font-family: var(--font-title);
    font-size: 4rem;
    font-weight: 800;
  }
  .small {
    padding: 0 14px;
    font-size: 0.95rem;
    text-align: center;
  }
  figcaption {
    margin-top: 8px;
    color: var(--text-3);
    font-size: 1rem;
    overflow-wrap: anywhere;
    text-align: center;
  }
</style>
