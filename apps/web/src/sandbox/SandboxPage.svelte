<script lang="ts">
  // Sandbox local (só desenvolvimento): mesa + todos os celulares lado a lado, ligados ao
  // MESMO motor em memória, com relógio acelerável e pausável. Serve para testar sozinho;
  // para jogar com pessoas de verdade, use o modo em rede local (#/host e #/play).
  import { gameData, type Locale } from '@who-made-the-mess/content'
  import type { SeatId } from '@who-made-the-mess/engine'
  import { onDestroy } from 'svelte'
  import { LocalConnection } from './connection.svelte.ts'
  import { SandboxHost, defaultOptions, type ClockState } from './host.ts'
  import { makeText } from './text.ts'
  import Controls from './ui/Controls.svelte'
  import Phone from './ui/Phone.svelte'
  import Table from './ui/Table.svelte'
  import './style.css'

  let { locale }: { locale: Locale } = $props()
  const tx = $derived(makeText(locale))

  const host = new SandboxHost(gameData)
  let options = $state(defaultOptions(gameData))
  let game = $state(0)
  let clock = $state<ClockState | null>(null)
  let table = $state<LocalConnection | null>(null)
  let phones = $state<{ seat: SeatId; conn: LocalConnection; bot: boolean }[]>([])

  host.subscribe(() => {
    clock = host.clockState()
    for (const p of phones) p.bot = host.isBot(p.seat)
  })

  function start(next: typeof options): void {
    table?.close()
    for (const p of phones) p.conn.close()
    // Por padrão, só o assento 1 é jogado à mão; os outros são bots (troque em cada celular).
    host.start(
      next,
      Array.from({ length: next.seats - 1 }, (_, i) => i + 1),
    )
    table = new LocalConnection(host, 'table')
    phones = (host.state?.seatOrder ?? []).map((seat) => ({
      seat,
      conn: new LocalConnection(host, seat),
      bot: host.isBot(seat),
    }))
    game++
  }

  onDestroy(() => host.stop())
</script>

<main class="sandbox">
  <h1>Sandbox · protótipo de sensação</h1>
  <p class="warn">
    Ferramenta de desenvolvimento: aqui você vê todos os celulares, então a informação escondida não
    vale. Para jogar com pessoas, abra <a href="#/host">#/host</a> (mesa) e
    <a href="#/play">#/play</a> (um celular por pessoa).
  </p>
  <Controls
    bind:options
    {clock}
    started={game > 0}
    onstart={start}
    onspeed={(s) => host.setSpeed(s)}
    onpause={(p) => host.setPaused(p)}
  />
  {#key game}
    {#if table}
      <h2>Mesa</h2>
      <Table conn={table} {tx} />
      <h2>Celulares</h2>
      <div class="phones">
        {#each phones as p (p.seat)}
          <div class="slot">
            <label class="botswitch">
              <input
                type="checkbox"
                checked={p.bot}
                onchange={(e) => host.setBot(p.seat, e.currentTarget.checked)}
              />
              bot joga este assento
            </label>
            <Phone conn={p.conn} {tx} />
          </div>
        {/each}
      </div>
    {/if}
  {/key}
</main>

<style>
  .sandbox {
    padding: 12px;
  }
  h1 {
    font-size: 1.4rem;
    margin: 0 0 6px;
  }
  .warn {
    color: #ffc857;
  }
  .warn a {
    color: #5ec8ff;
  }
  .phones {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .slot {
    width: 380px;
    margin: 0 12px 12px 0;
  }
  .botswitch {
    display: block;
    margin-bottom: 4px;
    color: #b9c0ee;
  }
</style>
