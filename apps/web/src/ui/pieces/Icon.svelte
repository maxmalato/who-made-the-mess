<script lang="ts" module>
  import type { PrankType } from '@who-made-the-mess/engine'
  // Ícones em SVG (traço simples, 24 × 24). Sempre acompanham um texto: nunca são a única pista.
  export const ICONS = {
    bell: 'M6 17h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v5L6 17Z M10 19.5a2 2 0 0 0 4 0',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v9H5Z M12 14.5v2.5',
    door: 'M6 21V4h10v17 M4 21h16 M13 12.5h.01',
    bolt: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z',
    valve: 'M12 4v4 M8 4h8 M4 12h16 M4 16h16 M4 12v4 M20 12v4 M12 8v4',
    fuse: 'M8 3h8v18H8Z M8 8h8 M8 16h8 M12 3V1 M12 23v-2',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
    board: 'M4 4h16v12H4Z M8 20h8 M12 16v4 M7 8h4 M7 11h7',
    clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 7v5l3 2',
    check: 'M4 12.5 9.5 18 20 6',
    passage: 'M4 20V10l8-6 8 6v10 M9 20v-6h6v6',
    mask: 'M3 8c3-2 15-2 18 0 0 6-3 10-9 10S3 14 3 8Z M8 11h2 M14 11h2',
    scare: 'M12 3 2 20h20L12 3Z M12 10v4 M12 17h.01',
    chat: 'M4 5h16v11H9l-5 4V5Z',
    house: 'M3 11 12 4l9 7 M5 10v10h14V10',
    signal: 'M3 9a13 13 0 0 1 18 0 M6 12.5a8 8 0 0 1 12 0 M9.5 16a3 3 0 0 1 5 0 M3 3l18 18',
    robot: 'M6 8h12v11H6Z M12 4v4 M9 13h.01 M15 13h.01 M10 16h4 M3 12v3 M21 12v3',
    star: 'M12 3l2.7 5.6 6.2.9-4.5 4.4 1 6.1L12 17l-5.5 3 1-6.1L3 9.5l6.2-.9L12 3Z',
    person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M4 21c1-4 4-6 8-6s7 2 8 6',
    back: 'M15 5 8 12l7 7',
    sound: 'M4 9h4l5-4v14l-5-4H4Z M16.5 9a4 4 0 0 1 0 6 M19 6.5a7.5 7.5 0 0 1 0 11',
    soundOff: 'M4 9h4l5-4v14l-5-4H4Z M16 9.5l5 5 M21 9.5l-5 5',
  } as const
  export type IconName = keyof typeof ICONS

  /** Ícone de cada travessura (alarme, mapa da mesa). */
  export const PRANK_ICON: Record<PrankType, IconName> = {
    breakdown: 'valve',
    blackout: 'bolt',
    doorLock: 'lock',
  }
</script>

<script lang="ts">
  interface Props {
    name: IconName
    size?: number
  }
  let { name, size = 22 }: Props = $props()
</script>

<svg
  class="icon"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  aria-hidden="true"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d={ICONS[name]} />
</svg>

<style>
  .icon {
    flex: none;
    vertical-align: -0.2em;
  }
</style>
