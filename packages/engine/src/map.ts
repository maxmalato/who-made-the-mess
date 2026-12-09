// Consultas sobre o mapa (dados de packages/content). Puras.
import type { Door, Effect, MansionMap, RoomDef, RoomId, StationDef, StationId } from './types.ts'

/** Porta normalizada (salas em ordem alfabética). */
export function door(a: RoomId, b: RoomId): Door {
  return a < b ? [a, b] : [b, a]
}

export function sameDoor(x: Door, y: Door): boolean {
  return x[0] === y[0] && x[1] === y[1]
}

export function roomDef(map: MansionMap, room: RoomId): RoomDef {
  const def = map.rooms.find((r) => r.id === room)
  if (!def) throw new Error(`Sala desconhecida: ${room}`)
  return def
}

export function stationDef(map: MansionMap, station: StationId): StationDef | null {
  for (const room of map.rooms) {
    const found = room.stations.find((s) => s.id === station)
    if (found) return found
  }
  return null
}

export function allStations(map: MansionMap): StationDef[] {
  return map.rooms.flatMap((r) => r.stations)
}

export function hasDoor(map: MansionMap, a: RoomId, b: RoomId): boolean {
  const d = door(a, b)
  return map.doors.some((x) => sameDoor(x, d))
}

export function isDoorLocked(effects: readonly Effect[], a: RoomId, b: RoomId): boolean {
  const d = door(a, b)
  return effects.some((e) => e.kind === 'doorLock' && sameDoor(e.door, d))
}

/** Salas vizinhas por porta (trancadas ou não). */
export function doorNeighbors(map: MansionMap, room: RoomId): RoomId[] {
  return map.doors.flatMap(([a, b]) => (a === room ? [b] : b === room ? [a] : []))
}

/** Salas alcançáveis por porta livre (considera Porta trancada). */
export function neighbors(map: MansionMap, room: RoomId, effects: readonly Effect[]): RoomId[] {
  return doorNeighbors(map, room).filter((other) => !isDoorLocked(effects, room, other))
}

export function secretPassageFrom(map: MansionMap, room: RoomId): RoomId | null {
  for (const [a, b] of map.secretPassages) {
    if (a === room) return b
    if (b === room) return a
  }
  return null
}
