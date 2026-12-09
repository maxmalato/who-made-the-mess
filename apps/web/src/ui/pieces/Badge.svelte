<script lang="ts" module>
  // Ficha da pessoa: forma + cor + letra (nada depende só da cor). Spec, seção 11.1.
  // As 8 primeiras são as dos mockups; as 4 últimas (pentágono, estrela, coração e divisa,
  // para 9 a 12 pessoas) são provisórias até a arte final da Etapa 8.
  export const BADGES: readonly { shape: string; color: string }[] = [
    { shape: 'M50 6 A44 44 0 1 1 49.9 6 Z', color: '#FF8A7A' },
    {
      shape: 'M24 8 H76 Q92 8 92 24 V76 Q92 92 76 92 H24 Q8 92 8 76 V24 Q8 8 24 8 Z',
      color: '#7FB2FF',
    },
    { shape: 'M50 6 L96 90 H4 Z', color: '#FFD166' },
    { shape: 'M50 3 L97 50 L50 97 L3 50 Z', color: '#7BE0A4' },
    { shape: 'M27 10 H73 L96 50 L73 90 H27 L4 50 Z', color: '#F4A6D7' },
    { shape: 'M32 5 H68 L95 32 V68 L68 95 H32 L5 68 V32 Z', color: '#8D96C4' },
    { shape: 'M8 8 H92 V62 L50 94 L8 62 Z', color: '#B9A4FF' },
    { shape: 'M36 4 H64 V36 H96 V64 H64 V96 H36 V64 H4 V36 H36 Z', color: '#5ED3F3' },
    { shape: 'M50 4 L96 38 L78 94 H22 L4 38 Z', color: '#FFB067' },
    {
      shape: 'M50 3 L62 36 L97 37 L69 58 L79 93 L50 72 L21 93 L31 58 L3 37 L38 36 Z',
      color: '#E8E1C4',
    },
    {
      shape: 'M50 94 L10 52 Q-4 34 12 18 Q30 4 50 24 Q70 4 88 18 Q104 34 90 52 Z',
      color: '#FF6FA8',
    },
    { shape: 'M6 10 L50 40 L94 10 V58 L50 92 L6 58 Z', color: '#B8E05E' },
  ]
  /** Ficha cinza de quem foi eliminado (sempre junto da borda tracejada e do texto). */
  export const OUT_COLOR = '#6B739E'
</script>

<script lang="ts">
  interface Props {
    badge: number
    name: string
    size?: number
    out?: boolean
    /** Esconde do leitor de tela (quando o nome já aparece ao lado). */
    decorative?: boolean
  }
  let { badge, name, size = 32, out = false, decorative = true }: Props = $props()

  const def = $derived(BADGES[badge % BADGES.length] ?? BADGES[0])
  const letter = $derived((name.trim()[0] ?? '?').toUpperCase())
  // Triângulo, escudo e divisa têm o "peso" mais para cima ou para baixo: a letra acompanha.
  const textY = $derived(badge % BADGES.length === 2 ? 72 : badge % BADGES.length === 6 ? 56 : 64)
</script>

<svg
  class="badge"
  width={size}
  height={size}
  viewBox="0 0 100 100"
  role={decorative ? undefined : 'img'}
  aria-hidden={decorative ? 'true' : undefined}
  aria-label={decorative ? undefined : name}
>
  <path
    d={def?.shape}
    fill={out ? OUT_COLOR : def?.color}
    stroke={out ? '#B9C0EE' : 'none'}
    stroke-width={out ? 5 : 0}
    stroke-dasharray={out ? '9 7' : undefined}
  />
  <text
    x="50"
    y={textY}
    text-anchor="middle"
    font-size="40"
    font-weight="800"
    font-family="system-ui, sans-serif"
    fill="#161A33"
  >
    {letter}
  </text>
</svg>

<style>
  .badge {
    flex: none;
    vertical-align: middle;
  }
</style>
