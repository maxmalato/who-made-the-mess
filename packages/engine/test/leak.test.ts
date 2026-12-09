// Teste de vazamento obrigatório (spec, seção 12), nos dois modos: mesa + celulares
// (visão da mesa e de cada assento) e só celulares (só as visões dos assentos).
import { describe, expect, it } from 'vitest'
import {
  advance,
  eventsFor,
  viewFor,
  type GameState,
  type SeatId,
  type Viewer,
} from '../src/index.ts'
import { act, data, sideOf, start, walkTo } from './support/fixtures.ts'
import { assertNoLeak } from './support/leak.ts'

const R = data.rules
const T0 = R.startProtectionMs + 1000

/** Estado com papéis, posições, tarefas, descansos, Apagão, sombra não achada e espiar. */
function busyState(revealRole: boolean) {
  let s = start(8, 3, { specialsOn: true, revealRole })
  const [t1, t2] = sideOf(s, 'trickster') as [SeatId, SeatId]
  const residents = sideOf(s, 'resident')
  const victim = residents.find((x) => s.players[x]?.special === null) as SeatId
  const watcher = residents.find((x) => s.players[x]?.special === 'watcher') as SeatId
  const reader = residents.find(
    (x) => x !== victim && x !== watcher && s.players[x]?.special === null,
  ) as SeatId
  let now = 0
  ;({ state: s, now } = walkTo(s, t1, 'garage', now))
  ;({ state: s, now } = walkTo(s, victim, 'garage', now))
  ;({ state: s, now } = walkTo(s, reader, 'library', now))
  now = Math.max(now, T0)
  s = advance(s, now).state
  s = act(s, t1, { type: 'scare', target: victim }, now).state
  s = act(s, t2, { type: 'prank', prank: 'blackout' }, now).state
  s = act(
    s,
    t2,
    {
      type: 'fake-task',
      station:
        s.players[t2]?.tasks.find((t) => t.station.startsWith('hall'))?.station ?? 'hall-coat-rack',
    },
    now,
  ).state
  s = act(s, watcher, { type: 'use-ability', ability: 'peek', room: 'garage' }, now).state
  s = act(s, reader, { type: 'use-presence-board' }, now).state
  return { s, t1, t2, victim, watcher, reader, now }
}

function checkAll(s: GameState, viewers: Viewer[]): void {
  for (const viewer of viewers) assertNoLeak(s, viewer, viewFor(s, viewer))
}

describe('vazamento', () => {
  for (const mode of ['mesa + celulares', 'só celulares'] as const) {
    for (const revealRole of [true, false]) {
      it(`nenhuma visão vaza (${mode}, revelação ${revealRole ? 'ligada' : 'desligada'})`, () => {
        const { s, victim, t1, t2, watcher, reader, now } = busyState(revealRole)
        const viewers: Viewer[] =
          mode === 'mesa + celulares' ? ['table', ...s.seatOrder] : [...s.seatOrder]
        checkAll(s, viewers)

        // Sombra não achada: ninguém fora da Garagem sabe; a mesa também não.
        for (const viewer of viewers) {
          if (viewer === victim || viewer === t1) continue
          const view = viewFor(s, viewer)
          const rest: Partial<typeof view> = { ...view }
          delete rest.roster
          if (viewer !== watcher) expect(JSON.stringify(rest)).not.toContain(`"${victim}"`)
        }
        // Apagão: o Vigia (Morador) espia a Garagem e vê "alguém"; o Traquinas vê nomes.
        expect(viewFor(s, watcher).peek?.people).toEqual([{ kind: 'someone' }])
        expect(viewFor(s, t2).room.people.every((p) => p.kind === 'person')).toBe(true)
        // Quadro de presença: só números.
        expect(
          Object.values(viewFor(s, reader).presenceBoard?.counts ?? {}).every(
            (n) => typeof n === 'number',
          ),
        ).toBe(true)

        // Reunião: chat chega a todos, votos individuais nunca.
        const leaveAt = now + R.presenceBoard.viewMs
        let m = act(s, reader, { type: 'move', to: 'hall' }, leaveAt).state
        m = advance(m, leaveAt + R.walkMs).state
        m = act(m, reader, { type: 'ring-bell' }, leaveAt + R.walkMs).state
        const chatAt = leaveAt + R.walkMs + R.meeting.openingMs
        const chat = act(m, reader, { type: 'chat', text: 'Eu estava na Biblioteca' }, chatAt)
        for (const viewer of viewers) {
          expect(
            eventsFor(chat.events, viewer).filter((e) => e.payload.type === 'chat-message'),
          ).toHaveLength(1)
        }
        m = advance(chat.state, chatAt + R.meeting.chatMs).state
        const voteAt = chatAt + R.meeting.chatMs
        m = act(m, reader, { type: 'vote', target: t1 }, voteAt).state
        checkAll(m, viewers)
        expect(JSON.stringify(viewFor(m, 'table'))).not.toContain('"votes"')
        m = advance(m, voteAt + R.meeting.voteMs).state
        checkAll(m, viewers)
        // Fim da partida: a lista de papéis aparece para todos.
        const end = advance(m, m.partyEndsAt + 1_000_000).state
        checkAll(end, viewers)
        expect(viewFor(end, 'table').result?.roles[t1]).toBe('trickster')
      })
    }
  }

  it('eventos dirigidos não chegam à mesa nem a quem está fora da sala', () => {
    const { s, t1 } = busyState(true)
    const victim2 = s.seatOrder.find(
      (x) =>
        s.players[x]?.alive && s.players[x]?.side === 'resident' && s.players[x]?.room === 'hall',
    ) as SeatId
    const t2 = sideOf(s, 'trickster').find((x) => x !== t1) as SeatId
    // t2 ainda está no Hall com outras pessoas; o susto é testemunhado só por elas.
    // Ainda durante o Apagão; t2 não tem descanso de susto.
    const now = s.now + 100
    const r = act(advance(s, now).state, t2, { type: 'scare', target: victim2 }, now)
    expect(eventsFor(r.events, 'table')).toEqual([])
    for (const seat of r.state.seatOrder) {
      const got = eventsFor(r.events, seat).filter((e) => e.payload.type === 'scare-witnessed')
      const wasInHall = s.players[seat]?.room === 'hall' && s.players[seat]?.movingTo === null
      expect(got.length > 0).toBe(wasInHall)
      // Durante o Apagão, Moradores não sabem quem foi.
      for (const e of got) {
        if (e.payload.type === 'scare-witnessed' && r.state.players[seat]?.side === 'resident') {
          expect(e.payload.actor).toBeNull()
        }
      }
    }
  })
})
