// Aba Mapa (pedido do dono do projeto, 10/12/2026): o mapa fixo da casa com o que a própria
// pessoa já sabe. Lê só o mapa (dados públicos) e a SeatView da própria pessoa: a sala onde ela
// está (ou para onde anda), as salas das tarefas dela que faltam, o nível de cada sala, as portas
// trancadas que ela vê da própria sala e, só para os Traquinas, as passagens secretas.
// Nunca mostra onde as outras pessoas estão (a SeatView nem tem essa informação).
import type { Level, MansionMap, RoomId, SeatView } from '@who-made-the-mess/engine'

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
  /** Passagens secretas: só para os Traquinas (vazio para os Moradores). */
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
  const passages =
    view.me.side === 'trickster'
      ? map.secretPassages.map(([a, b]) => ({ a, b, locked: false }))
      : []
  return {
    rows: Math.max(...rooms.map((r) => r.row)) + 1,
    cols: Math.max(...rooms.map((r) => r.col)) + 1,
    rooms,
    doors,
    passages,
  }
}
