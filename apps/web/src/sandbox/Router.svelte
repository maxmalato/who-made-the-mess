<script lang="ts">
  // Rotas do sandbox (só desenvolvimento). Fora do `vite dev`, este arquivo nem entra no build.
  import type { Locale } from '@who-made-the-mess/content'
  import HostPage from './HostPage.svelte'
  import PlayPage from './PlayPage.svelte'
  import SandboxPage from './SandboxPage.svelte'
  import ScreensPage from '../screens/ScreensPage.svelte'

  let { route, locale }: { route: string; locale: Locale } = $props()
</script>

{#if route.startsWith('#/screens')}
  <ScreensPage {route} />
{:else if route === '#/host'}
  <HostPage {locale} />
{:else if route === '#/play'}
  <PlayPage {locale} />
{:else}
  <SandboxPage {locale} />
{/if}
