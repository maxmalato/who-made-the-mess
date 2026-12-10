import { describe, expect, it } from 'vitest'
import { gameData } from '@who-made-the-mess/content'
import type { PublicAlarm, SeatId, SeatView, TableView } from '@who-made-the-mess/engine'
import { houseMap, nameLines, repairRooms, tableMap } from '../src/lib/house-map.ts'
import { AFTER_PROTECTION, Scene } from '../src/screens/scene.ts'

const map = gameData.map
const viewOf = (s: Scene, seat: SeatId): SeatView => s.conn(seat).update?.view as SeatView

describe('aba Mapa', () => {
  it('Morador: as 9 salas, as portas, a própria sala e as tarefas que faltam', () => {
    const s = new Scene().at(AFTER_PROTECTION)
    const me = s.seat('resident')
    const view = viewOf(s.place(me, 'kitchen'), me)
    const m = houseMap(view, map)
    expect(m.rows).toBe(3)
    expect(m.cols).toBe(3)
    expect(m.rooms.map((r) => r.id).sort()).toEqual(map.rooms.map((r) => r.id).sort())
    expect(m.doors).toHaveLength(map.doors.length)
    expect(m.rooms.filter((r) => r.here).map((r) => r.id)).toEqual(['kitchen'])
    const left = view.tasks.filter((t) => !t.done).length
    expect(m.rooms.reduce((n, r) => n + r.tasksLeft, 0)).toBe(left)
    for (const r of m.rooms) expect(r.level).toBe(map.rooms.find((d) => d.id === r.id)?.level)
  })

  it('as passagens secretas aparecem para todos (só os Traquinas usam)', () => {
    const s = new Scene().at(AFTER_PROTECTION)
    const all = map.secretPassages.map(([a, b]) => [a, b])
    for (const seat of [s.seat('trickster'), s.seat('resident')]) {
      const m = houseMap(viewOf(s, seat), map)
      expect(m.passages.map((p) => [p.a, p.b])).toEqual(all)
    }
  })

  it('andando: marca o destino, e nenhuma sala como "aqui"', () => {
    const s = new Scene().at(AFTER_PROTECTION)
    const me = s.seat('resident')
    s.place(me, 'hall').do(me, { type: 'move', to: 'library' }).wait(500)
    const m = houseMap(viewOf(s, me), map)
    expect(m.rooms.filter((r) => r.here)).toEqual([])
    expect(m.rooms.filter((r) => r.goingTo).map((r) => r.id)).toEqual(['library'])
  })

  it('porta trancada: só a que a pessoa vê da própria sala', () => {
    const s = new Scene().at(AFTER_PROTECTION)
    const t = s.seat('trickster')
    const near = s.seat('resident', 0)
    const far = s.seat('resident', 1)
    s.place(near, 'hall').place(far, 'garage')
    s.do(t, { type: 'prank', prank: 'doorLock', door: ['hall', 'kitchen'] }).wait(1000)
    const locked = (seat: SeatId) =>
      houseMap(viewOf(s, seat), map)
        .doors.filter((d) => d.locked)
        .map((d) => [d.a, d.b])
    expect(locked(near)).toEqual([['hall', 'kitchen']])
    expect(locked(far)).toEqual([])
  })

  it('não depende de onde as outras pessoas estão', () => {
    const a = new Scene().at(AFTER_PROTECTION)
    const b = new Scene().at(AFTER_PROTECTION)
    const me = a.seat('resident')
    const other = a.seat('resident', 1)
    a.place(me, 'hall').place(other, 'attic')
    b.place(me, 'hall').place(other, 'garage')
    expect(houseMap(viewOf(a, me), map)).toEqual(houseMap(viewOf(b, me), map))
  })
})

describe('mapa da mesa', () => {
  const alarm = (prank: PublicAlarm['prank']): PublicAlarm =>
    ({ prank, endsAt: 1000 }) as PublicAlarm
  const repairs = (alarms: PublicAlarm[]): Record<string, string> =>
    Object.fromEntries(
      tableMap(map, alarms)
        .rooms.filter((r) => r.repair)
        .map((r) => [r.id, r.repair as string]),
    )

  it('sem travessura: as 9 salas, as portas e as passagens, nada em destaque', () => {
    const m = tableMap(map, [])
    expect(m.rooms).toHaveLength(9)
    expect(m.doors).toHaveLength(map.doors.length)
    expect(m.passages).toHaveLength(map.secretPassages.length)
    expect(m.rooms.every((r) => r.repair === null)).toBe(true)
    expect(m.doors.every((d) => !d.locked)).toBe(true)
  })

  it('Pane e Apagão destacam as salas do conserto; a Porta trancada não muda o mapa', () => {
    expect(repairRooms(map, 'breakdown')).toEqual(['attic', 'garage'])
    expect(repairRooms(map, 'blackout')).toEqual(['basement'])
    expect(repairRooms(map, 'doorLock')).toEqual([])
    expect(repairs([alarm('breakdown')])).toEqual({ attic: 'breakdown', garage: 'breakdown' })
    expect(repairs([alarm('blackout')])).toEqual({ basement: 'blackout' })
    expect(repairs([alarm('doorLock')])).toEqual({})
    expect(tableMap(map, [alarm('doorLock')]).doors.every((d) => !d.locked)).toBe(true)
    expect(repairs([alarm('breakdown'), alarm('blackout'), alarm('doorLock')])).toEqual({
      attic: 'breakdown',
      garage: 'breakdown',
      basement: 'blackout',
    })
  })

  it('a mesa com Porta trancada não sabe qual porta é', () => {
    const s = new Scene().at(AFTER_PROTECTION)
    s.do(s.seat('trickster'), { type: 'prank', prank: 'doorLock', door: ['hall', 'kitchen'] })
    const view = s.conn('table').update?.view as TableView
    expect(view.alarms.map((a) => a.prank)).toEqual(['doorLock'])
    expect(JSON.stringify(tableMap(map, view.alarms))).not.toContain('"locked":true')
  })

  it('quebra os nomes longos em duas linhas equilibradas', () => {
    expect(nameLines('Hall', 11)).toEqual(['Hall'])
    expect(nameLines('Sala de jantar', 11)).toEqual(['Sala de', 'jantar'])
    expect(nameLines('Quarto de hóspedes', 11)).toEqual(['Quarto de', 'hóspedes'])
    expect(nameLines('Conservatory', 11)).toEqual(['Conservatory'])
  })
})
