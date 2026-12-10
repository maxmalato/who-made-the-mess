<script lang="ts">
  // QR da sala, desenhado em SVG pelo gerador próprio (src/lib/qr.ts, sem dependência).
  // Módulos escuros sobre fundo claro, com a zona de silêncio de 4 módulos que os leitores pedem.
  import type { Text } from '../../game/text.ts'
  import { displayLink } from '../../lib/links.ts'
  import { encodeQr } from '../../lib/qr.ts'

  interface Props {
    code: string
    url: string
    tx: Text
    size?: number
    /** Mostra o endereço embaixo do QR (a mesa mostra o endereço em destaque, fora daqui). */
    caption?: boolean
  }
  let { code, url, tx, size = 260, caption = true }: Props = $props()

  const QUIET = 4
  const qr = $derived(encodeQr(url, { level: 'M' }))
  const total = $derived(qr.modules.length + QUIET * 2)
  // Um retângulo por trecho escuro de cada linha: caminho curto e sem frestas entre módulos.
  const path = $derived.by(() => {
    let d = ''
    qr.modules.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (!row[x]) continue
        let end = x
        while (row[end + 1]) end++
        d += `M${x + QUIET} ${y + QUIET}h${end - x + 1}v1h${-(end - x + 1)}z`
        x = end
      }
    })
    return d
  })
</script>

<figure class="qr" style:width="{size}px">
  <svg
    width={size}
    height={size}
    viewBox="0 0 {total} {total}"
    shape-rendering="crispEdges"
    role="img"
    aria-label={tx.tf('lobby.qrLabel', { code })}
  >
    <rect width={total} height={total} fill="#ffffff" />
    <path d={path} fill="#000000" />
  </svg>
  {#if caption}<figcaption>{displayLink(url)}</figcaption>{/if}
</figure>

<style>
  .qr {
    margin: 0;
  }
  svg {
    display: block;
    border-radius: 12px;
  }
  figcaption {
    margin-top: 8px;
    color: var(--text-3);
    font-size: 1rem;
    overflow-wrap: anywhere;
    text-align: center;
  }
</style>
