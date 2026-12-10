<script lang="ts">
  // Mapa da casa na mesa (mockup 18, aprovado em 10/12/2026): as 9 salas com o nível, as portas
  // e as passagens secretas. Só dados públicos: nenhuma pessoa aparece, e a porta trancada também
  // não (o alarme não diz qual é). Na Pane e no Apagão, a sala do conserto fica em destaque:
  // borda tracejada, ícone no canto e "Conserte aqui" (nunca só cor).
  // Desenho em SVG (Smart TV antiga; spec, seção 2).
  import type { MansionMap, PrankType, PublicAlarm, RoomId } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import {
    cellX,
    cellY,
    doorRect,
    nameLines,
    passagePath,
    tableMap,
    type MapGeometry,
    type MapLink,
    type Rect,
    type TableMapRoom,
  } from '../../lib/house-map.ts'
  import Icon, { type IconName } from '../pieces/Icon.svelte'

  interface Props {
    alarms: PublicAlarm[]
    tx: Text
    map: MansionMap
  }
  let { alarms, tx, map }: Props = $props()

  // Medidas em px do palco (1280 × 720). O alto de cima deixa espaço para o ícone do conserto.
  const WIDTH = 504
  const HEIGHT = 436
  const G: MapGeometry = { side: 28, top: 20, gap: 22, w: 0, h: 0 }
  G.w = (WIDTH - 2 * G.side - 2 * G.gap) / 3
  G.h = (HEIGHT - G.top - 4 - 2 * G.gap) / 3

  const ICON: Record<PrankType, IconName> = {
    breakdown: 'valve',
    blackout: 'bolt',
    doorLock: 'lock',
  }

  const m = $derived(tableMap(map, alarms))
  const byId = $derived(new Map(m.rooms.map((r) => [r.id, r])))
  const x = (r: TableMapRoom): number => cellX(G, r)
  const y = (r: TableMapRoom): number => cellY(G, r)
  const lines = (id: RoomId): string[] => nameLines(tx.room(id), 11)
  const nameSize = (line: string): number => (line.length > 11 ? 20 : 23)
  function nameTop(r: TableMapRoom): number {
    if (r.repair) return y(r) + 64
    return y(r) + (lines(r.id).length === 1 ? 82 : 72)
  }
  function door(d: MapLink): Rect | null {
    const a = byId.get(d.a)
    const b = byId.get(d.b)
    return a && b ? doorRect(G, a, b, 24) : null
  }
  function passage(p: MapLink): string {
    const a = byId.get(p.a)
    const b = byId.get(p.b)
    return a && b ? passagePath(G, a, b, 4) : ''
  }

  // Para o leitor de tela: o que o desenho mostra.
  const repairs = $derived(m.rooms.filter((r) => r.repair))
  const label = $derived(
    [
      tx.t('map.title'),
      tx.t('table.noPositions'),
      repairs.length > 0
        ? tx.tf('table.mapRepair', {
            places: repairs.map((r) => tx.inRoom(r.id)).join(` ${tx.t('ui.and')} `),
          })
        : '',
    ]
      .filter(Boolean)
      .join(' '),
  )
</script>

<div class="map">
  <svg width={WIDTH} height={HEIGHT} viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label={label}>
    {#each m.doors as d (`${d.a}-${d.b}`)}
      {@const r = door(d)}
      {#if r}<rect class="door" x={r.x} y={r.y} width={r.w} height={r.h} rx="4" />{/if}
    {/each}
    {#each m.passages as p (`${p.a}-${p.b}`)}
      <path class="passage" d={passage(p)} />
    {/each}
    {#each m.rooms as r (r.id)}
      <g class:fix={r.repair}>
        <rect class="box" x={x(r)} y={y(r)} width={G.w} height={G.h} rx="16" />
        <rect
          class="lvl {r.level}"
          x={x(r) + 10}
          y={y(r) + 10}
          width={G.w - 20}
          height="26"
          rx="13"
        />
        <text class="lvl-text" x={x(r) + G.w / 2} y={y(r) + 29}>{tx.level(r.level)}</text>
        {#each lines(r.id) as line, i (i)}
          <text class="name" x={x(r) + G.w / 2} y={nameTop(r) + i * 26} font-size={nameSize(line)}>
            {line}
          </text>
        {/each}
        {#if r.repair}
          <circle class="badge" cx={x(r) + G.w - 4} cy={y(r) + 4} r="19" />
          <g class="badge-icon" transform="translate({x(r) + G.w - 16} {y(r) - 8})">
            <Icon name={ICON[r.repair]} size={24} />
          </g>
          <text class="fix-text" x={x(r) + G.w / 2} y={y(r) + G.h - 14}>
            {tx.t('table.fixHere')}
          </text>
        {/if}
      </g>
    {/each}
  </svg>
  <p class="legend" aria-hidden="true">
    <span>{tx.t('table.noPositions')}</span>
    <span class="pass">
      <svg width="34" height="10" viewBox="0 0 34 10"><path d="M2 5 H32" /></svg>
      {tx.t('table.passage')}
    </span>
  </p>
</div>

<style>
  .map svg {
    display: block;
  }
  text {
    text-anchor: middle;
  }
  .box {
    fill: var(--panel);
    stroke: var(--border);
    stroke-width: 3;
  }
  .fix .box {
    fill: #3a2a3a;
    stroke: var(--alarm);
    stroke-width: 6;
    stroke-dasharray: 12 7;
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
  .lvl-text {
    fill: var(--ink);
    font-size: 18px;
    font-weight: 800;
  }
  .name {
    fill: var(--text);
    font-family: var(--font-title);
    font-weight: 600;
  }
  .fix-text {
    fill: var(--alarm);
    font-size: 18px;
    font-weight: 800;
  }
  .badge {
    fill: var(--alarm);
    stroke: var(--ink);
    stroke-width: 3;
  }
  .badge-icon {
    color: var(--ink);
  }
  .door {
    fill: var(--door);
  }
  .passage,
  .pass path {
    fill: none;
    stroke: var(--pink);
    stroke-width: 4;
    stroke-dasharray: 9 7;
  }
  .pass path {
    stroke-dasharray: 7 5;
  }
  .legend {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 6px 0 0;
    color: var(--text-2);
    font-size: 18px;
    font-weight: 700;
  }
  .pass {
    display: flex;
    align-items: center;
    color: var(--pink);
  }
  .pass svg {
    margin-right: 6px;
  }
</style>
