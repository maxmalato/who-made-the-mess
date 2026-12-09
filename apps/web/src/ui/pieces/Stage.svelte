<script lang="ts">
  // Palco da mesa: desenha em 1280 × 720 e escala para caber na tela (TV, notebook, tablet).
  // Usa só `transform` (funciona nos navegadores antigos de Smart TV).
  import type { Snippet } from 'svelte'

  let { children, label }: { children: Snippet; label: string } = $props()
  const W = 1280
  const H = 720
  let box: HTMLDivElement | undefined = $state()
  let scale = $state(1)

  $effect(() => {
    if (!box) return
    const el = box
    const fit = (): void => {
      scale = Math.min(el.clientWidth / W, el.clientHeight / H) || 1
    }
    fit()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', fit)
      return () => window.removeEventListener('resize', fit)
    }
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  })
</script>

<div class="stage" bind:this={box}>
  <div
    class="canvas"
    role="region"
    aria-label={label}
    style:width="{W}px"
    style:height="{H}px"
    style:transform="translate(-50%, -50%) scale({scale})"
  >
    {@render children()}
  </div>
</div>

<style>
  .stage {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--bg);
  }
  .canvas {
    position: absolute;
    top: 50%;
    left: 50%;
    transform-origin: 50% 50%;
  }
</style>
