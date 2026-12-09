<script lang="ts">
  // Símbolo provisório da pessoa: forma + cor + letra (nada depende só da cor).
  // A arte final dos 12 símbolos é da Etapa 8.
  interface Props {
    badge: number
    name: string
    size?: number
  }
  let { badge, name, size = 28 }: Props = $props()

  const COLORS = [
    '#ffc857',
    '#ff6b9a',
    '#5ec8ff',
    '#7ee081',
    '#c69cff',
    '#ff9f43',
    '#4ee6d0',
    '#ff7a6b',
    '#b8e05e',
    '#f7a8ff',
    '#8fb3ff',
    '#e8e1c4',
  ]
  const SHAPES = [
    'M50 6 A44 44 0 1 1 49.9 6 Z',
    'M10 10 H90 V90 H10 Z',
    'M50 6 L94 90 H6 Z',
    'M50 4 L96 50 L50 96 L4 50 Z',
    'M27 8 H73 L96 50 L73 92 H27 L4 50 Z',
    'M50 4 L62 38 L97 38 L69 59 L80 94 L50 73 L20 94 L31 59 L3 38 L38 38 Z',
  ]
  const color = $derived(COLORS[badge % COLORS.length])
  const shape = $derived(SHAPES[badge % SHAPES.length])
  const letter = $derived((name.trim()[0] ?? '?').toUpperCase())
</script>

<svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={name}>
  <path d={shape} fill={color} stroke="#161a33" stroke-width="4" />
  <text x="50" y="66" text-anchor="middle" font-size="44" font-weight="700" fill="#161a33">
    {letter}
  </text>
</svg>

<style>
  svg {
    vertical-align: middle;
    flex: none;
  }
</style>
