<script lang="ts">
  // Galeria de telas (só desenvolvimento): cada tela do jogo montada com um estado real do
  // motor, em PT-BR e em inglês, no celular, no tablet deitado e na mesa. Serve para o dono do
  // projeto aprovar as telas e para o teste de acessibilidade (axe) passar por todas.
  // Endereço: #/screens/<id>/<idioma>/<aparelho>, por exemplo #/screens/room/en/tablet.
  import { LOCALES, type Locale } from '@who-made-the-mess/content'
  import { makeText } from '../game/text.ts'
  import JoinScreen from '../ui/lobby/JoinScreen.svelte'
  import PhoneLobby from '../ui/lobby/PhoneLobby.svelte'
  import ServerFull from '../ui/lobby/ServerFull.svelte'
  import TableLobby from '../ui/lobby/TableLobby.svelte'
  import PhoneScreen from '../ui/phone/PhoneScreen.svelte'
  import RoleReveal from '../ui/phone/RoleReveal.svelte'
  import TableScreen from '../ui/table/TableScreen.svelte'
  import { FIXTURES, type Shot } from './fixtures.ts'

  let { route }: { route: string } = $props()

  type Device = 'phone' | 'tablet'
  const GROUPS = {
    lobby: 'Entrada e lobby',
    role: 'Papel',
    game: 'Casa em jogo',
    pranks: 'Travessuras, sustos e consertos',
    puzzles: 'Puzzles e ajuda',
    meeting: 'Reunião e votação',
    end: 'Fim da partida',
    table: 'Mesa (TV ou notebook)',
  } as const

  const parts = $derived(route.replace(/^#\/screens\/?/, '').split('/'))
  const id = $derived(FIXTURES.some((f) => f.id === parts[0]) ? parts[0] : FIXTURES[0]?.id)
  const locale = $derived<Locale>(
    LOCALES.includes(parts[1] as Locale) ? (parts[1] as Locale) : 'pt-BR',
  )
  const device = $derived<Device>(parts[2] === 'tablet' ? 'tablet' : 'phone')
  const tx = $derived(makeText(locale))
  const fixture = $derived(FIXTURES.find((f) => f.id === id))

  $effect(() => {
    document.documentElement.lang = locale
  })

  const shot = $derived.by((): { ok: true; shot: Shot } | { ok: false; error: string } => {
    if (!fixture) return { ok: false, error: 'tela desconhecida' }
    try {
      return { ok: true, shot: fixture.make() }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
  })

  const href = (to: { id?: string; locale?: Locale; device?: Device }): string =>
    `#/screens/${to.id ?? id}/${to.locale ?? locale}/${to.device ?? device}`

  const isTable = $derived(
    shot.ok && (shot.shot.kind === 'table' || shot.shot.kind === 'tableLobby'),
  )
</script>

<div class="gallery">
  <nav class="side" aria-label="Telas">
    <h1>Galeria de telas</h1>
    <p class="note">
      Só desenvolvimento. Cada tela usa um estado real do motor. <span class="new">Nova</span> = tela
      que não existia nos mockups.
    </p>
    <div class="switch" role="group" aria-label="Idioma">
      {#each LOCALES as l (l)}
        <a class="chip" href={href({ locale: l })} aria-current={l === locale ? 'true' : undefined}>
          {l === 'pt-BR' ? 'Português' : 'English'}
        </a>
      {/each}
    </div>
    <div class="switch" role="group" aria-label="Aparelho">
      <a
        class="chip"
        href={href({ device: 'phone' })}
        aria-current={device === 'phone' ? 'true' : undefined}
      >
        Celular
      </a>
      <a
        class="chip"
        href={href({ device: 'tablet' })}
        aria-current={device === 'tablet' ? 'true' : undefined}
      >
        Tablet deitado
      </a>
    </div>
    {#each Object.entries(GROUPS) as [g, label] (g)}
      <h2>{label}</h2>
      <ul>
        {#each FIXTURES.filter((f) => f.group === g) as f (f.id)}
          <li>
            <a href={href({ id: f.id })} aria-current={f.id === id ? 'page' : undefined}>
              {f.title}
              {#if f.isNew}<span class="new">Nova</span>{/if}
            </a>
          </li>
        {/each}
      </ul>
    {/each}
  </nav>

  <main class="view" data-screen={id}>
    {#if !shot.ok}
      <p class="error" role="alert">Não deu para montar a tela "{id}": {shot.error}</p>
    {:else}
      {#key `${id}/${locale}/${device}`}
        {@const s = shot.shot}
        <div class={isTable ? 'tv' : device === 'tablet' ? 'tablet' : 'frame'}>
          {#if s.kind === 'phone'}
            <PhoneScreen
              conn={s.conn}
              {tx}
              skipReveal={!s.reveal}
              initialTab={s.tab ?? 'room'}
              initialPeek={s.peek ?? false}
            />
          {:else if s.kind === 'role'}
            <div class="phone-shell"><RoleReveal view={s.view} {tx} open onready={() => {}} /></div>
          {:else if s.kind === 'table'}
            <TableScreen conn={s.conn} {tx} code={s.code ?? null} />
          {:else if s.kind === 'tableLobby'}
            <TableLobby lobby={s.lobby} {tx} />
          {:else if s.kind === 'phoneLobby'}
            <div class="phone-shell"><PhoneLobby lobby={s.lobby} {tx} isHost={s.host} /></div>
          {:else if s.kind === 'join'}
            <div class="phone-shell"><JoinScreen {tx} /></div>
          {:else}
            <div class="phone-shell"><ServerFull {tx} reason={s.reason} /></div>
          {/if}
        </div>
      {/key}
    {/if}
  </main>
</div>

<style>
  .gallery {
    display: flex;
    min-height: 100vh;
  }
  .side {
    flex: 0 0 300px;
    max-height: 100vh;
    overflow: auto;
    padding: 16px;
    border-right: 2px solid var(--border);
    background: var(--panel);
    font-size: 0.95rem;
  }
  .side h1 {
    margin: 0 0 6px;
    font-size: 1.3rem;
    color: var(--yellow);
  }
  .side h2 {
    margin: 16px 0 4px;
    font-size: 1rem;
    color: var(--text-2);
  }
  .note {
    margin: 0 0 10px;
    color: var(--text-3);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li a {
    display: block;
    padding: 6px 8px;
    border-radius: 8px;
    color: var(--text);
    text-decoration: none;
  }
  li a[aria-current='page'] {
    background: var(--panel-2);
    outline: 2px solid var(--yellow);
  }
  .new {
    display: inline-block;
    margin-left: 4px;
    padding: 0 6px;
    border-radius: 999px;
    background: var(--green);
    color: var(--ink);
    font-size: 0.75rem;
    font-weight: 700;
  }
  .switch {
    margin: 6px 0;
  }
  .chip {
    display: inline-block;
    margin: 0 4px 4px 0;
    padding: 6px 12px;
    border: 2px solid var(--border);
    border-radius: 999px;
    color: var(--text);
    text-decoration: none;
  }
  .chip[aria-current='true'] {
    border-color: var(--yellow);
    background: var(--yellow);
    color: var(--ink);
  }
  .view {
    flex: 1 1 auto;
    padding: 24px;
    overflow: auto;
  }
  .frame {
    width: 390px;
    height: 780px;
    overflow: auto;
    border: 3px solid var(--border);
    border-radius: 28px;
  }
  .tablet {
    width: 1024px;
    height: 720px;
    overflow: auto;
    border: 3px solid var(--border);
    border-radius: 24px;
  }
  .tv {
    width: 1024px;
    height: 576px;
  }
  .phone-shell {
    min-height: 100%;
    background: var(--bg);
  }
  .error {
    color: var(--alarm);
    font-weight: 700;
  }
</style>
