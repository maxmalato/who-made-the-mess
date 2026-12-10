import { describe, expect, it } from 'vitest'
import {
  advance,
  checkWin,
  eventsFor,
  nextDeadline,
  pointsFor,
  sanitizeChatText,
  tallyVotes,
  viewFor,
  voteWinner,
  type GameState,
  type Player,
  type SeatId,
} from '../src/index.ts'
import {
  act,
  data,
  reject,
  sideOf,
  solveTask,
  solvingAction,
  start,
  walkTo,
} from './support/fixtures.ts'

const R = data.rules
const AFTER_PROTECTION = R.startProtectionMs + 1000

function setup(n = 8, seed = 1, overrides = {}) {
  const s = start(n, seed, overrides)
  return { s, T: sideOf(s, 'trickster'), M: sideOf(s, 'resident') }
}

/** Avança o relógio e devolve só o estado. */
const at = (s: GameState, now: number): GameState => advance(s, now).state

/** Trickster e Morador a sós na Cozinha, depois do início protegido. */
function aloneInKitchen(n = 8, seed = 1) {
  const { s, T, M } = setup(n, seed)
  const t = T[0] as SeatId
  const m = M[0] as SeatId
  let state = act(s, t, { type: 'move', to: 'kitchen' }, AFTER_PROTECTION).state
  state = act(state, m, { type: 'move', to: 'kitchen' }, AFTER_PROTECTION).state
  state = at(state, AFTER_PROTECTION + R.walkMs)
  return { s: state, T, M, t, m, now: AFTER_PROTECTION + R.walkMs }
}

describe('andar entre salas', () => {
  it('leva walkMs e, durante a caminhada, a pessoa não está em nenhuma sala', () => {
    const { s, M } = setup()
    const [a, b] = M as [SeatId, SeatId]
    const r = act(s, a, { type: 'move', to: 'kitchen' }, 1000)
    expect(r.state.players[a]?.movingTo).toEqual({
      room: 'kitchen',
      arriveAt: 3000,
      viaPassage: false,
    })
    expect(viewFor(r.state, b).room.people.some((p) => p.kind === 'person' && p.seat === a)).toBe(
      false,
    )
    // Quem estava no Hall vê a pessoa sair; a mesa não.
    expect(eventsFor(r.events, b).map((e) => e.payload.type)).toContain('person-left')
    expect(eventsFor(r.events, 'table')).toEqual([])
    expect(nextDeadline(r.state)).toBe(3000)
    const arrived = at(r.state, 3000)
    expect(arrived.players[a]?.room).toBe('kitchen')
    expect(arrived.players[a]?.movingTo).toBeNull()
  })

  it('recusa sala sem porta, caminhada em andamento e porta trancada', () => {
    const { s, M, T } = setup()
    const a = M[0] as SeatId
    expect(reject(s, a, { type: 'move', to: 'attic' }, 0)).toBe('no-door')
    const moving = act(s, a, { type: 'move', to: 'kitchen' }, 0).state
    expect(reject(moving, a, { type: 'move', to: 'hall' }, 500)).toBe('already-moving')
    const locked = act(
      s,
      T[0] as SeatId,
      { type: 'prank', prank: 'doorLock', door: ['hall', 'kitchen'] },
      1000,
    ).state
    expect(reject(locked, a, { type: 'move', to: 'kitchen' }, 1000)).toBe('door-locked')
    expect(viewFor(locked, a).room.doors.find((d) => d.to === 'kitchen')?.locked).toBe(true)
    const unlocked = at(locked, 1000 + R.pranks.doorLock.durationMs)
    expect(unlocked.effects).toEqual([])
    expect(
      act(unlocked, a, { type: 'move', to: 'kitchen' }, 1000 + R.pranks.doorLock.durationMs).state
        .players[a]?.movingTo,
    ).not.toBeNull()
  })

  it('aplica vários prazos vencidos de uma vez, em ordem', () => {
    const { s, M } = setup()
    let state = act(s, M[0] as SeatId, { type: 'move', to: 'kitchen' }, 0).state
    state = act(state, M[1] as SeatId, { type: 'move', to: 'library' }, 500).state
    const r = advance(state, 10_000)
    expect(r.state.players[M[0] as SeatId]?.room).toBe('kitchen')
    expect(r.state.players[M[1] as SeatId]?.room).toBe('library')
    expect(r.state.now).toBe(10_000)
    // Aplicar de novo no mesmo instante não muda nada (prazo nunca aplicado duas vezes).
    expect(advance(r.state, 10_000)).toEqual({ ok: true, state: r.state, events: [] })
  })

  it('só o Traquinas usa passagem secreta; o Escorregadio não tem descanso', () => {
    const { s, T, M } = setup(8, 3, { specialsOn: true })
    const t = T.find((x) => s.players[x]?.special !== 'sneaky') as SeatId
    const sneaky = T.find((x) => s.players[x]?.special === 'sneaky') as SeatId
    let { state, now } = walkTo(s, t, 'attic', 0)
    ;({ state, now } = walkTo(state, sneaky, 'attic', now))
    ;({ state, now } = walkTo(state, M[0] as SeatId, 'attic', now))
    expect(now).toBeLessThanOrEqual(20_000)
    state = at(state, 20_000)
    expect(reject(state, M[0] as SeatId, { type: 'secret-passage', to: 'basement' }, 20_000)).toBe(
      'not-trickster',
    )
    state = act(state, t, { type: 'secret-passage', to: 'basement' }, 20_000).state
    state = act(state, sneaky, { type: 'secret-passage', to: 'basement' }, 20_000).state
    state = at(state, 20_000 + R.secretPassageMs)
    expect(state.players[t]?.room).toBe('basement')
    expect(reject(state, t, { type: 'secret-passage', to: 'attic' }, 21_500)).toBe('cooldown')
    expect(
      act(state, sneaky, { type: 'secret-passage', to: 'attic' }, 21_500).state.players[sneaky]
        ?.movingTo?.room,
    ).toBe('attic')
  })
})

describe('susto e achado', () => {
  it('não há susto no início protegido', () => {
    const { s, T, M } = setup()
    expect(reject(s, T[0] as SeatId, { type: 'scare', target: M[0] as SeatId }, 1000)).toBe(
      'protected-start',
    )
  })

  it('só na mesma sala; a vítima vira sombra e cria um achado que não é público', () => {
    const { s, t, m, M, now } = aloneInKitchen()
    const other = M[1] as SeatId
    expect(reject(s, t, { type: 'scare', target: other }, now)).toBe('not-in-same-room')
    const r = act(s, t, { type: 'scare', target: m }, now)
    expect(r.state.players[m]?.alive).toBe(false)
    expect(r.state.findings).toEqual([{ room: 'kitchen', victim: m }])
    // Testemunhas: só quem estava na sala.
    expect(eventsFor(r.events, m).map((e) => e.payload.type)).toEqual(['scare-witnessed'])
    expect(eventsFor(r.events, other)).toEqual([])
    expect(eventsFor(r.events, 'table')).toEqual([])
    // A eliminação não é pública até o achado.
    expect(viewFor(r.state, 'table').roster.find((x) => x.seat === m)?.status).toBe('inGame')
    expect(viewFor(r.state, other).roster.find((x) => x.seat === m)?.status).toBe('inGame')
    // Descanso do susto.
    expect(r.state.players[t]?.cooldowns.scare).toBe(now + R.scare.cooldownMs)
  })

  it('a sombra não aparece para ninguém e continua andando', () => {
    const { s, t, m, now } = aloneInKitchen()
    const shade = act(s, t, { type: 'scare', target: m }, now).state
    expect(viewFor(shade, t).room.people).toEqual([])
    expect(viewFor(shade, m).room.people.map((p) => p.kind === 'person' && p.seat)).toEqual([t])
    expect(
      act(shade, m, { type: 'move', to: 'hall' }, now + 100).state.players[m]?.movingTo?.room,
    ).toBe('hall')
    expect(reject(shade, m, { type: 'report-finding', victim: m }, now + 100)).toBe('not-alive')
  })

  it('avisar o achado abre a reunião e torna a eliminação conhecida', () => {
    const { s, t, m, M, now } = aloneInKitchen()
    const finder = M[1] as SeatId
    let state = act(s, t, { type: 'scare', target: m }, now).state
    state = act(state, finder, { type: 'move', to: 'kitchen' }, now).state
    state = at(state, now + R.walkMs)
    expect(viewFor(state, finder).room.finding).toEqual({ victim: m })
    const r = act(state, finder, { type: 'report-finding', victim: m }, now + R.walkMs)
    expect(r.state.phase).toBe('meeting')
    expect(r.state.meeting?.reason).toBe('finding')
    expect(viewFor(r.state, 'table').roster.find((x) => x.seat === m)?.status).toBe('eliminated')
    expect(r.state.findings).toEqual([])
  })
})

describe('sino', () => {
  it('1 uso por pessoa, no Hall, fora do início protegido e fora da Pane', () => {
    const { s, M, T } = setup()
    const a = M[0] as SeatId
    expect(reject(s, a, { type: 'ring-bell' }, 1000)).toBe('protected-start')
    const meeting = act(s, a, { type: 'ring-bell' }, AFTER_PROTECTION).state
    expect(meeting.phase).toBe('meeting')
    const back = at(meeting, AFTER_PROTECTION + 200_000)
    expect(back.phase).toBe('playing')
    expect(reject(back, a, { type: 'ring-bell' }, AFTER_PROTECTION + 200_000)).toBe('bell-used')
    const pane = act(
      back,
      T[0] as SeatId,
      { type: 'prank', prank: 'breakdown' },
      AFTER_PROTECTION + 200_000,
    ).state
    expect(reject(pane, M[1] as SeatId, { type: 'ring-bell' }, AFTER_PROTECTION + 200_000)).toBe(
      'bell-disabled',
    )
  })
})

describe('reunião', () => {
  function meeting(n = 8, seed = 1) {
    const { s, T, M } = setup(n, seed)
    const now = AFTER_PROTECTION
    const state = act(s, M[0] as SeatId, { type: 'ring-bell' }, now).state
    const chatAt = now + R.meeting.openingMs
    const voteAt = chatAt + R.meeting.chatMs
    const resultAt = voteAt + R.meeting.voteMs
    const endAt = resultAt + R.meeting.resultMs
    return { state, T, M, now, chatAt, voteAt, resultAt, endAt }
  }

  it('passa por abertura, chat, votação e resultado', () => {
    const { state, chatAt, voteAt, resultAt, endAt } = meeting()
    expect(state.meeting?.phase).toBe('opening')
    expect(at(state, chatAt).meeting?.phase).toBe('chat')
    expect(at(state, voteAt).meeting?.phase).toBe('vote')
    expect(at(state, resultAt).meeting?.phase).toBe('result')
    expect(at(state, endAt).phase).toBe('playing')
  })

  it('chat: só na discussão, texto puro limitado, ritmo e modos', () => {
    const { state, M, chatAt } = meeting()
    const a = M[0] as SeatId
    expect(reject(state, a, { type: 'chat', text: 'oi' }, chatAt - 1)).toBe('wrong-phase')
    let s = act(state, a, { type: 'chat', text: '  Eu  estava\nna Cozinha  ' }, chatAt).state
    expect(s.meeting?.chat[0]).toMatchObject({
      kind: 'text',
      from: a,
      text: 'Eu estava na Cozinha',
    })
    expect(reject(s, a, { type: 'chat', text: 'de novo' }, chatAt + 100)).toBe('rate-limited')
    expect(reject(s, a, { type: 'chat', text: 'x'.repeat(121) }, chatAt + 2000)).toBe(
      'text-invalid',
    )
    expect(reject(s, a, { type: 'chat', text: '   ' }, chatAt + 2000)).toBe('text-invalid')
    s = act(
      s,
      a,
      { type: 'quick-phrase', phraseId: 'saw-in', args: [M[1] as SeatId, 'kitchen'] },
      chatAt + 2000,
    ).state
    expect(s.meeting?.chat).toHaveLength(2)
    expect(
      reject(s, a, { type: 'quick-phrase', phraseId: 'saw-in', args: ['kitchen'] }, chatAt + 4000),
    ).toBe('phrase-invalid')
    // O anfitrião silencia.
    const host = s.config.hostSeat
    const target = s.seatOrder.find((x) => x !== host) as SeatId
    s = act(s, host, { type: 'mute', seat: target }, chatAt + 5000).state
    expect(reject(s, target, { type: 'chat', text: 'oi' }, chatAt + 7000)).toBe('muted')
    expect(reject(s, target, { type: 'mute', seat: host }, chatAt + 7000)).toBe('not-host')
    // O chat é descartado no fim da reunião.
    expect(at(s, chatAt + 1_000_000).meeting).toBeNull()
  })

  it('modos do chat: só frases prontas e desligado', () => {
    const phrases = setup(8, 1, { chatMode: 'phrasesOnly' })
    let s = act(phrases.s, phrases.M[0] as SeatId, { type: 'ring-bell' }, AFTER_PROTECTION).state
    const chatAt = AFTER_PROTECTION + R.meeting.openingMs
    expect(reject(s, phrases.M[0] as SeatId, { type: 'chat', text: 'oi' }, chatAt)).toBe(
      'phrases-only',
    )
    expect(
      act(
        s,
        phrases.M[0] as SeatId,
        { type: 'quick-phrase', phraseId: 'saw-nothing', args: [] },
        chatAt,
      ).state.meeting?.chat,
    ).toHaveLength(1)
    const off = setup(8, 1, { chatMode: 'off' })
    s = act(off.s, off.M[0] as SeatId, { type: 'ring-bell' }, AFTER_PROTECTION).state
    expect(
      reject(
        s,
        off.M[0] as SeatId,
        { type: 'quick-phrase', phraseId: 'saw-nothing', args: [] },
        chatAt,
      ),
    ).toBe('chat-off')
  })

  it('o mais votado é eliminado e o papel é revelado; volta todos ao Hall com relógio deslocado', () => {
    const { state, T, M, now, voteAt, resultAt, endAt } = meeting()
    const target = T[0] as SeatId
    let s = at(state, voteAt)
    for (const seat of s.seatOrder) {
      if (seat !== target) s = act(s, seat, { type: 'vote', target }, voteAt).state
    }
    expect(reject(s, M[0] as SeatId, { type: 'vote', target: 'skip' }, voteAt)).toBe(
      'already-voted',
    )
    const result = at(s, resultAt)
    expect(result.meeting?.outcome).toEqual({ eliminated: target, revealed: 'trickster' })
    expect(viewFor(result, 'table').tricksterRemaining).toBe(1)
    const back = at(result, endAt)
    expect(back.phase).toBe('playing')
    expect(back.partyEndsAt).toBe(R.partyDurationsMs.default + (endAt - now))
    expect(back.players[T[1] as SeatId]?.cooldowns.scare).toBe(
      endAt + R.scare.afterMeetingCooldownMs,
    )
    for (const p of Object.values(back.players)) if (p.alive) expect(p.room).toBe('hall')
  })

  it('a sombra não vota nem escreve; empate ou Pular mais votado = ninguém', () => {
    const { s: s0, t, m, M, now } = aloneInKitchen()
    let s = act(s0, t, { type: 'scare', target: m }, now).state
    s = act(s, M[1] as SeatId, { type: 'move', to: 'kitchen' }, now).state
    s = at(s, now + R.walkMs)
    s = act(s, M[1] as SeatId, { type: 'report-finding', victim: m }, now + R.walkMs).state
    const voteAt = now + R.walkMs + R.meeting.openingMs + R.meeting.chatMs
    s = at(s, voteAt)
    expect(reject(s, m, { type: 'vote', target: t }, voteAt)).toBe('not-alive')
    expect(reject(s, m, { type: 'chat', text: 'oi' }, voteAt)).toBe('not-alive')
    expect(reject(s, M[1] as SeatId, { type: 'vote', target: m }, voteAt)).toBe('invalid-target')
    // Ninguém vota em si mesmo.
    expect(reject(s, M[1] as SeatId, { type: 'vote', target: M[1] as SeatId }, voteAt)).toBe(
      'invalid-target',
    )
    const half = s.seatOrder.filter((x) => s.players[x]?.alive)
    half.forEach((seat, i) => {
      s = act(
        s,
        seat,
        {
          type: 'vote',
          target: i % 2 === 0 ? 'skip' : ((seat === M[2] ? M[3] : M[2]) as SeatId),
        },
        voteAt,
      ).state
    })
    // Todos que aparecem "na partida" votaram: a votação acaba sem esperar o prazo.
    expect(s.meeting?.phase).toBe('result')
    expect(s.meeting?.outcome?.eliminated).toBeNull()
  })

  it('a votação acaba assim que todos que aparecem "na partida" votam', () => {
    const { s: s0, M } = setup()
    const now = AFTER_PROTECTION
    let s = act(s0, M[0] as SeatId, { type: 'ring-bell' }, now).state
    const voteAt = now + R.meeting.openingMs + R.meeting.chatMs
    s = at(s, voteAt)
    const [last, ...rest] = [...s.seatOrder].reverse() as [SeatId, ...SeatId[]]
    for (const seat of rest) s = act(s, seat, { type: 'vote', target: 'skip' }, voteAt + 500).state
    expect(s.meeting?.phase).toBe('vote')
    const r = act(s, last, { type: 'vote', target: 'skip' }, voteAt + 700)
    expect(r.state.meeting?.phase).toBe('result')
    expect(r.state.meeting?.phaseEndsAt).toBe(voteAt + 700 + R.meeting.resultMs)
    expect(r.events.map((e) => e.payload.type)).toEqual([
      'vote-cast',
      'meeting-result',
      'meeting-phase',
    ])
    // O fim da reunião e o deslocamento do relógio contam a partir do encerramento antecipado.
    const endAt = voteAt + 700 + R.meeting.resultMs
    const back = at(r.state, endAt)
    expect(back.phase).toBe('playing')
    expect(back.partyEndsAt).toBe(R.partyDurationsMs.default + (endAt - now))
  })

  it('com uma sombra ainda não achada, a votação vai até o fim do prazo (não revela a eliminação)', () => {
    const { s: s0, t, m, M, now } = aloneInKitchen()
    let s = act(s0, t, { type: 'scare', target: m }, now).state
    s = act(s, M[1] as SeatId, { type: 'ring-bell' }, now).state
    const voteAt = now + R.meeting.openingMs + R.meeting.chatMs
    s = at(s, voteAt)
    for (const seat of s.seatOrder.filter((x) => s.players[x]?.alive))
      s = act(s, seat, { type: 'vote', target: 'skip' }, voteAt).state
    expect(s.meeting?.phase).toBe('vote')
    expect(viewFor(s, 'table').meeting).toMatchObject({ votesCast: 7, voters: 8 })
    expect(nextDeadline(s)).toBe(voteAt + R.meeting.voteMs)
    expect(at(s, voteAt + R.meeting.voteMs).meeting?.phase).toBe('result')
  })

  it('com endVoteWhenAllVoted desligado, a votação sempre vai até o fim do prazo', () => {
    const { s: s0, M } = setup()
    const base: GameState = {
      ...s0,
      rules: { ...s0.rules, meeting: { ...s0.rules.meeting, endVoteWhenAllVoted: false } },
    }
    const now = AFTER_PROTECTION
    let s = act(base, M[0] as SeatId, { type: 'ring-bell' }, now).state
    const voteAt = now + R.meeting.openingMs + R.meeting.chatMs
    s = at(s, voteAt)
    for (const seat of s.seatOrder) s = act(s, seat, { type: 'vote', target: 'skip' }, voteAt).state
    expect(s.meeting?.phase).toBe('vote')
    expect(at(s, voteAt + R.meeting.voteMs).meeting?.phase).toBe('result')
  })

  it('tallyVotes e voteWinner: Pular conta como candidato e voto ausente conta como Pular', () => {
    const tally = tallyVotes({ a: 'x', b: 'x', c: 'skip', d: 'y' }, ['x', 'y', 'z'])
    expect(tally).toEqual({ bySeat: { x: 2, y: 1, z: 0 }, skip: 1 })
    expect(voteWinner(tally, 0)).toBe('x')
    expect(voteWinner(tally, 1)).toBeNull()
    expect(voteWinner(tallyVotes({ a: 'x', b: 'y' }, ['x', 'y']), 0)).toBeNull()
    expect(voteWinner(tallyVotes({ a: 'skip', b: 'skip', c: 'x' }, ['x']), 0)).toBeNull()
    expect(voteWinner(tallyVotes({}, ['x']), 3)).toBeNull()
  })

  it('reunião cancela as travessuras em andamento', () => {
    const { s, T, M } = setup()
    let state = act(s, T[0] as SeatId, { type: 'prank', prank: 'blackout' }, AFTER_PROTECTION).state
    state = act(state, M[0] as SeatId, { type: 'ring-bell' }, AFTER_PROTECTION).state
    expect(state.effects).toEqual([])
  })

  it('com 1 Traquinas, votá-lo dá a vitória aos Moradores', () => {
    const { s, T } = setup(5, 2)
    const now = AFTER_PROTECTION
    let state = act(
      s,
      s.seatOrder.find((x) => x !== T[0]) as SeatId,
      { type: 'ring-bell' },
      now,
    ).state
    const voteAt = now + R.meeting.openingMs + R.meeting.chatMs
    state = at(state, voteAt)
    for (const seat of state.seatOrder) {
      const target = seat === T[0] ? 'skip' : (T[0] as SeatId)
      state = act(state, seat, { type: 'vote', target }, voteAt).state
    }
    state = at(state, voteAt + R.meeting.voteMs)
    expect(state.result).toMatchObject({ winner: 'resident', reason: 'allTricksters' })
    expect(viewFor(state, 'table').result?.roles[T[0] as SeatId]).toBe('trickster')
  })
})

describe('travessuras e consertos', () => {
  it('Apagão: Moradores veem "alguém", Traquinas veem nomes; acaba sozinho', () => {
    const { s, T, M } = setup()
    const r = act(s, T[0] as SeatId, { type: 'prank', prank: 'blackout' }, 1000)
    expect(viewFor(r.state, M[0] as SeatId).room.people.every((p) => p.kind === 'someone')).toBe(
      true,
    )
    expect(viewFor(r.state, T[0] as SeatId).room.people.every((p) => p.kind === 'person')).toBe(
      true,
    )
    expect(viewFor(r.state, 'table').alarms).toEqual([
      { prank: 'blackout', endsAt: 1000 + R.pranks.blackout.durationMs },
    ])
    expect(reject(r.state, T[1] as SeatId, { type: 'prank', prank: 'blackout' }, 1000)).toBe(
      'prank-active',
    )
    expect(reject(r.state, M[0] as SeatId, { type: 'prank', prank: 'blackout' }, 1000)).toBe(
      'not-trickster',
    )
    const end = at(r.state, 1000 + R.pranks.blackout.durationMs)
    expect(end.effects).toEqual([])
    expect(end.notices.at(-1)).toMatchObject({
      kind: 'prank-ended',
      prank: 'blackout',
      repaired: false,
    })
  })

  it('Fusíveis consertam o Apagão segurando 4 s; a Zeladora conserta na metade', () => {
    for (const special of [false, true]) {
      const { s, T, M } = setup(8, 3, { specialsOn: special })
      const fixer = (
        special ? M.find((x) => s.players[x]?.special === 'caretaker') : M[0]
      ) as SeatId
      const walked = walkTo(s, fixer, 'basement', 0)
      const now = walked.now
      let state = walked.state
      state = at(state, now)
      state = act(state, T[0] as SeatId, { type: 'prank', prank: 'blackout' }, now).state
      state = act(
        state,
        fixer,
        { type: 'repair', station: 'basement-fuses', hold: true },
        now,
      ).state
      const hold = R.repair.fusesHoldMs * (special ? R.abilities.quickHands.repairFactor : 1)
      // A tela recebe o fim do conserto pronto (já com o fator da Zeladora).
      expect(viewFor(state, fixer).repair).toEqual({
        station: 'basement-fuses',
        waiting: false,
        startedAt: now,
        doneAt: now + hold,
      })
      expect(at(state, now + hold - 1).effects).toHaveLength(1)
      const fixed = at(state, now + hold)
      expect(fixed.effects).toEqual([])
      expect(fixed.notices.at(-1)).toMatchObject({ kind: 'prank-ended', repaired: true })
    }
  })

  it('Pane: duas válvulas seguradas juntas por 3 s consertam; soltar zera', () => {
    const { s, T, M } = setup()
    const [a, b] = M as [SeatId, SeatId]
    let { state, now } = walkTo(s, a, 'attic', 0)
    ;({ state, now } = walkTo(state, b, 'garage', now))
    now = Math.max(now, AFTER_PROTECTION)
    state = at(state, now)
    expect(reject(state, a, { type: 'repair', station: 'attic-valve', hold: true }, now)).toBe(
      'no-effect',
    )
    state = act(state, T[0] as SeatId, { type: 'prank', prank: 'breakdown' }, now).state
    state = act(state, a, { type: 'repair', station: 'attic-valve', hold: true }, now).state
    expect(at(state, now + 10_000).effects).toHaveLength(1)
    // Sozinho na válvula: a tela mostra "esperando a outra válvula".
    expect(viewFor(state, a).repair).toEqual({ station: 'attic-valve', waiting: true })
    state = act(state, b, { type: 'repair', station: 'garage-valve', hold: true }, now + 1000).state
    // As duas seguras: o tempo conta da última que foi segurada, igual para as duas pessoas.
    const both = {
      waiting: false,
      startedAt: now + 1000,
      doneAt: now + 1000 + R.repair.valveHoldMs,
    }
    expect(viewFor(state, a).repair).toEqual({ station: 'attic-valve', ...both })
    expect(viewFor(state, b).repair).toEqual({ station: 'garage-valve', ...both })
    expect(nextDeadline(state)).toBe(both.doneAt)
    state = act(state, a, { type: 'repair', station: 'attic-valve', hold: false }, now + 2000).state
    expect(viewFor(state, a).repair).toBeNull()
    expect(viewFor(state, b).repair).toEqual({ station: 'garage-valve', waiting: true })
    state = act(state, a, { type: 'repair', station: 'attic-valve', hold: true }, now + 2500).state
    expect(at(state, now + 2500 + R.repair.valveHoldMs - 1).effects).toHaveLength(1)
    const fixed = at(state, now + 2500 + R.repair.valveHoldMs)
    expect(fixed.effects).toEqual([])
    expect(fixed.result).toBeNull()
  })

  it('Pane sem conserto dá a vitória aos Traquinas; respeita início protegido, limite e fim do relógio', () => {
    const { s, T } = setup()
    expect(reject(s, T[0] as SeatId, { type: 'prank', prank: 'breakdown' }, 1000)).toBe(
      'protected-start',
    )
    const pane = act(
      s,
      T[0] as SeatId,
      { type: 'prank', prank: 'breakdown' },
      AFTER_PROTECTION,
    ).state
    const lost = at(pane, AFTER_PROTECTION + R.pranks.breakdown.deadlineMs)
    expect(lost.result).toMatchObject({ winner: 'trickster', reason: 'breakdown' })
    expect(viewFor(lost, 'table').phase).toBe('finished')
    const late = R.partyDurationsMs.default - R.pranks.breakdown.blockedLastMs
    expect(reject(s, T[0] as SeatId, { type: 'prank', prank: 'breakdown' }, late)).toBe(
      'prank-blocked',
    )
    const used = { ...pane, breakdownsUsed: R.pranks.breakdown.maxPerMatch, effects: [] }
    expect(
      reject(used, T[1] as SeatId, { type: 'prank', prank: 'breakdown' }, AFTER_PROTECTION),
    ).toBe('prank-limit')
  })

  it('Quadro de presença mostra quantas pessoas há em cada sala, sem nomes', () => {
    const { s, M } = setup()
    const a = M[0] as SeatId
    const walked = walkTo(s, a, 'library', 0)
    const now = walked.now
    let state = walked.state
    state = at(state, now)
    state = act(state, a, { type: 'use-presence-board' }, now).state
    const view = viewFor(state, a)
    expect(view.presenceBoard?.counts.hall).toBe(7)
    expect(view.presenceBoard?.counts.library).toBe(1)
    expect(reject(state, a, { type: 'move', to: 'hall' }, now + 100)).toBe('busy')
    expect(reject(state, a, { type: 'use-presence-board' }, now + R.presenceBoard.viewMs)).toBe(
      'cooldown',
    )
    expect(viewFor(at(state, now + R.presenceBoard.viewMs), a).presenceBoard).toBeNull()
  })

  it('Vigia espia uma sala por 5 s', () => {
    const { s, M } = setup(8, 3, { specialsOn: true })
    const watcher = M.find((x) => s.players[x]?.special === 'watcher') as SeatId
    expect(
      reject(
        s,
        M.find((x) => x !== watcher) as SeatId,
        { type: 'use-ability', ability: 'peek', room: 'hall' },
        0,
      ),
    ).toBe('not-special')
    const peek = act(s, watcher, { type: 'use-ability', ability: 'peek', room: 'hall' }, 0).state
    expect(viewFor(peek, watcher).peek?.people).toHaveLength(7)
    expect(viewFor(at(peek, R.abilities.peek.viewMs), watcher).peek).toBeNull()
  })
})

describe('tarefas e pontos', () => {
  function residentWithHallTask() {
    for (let seed = 1; seed < 200; seed++) {
      const { s, M } = setup(8, seed)
      const m = M.find((x) => s.players[x]?.tasks.some((t) => t.station === 'hall-coat-rack'))
      if (m) return { s, m }
    }
    throw new Error('sem semente adequada')
  }

  it('abrir, errar e concluir o puzzle soma os pontos na casa', () => {
    const { s, m } = residentWithHallTask()
    let state = act(s, m, { type: 'open-station', station: 'hall-coat-rack' }, 0).state
    expect(state.players[m]?.activity).toEqual({ kind: 'puzzle', station: 'hall-coat-rack' })
    expect(
      reject(
        state,
        m,
        { type: 'puzzle-submit', station: 'hall-coat-rack', finalState: 'nope' },
        100,
      ),
    ).toBe('puzzle-invalid')
    const r = act(state, m, solvingAction(state, m, 'hall-coat-rack'), 100)
    state = r.state
    expect(state.houseProgress.earned).toBe(R.points.easy)
    expect(eventsFor(r.events, 'table').map((e) => e.payload)).toEqual([
      { type: 'house-progress', earned: R.points.easy, total: state.houseProgress.total },
    ])
    expect(reject(state, m, { type: 'open-station', station: 'hall-coat-rack' }, 200)).toBe(
      'task-done',
    )
  })

  it('Traquinas só finge (fachada), sem pontos', () => {
    for (let seed = 1; seed < 200; seed++) {
      const { s, T } = setup(8, seed)
      const t = T.find((x) => s.players[x]?.tasks.some((k) => k.station === 'hall-coat-rack'))
      if (!t) continue
      expect(reject(s, t, { type: 'open-station', station: 'hall-coat-rack' }, 0)).toBe(
        'not-resident',
      )
      const state = act(s, t, { type: 'fake-task', station: 'hall-coat-rack' }, 0).state
      const done = at(state, R.tasks.decoyMs)
      expect(done.players[t]?.tasks.find((k) => k.station === 'hall-coat-rack')?.done).toBe(true)
      expect(done.houseProgress.earned).toBe(0)
      return
    }
    throw new Error('sem semente adequada')
  })

  it('casa 100% dá a vitória aos Moradores', () => {
    const { s, M } = setup(5, 4)
    let state = s
    let now = 0
    for (const m of M) {
      for (const task of [...(state.players[m]?.tasks ?? [])]) {
        const room = state.map.rooms.find((r) =>
          r.stations.some((st) => st.id === task.station),
        )?.id
        ;({ state, now } = walkTo(state, m, room ?? 'hall', now))
        state = solveTask(state, m, task.station, now).state
        if (state.result) break
      }
    }
    expect(state.result).toMatchObject({ winner: 'resident', reason: 'tasks' })
    expect(state.houseProgress.earned).toBe(state.houseProgress.total)
  })
})

describe('fim da partida e precedência', () => {
  it('relógio da festa zerado dá a vitória aos Traquinas', () => {
    const { s } = setup()
    const end = at(s, R.partyDurationsMs.default)
    expect(end.result).toEqual({
      winner: 'trickster',
      reason: 'clock',
      at: R.partyDurationsMs.default,
    })
    expect(nextDeadline(end)).toBeNull()
    expect(reject(end, end.seatOrder[0] as SeatId, { type: 'move', to: 'kitchen' }, end.now)).toBe(
      'game-finished',
    )
  })

  it('igualdade termina na hora, mesmo sem o achado', () => {
    const { s: s0, t, m, now } = aloneInKitchen(5, 5)
    // Com 5 pessoas (1 Traquinas), a igualdade exige 3 sustos; simulamos 2 sombras antes.
    const others = s0.seatOrder.filter((x) => x !== t && x !== m)
    const s = { ...s0, players: { ...s0.players } }
    for (const seat of others.slice(0, 2))
      s.players[seat] = { ...(s.players[seat] as Player), alive: false }
    const r = act(s, t, { type: 'scare', target: m }, now)
    expect(r.state.result).toMatchObject({ winner: 'trickster', reason: 'parity' })
  })

  it('no mesmo ms, a Pane vem antes do relógio; casa 100% vem antes da igualdade', () => {
    const { s, T } = setup()
    const pane = act(
      s,
      T[0] as SeatId,
      { type: 'prank', prank: 'breakdown' },
      AFTER_PROTECTION,
    ).state
    const same = { ...pane, partyEndsAt: AFTER_PROTECTION + R.pranks.breakdown.deadlineMs }
    expect(at(same, same.partyEndsAt).result?.reason).toBe('breakdown')
    const allDone = {
      ...s,
      players: Object.fromEntries(
        Object.entries(s.players).map(([k, p]) => [
          k,
          {
            ...p,
            alive:
              p.side === 'trickster' ||
              k === s.seatOrder.find((x) => s.players[x]?.side === 'resident'),
            tasks: p.tasks.map((t) => ({ ...t, done: true })),
          },
        ]),
      ),
    }
    expect(checkWin(allDone)).toEqual({ winner: 'resident', reason: 'tasks' })
  })

  it('ação no mesmo ms de um prazo: o prazo vem antes', () => {
    const { s, T, M } = setup()
    const pane = act(
      s,
      T[0] as SeatId,
      { type: 'prank', prank: 'breakdown' },
      AFTER_PROTECTION,
    ).state
    const deadline = AFTER_PROTECTION + R.pranks.breakdown.deadlineMs
    expect(reject(pane, M[0] as SeatId, { type: 'move', to: 'kitchen' }, deadline)).toBe(
      'game-finished',
    )
  })

  it('recusa relógio voltando no tempo', () => {
    const { s, M } = setup()
    const later = at(s, 5000)
    expect(reject(later, M[0] as SeatId, { type: 'move', to: 'kitchen' }, 4000)).toBe(
      'clock-backwards',
    )
  })
})

describe('sanitizeChatText', () => {
  it('remove controles e caracteres invisíveis e junta espaços', () => {
    expect(sanitizeChatText('a\u0000b​c‮ d\n\te')).toBe('a b c d e')
  })
})

describe('dicas (regras, 6.4)', () => {
  it('a dica paga custa só tempo: a tarefa vale os pontos cheios (decisão do ponto 23)', () => {
    const { s, M } = setup()
    const task = s.players[M[0] as SeatId]?.tasks.find((x) => x.level === 'hard')
    expect(task).toBeDefined()
    if (!task) return
    for (const hintsUsed of [0, 1, 2, 5])
      expect(pointsFor({ ...task, hintsUsed }, s.rules)).toBe(task.basePoints)
    // Com desconto nos dados, a regra antiga continua funcionando (mínimo de 1 ponto).
    const penalized = { ...s.rules, hints: { ...s.rules.hints, pointPenalty: 1 } }
    expect(pointsFor({ ...task, hintsUsed: 2 }, penalized)).toBe(task.basePoints - 1)
    expect(pointsFor({ ...task, hintsUsed: 9 }, penalized)).toBe(penalized.hints.minPoints)
  })
})
