<script lang="ts">
  // Aba Mapa: a casa em 3 × 3 salas, em pé, só para ver. Mostra o que a pessoa já sabe: onde ela
  // está, as salas das tarefas que faltam, o nível de cada sala, as portas trancadas vistas da
  // própria sala e as passagens secretas (todos veem; só os Traquinas usam). Nunca mostra onde
  // estão os outros.
  // Desenho em SVG (sem recursos de CSS novos; spec, seção 2).
  import { gameData } from '@who-made-the-mess/content'
  import type { RoomId, SeatView } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import { houseMap, type MapLink, type MapRoom } from '../../lib/house-map.ts'

  interface Props {
    view: SeatView
    tx: Text
  }
  let { view, tx }: Props = $props()
  const uid = $props.id()

  // Medidas do desenho (unidades do viewBox).
  const SIDE = 18 // margem dos lados, para as passagens secretas
  const TOP = 4
  const W = 78
  const H = 92
  const GAP = 15
  const m = $derived(houseMap(view, gameData.map))
  const width = $derived(SIDE * 2 + m.cols * W + (m.cols - 1) * GAP)
  const height = $derived(TOP * 2 + m.rows * H + (m.rows - 1) * GAP)
  const byId = $derived(new Map(m.rooms.map((r) => [r.id, r])))
  const x = (r: MapRoom): number => SIDE + r.col * (W + GAP)
  const y = (r: MapRoom): number => TOP + r.row * (H + GAP)
  const points = gameData.rules.points

  /** Quebra o nome em até 2 linhas (o SVG não quebra texto sozinho). */
  function lines(name: string): string[] {
    const words = name.split(' ')
    if (words.length === 1 || name.length <= 10) return [name]
    let best = [name]
    let bestLong = Infinity
    for (let i = 1; i < words.length; i++) {
      const parts = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
      const long = Math.max(parts[0]?.length ?? 0, parts[1]?.length ?? 0)
      if (long < bestLong) {
        best = parts
        bestLong = long
      }
    }
    return best
  }
  const nameSize = (line: string): number => (line.length > 10 ? 10.5 : 12)

  /** Porta: um retângulo no vão entre duas salas vizinhas. */
  function door(d: MapLink): { x: number; y: number; w: number; h: number } | null {
    const a = byId.get(d.a)
    const b = byId.get(d.b)
    if (!a || !b) return null
    if (a.row === b.row && Math.abs(a.col - b.col) === 1) {
      const left = a.col < b.col ? a : b
      return { x: x(left) + W, y: y(left) + H / 2 - 9, w: GAP, h: 18 }
    }
    if (a.col === b.col && Math.abs(a.row - b.row) === 1) {
      const up = a.row < b.row ? a : b
      return { x: x(up) + W / 2 - 9, y: y(up) + H, w: 18, h: GAP }
    }
    return null
  }

  /** Passagem secreta: curva por fora da casa (salas na mesma coluna) ou linha reta. */
  function passage(p: MapLink): string {
    const a = byId.get(p.a)
    const b = byId.get(p.b)
    if (!a || !b) return ''
    if (a.col === b.col) {
      const left = a.col === 0
      const sx = left ? x(a) : x(a) + W
      const out = left ? sx - SIDE + 3 : sx + SIDE - 3
      const ay = y(a) + H / 2
      const by = y(b) + H / 2
      return `M ${sx} ${ay} C ${out} ${ay}, ${out} ${by}, ${sx} ${by}`
    }
    return `M ${x(a) + W / 2} ${y(a) + H / 2} L ${x(b) + W / 2} ${y(b) + H / 2}`
  }

  const name = (id: RoomId): string => tx.room(id)
  const here = $derived(m.rooms.find((r) => r.here) ?? null)
  const going = $derived(m.rooms.find((r) => r.goingTo) ?? null)
  const withTasks = $derived(m.rooms.filter((r) => r.tasksLeft > 0))
  const locked = $derived(m.doors.filter((d) => d.locked))
  const link = (d: MapLink): string => `${name(d.a)} ↔ ${name(d.b)}`
</script>

<div class="map">
  <h2 class="label title">{tx.t('map.title')}</h2>
  <svg
    viewBox="0 0 {width} {height}"
    role="img"
    aria-labelledby="{uid}-facts"
    preserveAspectRatio="xMidYMin meet"
  >
    {#each m.doors as d (`${d.a}-${d.b}`)}
      {@const r = door(d)}
      {#if r}
        <rect
          class="door"
          class:locked={d.locked}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          rx="3"
        />
      {/if}
    {/each}
    {#each m.passages as p (`${p.a}-${p.b}`)}
      <path class="passage" d={passage(p)} />
    {/each}
    {#each m.rooms as r (r.id)}
      <g class="room" class:here={r.here} class:going={r.goingTo}>
        <rect class="box" x={x(r)} y={y(r)} width={W} height={H} rx="12" />
        <rect class="lvl {r.level}" x={x(r) + 6} y={y(r) + 6} width={W - 12} height="17" rx="8" />
        <text class="lvl-text" x={x(r) + W / 2} y={y(r) + 18.5}>{tx.level(r.level)}</text>
        {#each lines(name(r.id)) as line, i (i)}
          <text class="name" x={x(r) + W / 2} y={y(r) + 40 + i * 14} font-size={nameSize(line)}>
            {line}
          </text>
        {/each}
        {#if r.here || r.goingTo}
          <text class="you" x={x(r) + W / 2} y={y(r) + 70}>
            {tx.t(r.here ? 'map.you' : 'map.going')}
          </text>
        {/if}
        {#if r.tasksLeft > 0}
          <text class="tasks" x={x(r) + W / 2} y={y(r) + 85}>
            {tx.tf('map.tasks', { n: r.tasksLeft })}
          </text>
        {/if}
      </g>
    {/each}
  </svg>

  <ul class="plain facts" id="{uid}-facts">
    <li>
      {#if here}
        {tx.tf('map.youAre', { room: name(here.id) })}
      {:else if going}
        {tx.tf('map.goingTo', { room: name(going.id) })}
      {/if}
    </li>
    <li>
      {#if withTasks.length > 0}
        {tx.tf(view.me.side === 'trickster' ? 'map.decoysIn' : 'map.tasksIn', {
          list: withTasks.map((r) => `${name(r.id)} (${r.tasksLeft})`).join(', '),
        })}
      {:else}
        {tx.t('map.noTasks')}
      {/if}
    </li>
    {#if locked.length > 0}
      <li class="warn">{tx.tf('map.locked', { list: locked.map(link).join(', ') })}</li>
    {/if}
    {#if m.passages.length > 0}
      <li class="secret">{tx.tf('map.passages', { list: m.passages.map(link).join(', ') })}</li>
    {/if}
    <li class="muted">
      {tx.tf('map.levels', {
        easy: tx.levelPoints('easy', points.easy),
        medium: tx.levelPoints('medium', points.medium),
        hard: tx.levelPoints('hard', points.hard),
      })}
    </li>
  </ul>
</div>

<style>
  .map {
    padding-top: 4px;
  }
  .title {
    margin: 8px 0 10px;
    font-size: 1.25rem;
  }
  svg {
    display: block;
    width: 100%;
    max-width: 440px;
    height: auto;
    margin: 0 auto;
  }
  .box {
    fill: var(--panel);
    stroke: var(--border);
    stroke-width: 2.5;
  }
  .here .box {
    fill: var(--panel-2);
    stroke: var(--yellow);
    stroke-width: 5;
  }
  .going .box {
    stroke: var(--yellow);
    stroke-width: 3;
    stroke-dasharray: 7 5;
  }
  .lvl.easy {
    fill: var(--easy);
  }
  .lvl.medium {
    fill: var(--medium);
  }
  .lvl.hard {
    fill: var(--hard);
  }
  text {
    text-anchor: middle;
  }
  .lvl-text {
    fill: var(--ink);
    font-size: 10.5px;
    font-weight: 800;
  }
  .name {
    fill: var(--text);
    font-family: var(--font-title);
    font-weight: 600;
  }
  .you {
    fill: var(--yellow);
    font-size: 11px;
    font-weight: 800;
  }
  .tasks {
    fill: var(--accent-2);
    font-size: 10.5px;
    font-weight: 800;
  }
  .door {
    fill: var(--door);
  }
  .door.locked {
    fill: var(--alarm);
  }
  .passage {
    fill: none;
    stroke: var(--pink);
    stroke-width: 3;
    stroke-dasharray: 6 5;
  }
  .facts {
    max-width: 440px;
    margin: 14px auto 0;
    line-height: 1.45;
  }
  .facts li {
    margin-bottom: 6px;
  }
  .warn {
    color: var(--alarm);
    font-weight: 800;
  }
  .secret {
    color: var(--pink);
    font-weight: 800;
  }
</style>
