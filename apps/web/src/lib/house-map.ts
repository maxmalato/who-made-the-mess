// Aba Mapa (pedido do dono do projeto, 10/12/2026): o mapa fixo da casa com o que a própria
// pessoa já sabe. Lê só o mapa (dados públicos) e a SeatView da própria pessoa: a sala onde ela
// está (ou para onde anda), as salas das tarefas dela que faltam, o nível de cada sala, as portas
// trancadas que ela vê da própria sala e as passagens secretas (públicas desde 10/12/2026: todos
// sabem onde ficam; só os Traquinas usam).
// Nunca mostra onde as outras pessoas estão (a SeatView nem tem essa informação).
import type {
  Level,
  MansionMap,
  PrankType,
  PublicAlarm,
  RoomId,
  SeatView,
} from '@who-made-the-mess/engine'

export interface MapRoom {
  id: RoomId
  row: number
  col: number
  level: Level
  /** A pessoa está nesta sala (e não está andando para outra). */
  here: boolean
  /** A pessoa está andando para esta sala. */
  goingTo: boolean
  /** Tarefas da pessoa que faltam nesta sala (de fachada, para os Traquinas). */
  tasksLeft: number
}

export interface MapLink {
  a: RoomId
  b: RoomId
  /** Porta trancada vista da própria sala. */
  locked: boolean
}

export interface HouseMap {
  rows: number
  cols: number
  rooms: MapRoom[]
  doors: MapLink[]
  /** Passagens secretas: todos veem, só os Traquinas usam. */
  passages: MapLink[]
}

export function houseMap(view: SeatView, map: MansionMap): HouseMap {
  const going = view.me.movingTo?.room ?? null
  const left = new Map<RoomId, number>()
  for (const t of view.tasks) if (!t.done) left.set(t.room, (left.get(t.room) ?? 0) + 1)
  const rooms = map.rooms.map((r) => ({
    id: r.id,
    row: r.grid[0],
    col: r.grid[1],
    level: r.level,
    here: going === null && r.id === view.me.room,
    goingTo: r.id === going,
    tasksLeft: left.get(r.id) ?? 0,
  }))
  // Só a própria sala diz quais portas estão trancadas agora.
  const lockedFromHere = new Set(
    going === null ? view.room.doors.filter((d) => d.locked).map((d) => d.to) : [],
  )
  const doors = map.doors.map(([a, b]) => ({
    a,
    b,
    locked:
      (a === view.me.room && lockedFromHere.has(b)) ||
      (b === view.me.room && lockedFromHere.has(a)),
  }))
  const passages = map.secretPassages.map(([a, b]) => ({ a, b, locked: false }))
  return {
    rows: Math.max(...rooms.map((r) => r.row)) + 1,
    cols: Math.max(...rooms.map((r) => r.col)) + 1,
    rooms,
    doors,
    passages,
  }
}

// ---------- Mapa da mesa (TV) ----------
// Só dados públicos: o mapa fixo e os alarmes. Nunca recebe a posição de ninguém, e a porta
// trancada não aparece (o alarme público não diz qual porta é).

/** Estação de conserto de cada travessura (a Porta trancada não tem conserto). */
const REPAIR_STATION: Partial<Record<PrankType, 'valve' | 'fuses'>> = {
  breakdown: 'valve',
  blackout: 'fuses',
}

/** Salas onde se conserta a travessura, na ordem do mapa (vazio para a Porta trancada). */
export function repairRooms(map: MansionMap, prank: PrankType): RoomId[] {
  const kind = REPAIR_STATION[prank]
  if (!kind) return []
  return map.rooms.filter((r) => r.stations.some((s) => s.kind === kind)).map((r) => r.id)
}

export interface TableMapRoom {
  id: RoomId
  row: number
  col: number
  level: Level
  /** Travessura que se conserta aqui agora (sala em destaque), ou null. */
  repair: PrankType | null
}

export interface TableMap {
  rows: number
  cols: number
  rooms: TableMapRoom[]
  doors: MapLink[]
  passages: MapLink[]
}

export function tableMap(map: MansionMap, alarms: readonly PublicAlarm[]): TableMap {
  const repair = new Map<RoomId, PrankType>()
  for (const a of alarms) for (const id of repairRooms(map, a.prank)) repair.set(id, a.prank)
  const rooms = map.rooms.map((r) => ({
    id: r.id,
    row: r.grid[0],
    col: r.grid[1],
    level: r.level,
    repair: repair.get(r.id) ?? null,
  }))
  return {
    rows: Math.max(...rooms.map((r) => r.row)) + 1,
    cols: Math.max(...rooms.map((r) => r.col)) + 1,
    rooms,
    doors: map.doors.map(([a, b]) => ({ a, b, locked: false })),
    passages: map.secretPassages.map(([a, b]) => ({ a, b, locked: false })),
  }
}

// ---------- Desenho (comum ao celular e à mesa) ----------

export interface Cell {
  row: number
  col: number
}

/** Medidas do desenho em unidades do SVG. */
export interface MapGeometry {
  /** Margem dos lados, para as passagens secretas. */
  side: number
  top: number
  w: number
  h: number
  gap: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const cellX = (g: MapGeometry, c: Cell): number => g.side + c.col * (g.w + g.gap)
export const cellY = (g: MapGeometry, c: Cell): number => g.top + c.row * (g.h + g.gap)

/** Porta: um retângulo no vão entre duas salas vizinhas (null se não forem vizinhas). */
export function doorRect(g: MapGeometry, a: Cell, b: Cell, thick: number): Rect | null {
  if (a.row === b.row && Math.abs(a.col - b.col) === 1) {
    const left = a.col < b.col ? a : b
    return { x: cellX(g, left) + g.w, y: cellY(g, left) + g.h / 2 - thick / 2, w: g.gap, h: thick }
  }
  if (a.col === b.col && Math.abs(a.row - b.row) === 1) {
    const up = a.row < b.row ? a : b
    return { x: cellX(g, up) + g.w / 2 - thick / 2, y: cellY(g, up) + g.h, w: thick, h: g.gap }
  }
  return null
}

/** Passagem secreta: curva por fora da casa (salas na mesma coluna da borda) ou linha reta. */
export function passagePath(g: MapGeometry, a: Cell, b: Cell, inset: number): string {
  const ax = cellX(g, a)
  const bx = cellX(g, b)
  const ay = cellY(g, a) + g.h / 2
  const by = cellY(g, b) + g.h / 2
  if (a.col === b.col) {
    const left = a.col === 0
    const sx = left ? ax : ax + g.w
    const out = left ? sx - g.side + inset : sx + g.side - inset
    return `M ${sx} ${ay} C ${out} ${ay}, ${out} ${by}, ${sx} ${by}`
  }
  return `M ${ax + g.w / 2} ${ay} L ${bx + g.w / 2} ${by}`
}

/** Quebra o nome em até 2 linhas, o mais equilibradas possível (o SVG não quebra texto). */
export function nameLines(name: string, maxOneLine: number): string[] {
  const words = name.split(' ')
  if (words.length === 1 || name.length <= maxOneLine) return [name]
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
