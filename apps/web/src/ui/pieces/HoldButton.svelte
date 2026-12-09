<script lang="ts">
  // Botão de "segurar" (fusíveis, válvula, ver o papel): vale enquanto o dedo, o mouse ou a
  // tecla (Espaço ou Enter) ficarem apertados. Soltar ou sair do botão solta.
  import type { Snippet } from 'svelte'

  interface Props {
    onhold: () => void
    onrelease: () => void
    disabled?: boolean
    held?: boolean
    /** 0 a 1: quanto já foi segurado (anel de progresso). */
    progress?: number | null
    variant?: string
    children: Snippet
  }
  let {
    onhold,
    onrelease,
    disabled = false,
    held = false,
    progress = null,
    variant = 'btn-primary',
    children,
  }: Props = $props()
  let down = false

  function press(): void {
    if (disabled || down) return
    down = true
    onhold()
  }
  function release(): void {
    if (!down) return
    down = false
    onrelease()
  }
</script>

<button
  type="button"
  class="btn btn-block hold {variant}"
  class:held
  {disabled}
  aria-pressed={held}
  onpointerdown={(e) => {
    // Capturar o dedo mantém o "segurar" se ele escorregar; se o navegador recusar
    // (ponteiro já solto), o botão funciona do mesmo jeito.
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* sem captura */
    }
    press()
  }}
  onpointerup={release}
  onpointercancel={release}
  onlostpointercapture={release}
  onkeydown={(e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault()
      press()
    }
  }}
  onkeyup={(e) => {
    if (e.key === ' ' || e.key === 'Enter') release()
  }}
  onblur={release}
  oncontextmenu={(e) => e.preventDefault()}
>
  {#if progress !== null}
    <span class="ring" aria-hidden="true" style:width="{Math.round(Math.min(1, progress) * 100)}%"
    ></span>
  {/if}
  <span class="content">{@render children()}</span>
</button>

<style>
  .hold {
    position: relative;
    overflow: hidden;
    min-height: 64px;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .held {
    outline: 4px solid var(--text);
  }
  .ring {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    background: rgba(22, 26, 51, 0.25);
    transition: width 0.2s linear;
  }
  .content {
    position: relative;
  }
</style>
