<script lang="ts">
  // Ficha da pessoa (dados e regras em lib/badges.ts).
  import { BADGES, INK, OUT_FILL, OUT_LETTER, OUT_LINE, type BadgeDef } from '../../lib/badges.ts'

  interface Props {
    badge: number
    name: string
    size?: number
    out?: boolean
    /** Esconde do leitor de tela (quando o nome já aparece ao lado). */
    decorative?: boolean
  }
  let { badge, name, size = 32, out = false, decorative = true }: Props = $props()

  const def = $derived(BADGES[badge % BADGES.length] ?? (BADGES[0] as BadgeDef))
  const letter = $derived((name.trim()[0] ?? '?').toUpperCase())
  // Letra de 40 unidades: a linha de base fica meia altura de maiúscula abaixo do meio visual.
  const textY = $derived(def.cy + 14.5)
  const shrink = 'translate(50 50) scale(0.93) translate(-50 -50)'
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
  {#if out}
    <path
      d={def.shape}
      fill={OUT_FILL}
      stroke={OUT_LINE}
      stroke-width="6"
      stroke-dasharray="10 7"
      stroke-linejoin="round"
    />
  {:else if def.round}
    <path
      d={def.shape}
      fill={def.color}
      stroke={def.color}
      stroke-width="7"
      stroke-linejoin="round"
      transform={shrink}
    />
  {:else}
    <path d={def.shape} fill={def.color} />
  {/if}
  <text
    class="letter"
    x="50"
    y={textY}
    text-anchor="middle"
    font-size="40"
    font-weight="800"
    fill={out ? OUT_LETTER : INK}
  >
    {letter}
  </text>
</svg>

<style>
  .badge {
    flex: none;
    vertical-align: middle;
  }
  .letter {
    font-family: var(--font-text);
  }
</style>
