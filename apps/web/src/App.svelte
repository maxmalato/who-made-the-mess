<script lang="ts">
  import { pickLocale } from '@who-made-the-mess/content'
  import { isRoomCode } from '@who-made-the-mess/protocol'
  import { makeText } from './game/text.ts'
  import { codeFromPath } from './lib/links.ts'
  import { canShowTable, currentDevice } from './lib/table.ts'
  import HomePage from './online/HomePage.svelte'
  import JoinPage from './online/JoinPage.svelte'
  import RoomPage from './online/RoomPage.svelte'

  const locale = pickLocale(navigator.languages)
  document.documentElement.lang = locale
  const tx = makeText(locale)

  // Sandbox, rede local e galeria de telas: só em desenvolvimento (`vite dev`). No build de
  // produção, `import.meta.env.DEV` é falso e o import dinâmico some junto com esse código.
  const SANDBOX_ROUTES = ['#/sandbox', '#/host', '#/play']
  // Endereço curto (`site/CODIGO`, o do QR): vira a entrada na sala, sem recarregar.
  const shortCode = codeFromPath(location.pathname)
  if (shortCode) history.replaceState(null, '', `/#/join/${shortCode}`)
  // A mesa só abre em tela grande (CLAUDE.md, Qualidade). Num celular, `#/table/CODIGO` vira a
  // entrada como jogador, com um aviso.
  let tableTooSmall = $state(false)
  function checkRoute(hash: string): string {
    const m = /^#\/table\/([^/?]+)$/.exec(hash)
    if (!m || canShowTable(currentDevice())) return hash
    tableTooSmall = true
    const join = `#/join/${m[1] as string}`
    history.replaceState(null, '', join)
    return join
  }
  let route = $state(checkRoute(location.hash))
  const sandbox = $derived(
    import.meta.env.DEV && (SANDBOX_ROUTES.includes(route) || route.startsWith('#/screens')),
  )
  /** Sala aberta pela rota: `#/join/CODIGO` (celular) ou `#/table/CODIGO` (mesa). */
  const room = $derived.by(() => {
    const m = /^#\/(join|table)\/([^/?]+)$/.exec(route)
    if (!m || !isRoomCode(m[2])) return null
    return { role: m[1] === 'table' ? ('table' as const) : ('seat' as const), code: m[2] as string }
  })
</script>

<svelte:window onhashchange={() => (route = checkRoute(location.hash))} />

{#if sandbox && import.meta.env.DEV}
  {#await import('./sandbox/Router.svelte') then { default: Router }}
    <Router {route} {locale} />
  {/await}
{:else if room}
  {#key `${room.role}:${room.code}`}
    <RoomPage
      code={room.code}
      role={room.role}
      {tx}
      notice={tableTooSmall ? tx.t('room.tableTooSmall') : null}
    />
  {/key}
{:else if route.startsWith('#/join')}
  <JoinPage {tx} />
{:else}
  <HomePage {tx} />
  {#if import.meta.env.DEV}
    <p class="dev">
      Desenvolvimento: <a href="#/sandbox">sandbox</a> · <a href="#/host">mesa (rede local)</a> ·
      <a href="#/play">celular (rede local)</a> · <a href="#/screens">galeria de telas</a>
    </p>
  {/if}
{/if}

<style>
  .dev {
    margin: 0;
    padding: 12px;
    text-align: center;
  }
  .dev a {
    color: #5ec8ff;
  }
</style>
