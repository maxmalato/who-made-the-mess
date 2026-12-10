// Lista de telas da galeria (#/screens). Cada uma monta uma cena real do motor.
import { gameData } from '@who-made-the-mess/content'
import type { PrankType, SeatId, SeatView } from '@who-made-the-mess/engine'
import type { StaticConnection } from '../game/connection.svelte.ts'
import type { LobbyInfo } from '../ui/lobby/types.ts'
import { AFTER_PROTECTION, NAMES, Scene } from './scene.ts'

export type Shot =
  | {
      kind: 'phone'
      conn: StaticConnection
      tab?: 'room' | 'tasks' | 'house' | 'map'
      reveal?: boolean
      peek?: boolean
    }
  | { kind: 'role'; view: SeatView }
  | { kind: 'table'; conn: StaticConnection; code?: string }
  | { kind: 'tableLobby'; lobby: LobbyInfo }
  | { kind: 'phoneLobby'; lobby: LobbyInfo; host: boolean }
  | { kind: 'join' }
  | { kind: 'full'; reason: 'server' | 'room' }

export interface Fixture {
  id: string
  group: string
  title: string
  /** Tela que não existia nos mockups (desenhada nesta etapa, a aprovar). */
  isNew?: boolean
  make: () => Shot
}

const phone = (conn: StaticConnection, tab: 'room' | 'tasks' | 'house' | 'map' = 'room'): Shot => ({
  kind: 'phone',
  conn,
  tab,
})

/** Cena padrão: 8 pessoas (2 Traquinas), passado o início protegido. */
function base(opts: ConstructorParameters<typeof Scene>[0] = {}): Scene {
  return new Scene(opts).at(AFTER_PROTECTION)
}

function withPrank(prank: PrankType): Scene {
  const s = base()
  const t = s.seat('trickster')
  return s
    .do(
      t,
      prank === 'doorLock'
        ? { type: 'prank', prank, door: ['hall', 'kitchen'] }
        : { type: 'prank', prank },
    )
    .wait(7000)
}

/** Reunião chamada pelo sino, com algumas mensagens no chat. */
function meeting(chatMode: 'free' | 'phrasesOnly' | 'off' = 'free'): Scene {
  const s = base({ chatMode })
  const r = [s.seat('resident', 0), s.seat('resident', 1), s.seat('resident', 2)] as SeatId[]
  const t = s.seat('trickster')
  s.do(r[0] as SeatId, { type: 'ring-bell' }).wait(gameData.rules.meeting.openingMs + 10)
  if (chatMode === 'off') return s.wait(30_000)
  if (chatMode === 'free')
    s.do(r[0] as SeatId, { type: 'chat', text: 'Toquei o sino: o apagão no Porão foi esquisito.' })
  s.do(r[1] as SeatId, { type: 'quick-phrase', phraseId: 'i-was-in', args: ['garage'] })
  s.do(t, { type: 'quick-phrase', phraseId: 'i-was-in', args: ['basement'] })
  s.do(r[2] as SeatId, { type: 'quick-phrase', phraseId: 'saw-in', args: [t, 'basement'] })
  return s.wait(40_000)
}

function toVote(s: Scene): Scene {
  return s.at((s.state.meeting?.phaseEndsAt ?? s.now) + 10)
}

/** Todos votam em `target` (quem é votado pula). Por padrão, no primeiro Traquinas. */
function voteAll(s: Scene, target?: SeatId): Scene {
  const who = target ?? s.seat('trickster')
  for (const seat of s.state.seatOrder) {
    if (!s.state.players[seat]?.alive) continue
    s.do(seat, { type: 'vote', target: seat === who ? 'skip' : who })
  }
  return s.wait(10)
}

/** `unnamed`: assento que ainda não digitou o nome. */
function lobby(n: number, youIndex: number, unnamed = -1): LobbyInfo {
  return {
    code: 'K7P4QX',
    joinUrl: 'https://example.com/K7P4QX',
    minPlayers: gameData.rules.players.min,
    maxPlayers: gameData.rules.players.max,
    options: {
      partyMs: gameData.rules.partyDurationsMs.default,
      chatMode: 'phrasesOnly',
      specialsOn: true,
      revealRole: true,
    },
    seats: Array.from({ length: n }, (_, i) => ({
      nickname: i === unnamed ? '' : i === n - 1 ? 'Raposa Atenta' : (NAMES[i] ?? `P${i}`),
      badge: i,
      bot: i === n - 1,
      connected: i !== 2,
      host: i === 0,
      you: i === youIndex,
    })),
  }
}

export const FIXTURES: Fixture[] = [
  // ---------- Entrada e lobby ----------
  {
    id: 'join',
    group: 'lobby',
    title: 'Entrar com código',
    isNew: true,
    make: () => ({ kind: 'join' }),
  },
  {
    id: 'lobby-host',
    group: 'lobby',
    title: 'Lobby do celular (anfitrião)',
    isNew: true,
    make: () => ({ kind: 'phoneLobby', lobby: lobby(4, 0), host: true }),
  },
  {
    id: 'lobby-name',
    group: 'lobby',
    title: 'Lobby do celular: digitar o nome',
    isNew: true,
    make: () => ({ kind: 'phoneLobby', lobby: lobby(5, 1, 1), host: false }),
  },
  {
    id: 'lobby-guest',
    group: 'lobby',
    title: 'Lobby do celular (convidado)',
    isNew: true,
    make: () => ({ kind: 'phoneLobby', lobby: lobby(6, 3), host: false }),
  },
  {
    id: 'full',
    group: 'lobby',
    title: 'Servidor cheio',
    isNew: true,
    make: () => ({ kind: 'full', reason: 'server' }),
  },

  // ---------- Papel ----------
  {
    id: 'role-resident',
    group: 'role',
    title: 'Papel: Morador (Vigia)',
    make: () => {
      const s = new Scene({ specialsOn: true })
      return { kind: 'role', view: viewOf(s, s.special('watcher')) }
    },
  },
  {
    id: 'role-trickster',
    group: 'role',
    title: 'Papel: Traquinas (com dupla)',
    isNew: true,
    make: () => {
      const s = new Scene()
      return { kind: 'role', view: viewOf(s, s.seat('trickster')) }
    },
  },
  {
    id: 'role-hidden',
    group: 'role',
    title: 'Papel escondido (segure para ver)',
    isNew: true,
    make: () => {
      const s = new Scene()
      return { kind: 'phone', conn: s.conn(s.seat('resident')), reveal: true }
    },
  },

  // ---------- Casa em jogo ----------
  {
    id: 'room',
    group: 'game',
    title: 'Aba Sala (Morador)',
    make: () => {
      const s = base()
      const me = s.seat('resident')
      return phone(s.place(me, 'kitchen').conn(me))
    },
  },
  {
    id: 'hall',
    group: 'game',
    title: 'Hall com o sino',
    isNew: true,
    make: () => {
      const s = base()
      return phone(s.conn(s.seat('resident', 1)))
    },
  },
  {
    id: 'tasks',
    group: 'game',
    title: 'Aba Tarefas',
    make: () => {
      const s = base()
      const me = s.seat('resident')
      const st = s.task(me, 0)
      return phone(s.open(me, st).do(me, { type: 'leave-station' }).conn(me), 'tasks')
    },
  },
  {
    id: 'house',
    group: 'game',
    title: 'Aba Casa (avisos)',
    make: () => {
      const s = voteAll(toVote(meeting()), s0Resident(meeting()))
      s.wait(gameData.rules.meeting.resultMs + 10)
      const t = s.seat('trickster')
      s.at(s.now + 30_000)
        .do(t, { type: 'prank', prank: 'blackout' })
        .wait(5000)
      return phone(s.conn(s.seat('resident')), 'house')
    },
  },
  {
    id: 'map',
    group: 'game',
    title: 'Aba Mapa (Morador)',
    isNew: true,
    make: () => {
      const s = base()
      const me = s.seat('resident')
      return phone(s.place(me, 'kitchen').conn(me), 'map')
    },
  },
  {
    id: 'map-trickster',
    group: 'game',
    title: 'Aba Mapa (Traquinas, com porta trancada)',
    isNew: true,
    make: () => {
      const s = base()
      const t = s.seat('trickster')
      s.place(t, 'hall')
      s.do(t, { type: 'prank', prank: 'doorLock', door: ['hall', 'kitchen'] }).wait(1000)
      return phone(s.conn(t), 'map')
    },
  },
  {
    id: 'walking',
    group: 'game',
    title: 'Andando entre salas',
    isNew: true,
    make: () => {
      const s = base()
      const me = s.seat('resident')
      return phone(s.do(me, { type: 'move', to: 'library' }).wait(800).conn(me))
    },
  },
  {
    id: 'done-toast',
    group: 'game',
    title: 'Tarefa concluída (+pontos)',
    isNew: true,
    make: () => {
      const s = base()
      const me = s.seat('resident')
      s.place(me, 'kitchen')
      s.events.push({
        at: s.now,
        to: { kind: 'seats', seats: [me] },
        payload: { type: 'task-done', station: 'kitchen-stove', points: 2 },
      })
      return phone(s.conn(me, { toast: true }))
    },
  },
  {
    id: 'trickster',
    group: 'game',
    title: 'Painel do Traquinas',
    make: () => {
      const s = base()
      const t = s.seat('trickster')
      const r = s.seat('resident')
      s.place(t, 'attic').place(r, 'attic')
      return phone(s.conn(t))
    },
  },
  {
    id: 'decoy',
    group: 'game',
    title: 'Tarefa de fachada (fingindo)',
    isNew: true,
    make: () => {
      const s = base()
      const t = s.seat('trickster')
      const decoy = s.state.players[t]?.tasks[0]
      if (!decoy) throw new Error('sem fachada')
      const room = gameData.map.rooms.find((r) => r.stations.some((x) => x.id === decoy.station))
      s.place(t, room?.id ?? 'hall')
        .do(t, { type: 'fake-task', station: decoy.station })
        .wait(1000)
      return phone(s.conn(t))
    },
  },
  {
    id: 'peek',
    group: 'game',
    title: 'Vigia espiando',
    make: () => {
      const s = base({ specialsOn: true })
      const w = s.special('watcher')
      s.place(w, 'kitchen')
        .do(w, { type: 'use-ability', ability: 'peek', room: 'basement' })
        .wait(2000)
      return { kind: 'phone', conn: s.conn(w), peek: true }
    },
  },
  {
    id: 'board',
    group: 'game',
    title: 'Quadro de presença (Biblioteca)',
    isNew: true,
    make: () => {
      const s = base()
      const me = s.seat('resident')
      return phone(
        s.place(me, 'library').do(me, { type: 'use-presence-board' }).wait(1500).conn(me),
      )
    },
  },
  {
    id: 'offline',
    group: 'game',
    title: 'Conexão perdida',
    isNew: true,
    make: () => {
      const s = base()
      return phone(s.conn(s.seat('resident'), { online: false }))
    },
  },
  {
    id: 'bot',
    group: 'game',
    title: 'Bot assumiu',
    isNew: true,
    make: () => {
      const s = base()
      return phone(s.conn(s.seat('resident'), { bot: true }))
    },
  },
  {
    id: 'reject',
    group: 'game',
    title: 'Ação recusada (aviso)',
    isNew: true,
    make: () => {
      const s = base()
      const c = s.conn(s.seat('resident'))
      c.showReject('door-locked')
      return phone(c)
    },
  },

  // ---------- Travessuras e consertos ----------
  {
    id: 'breakdown',
    group: 'pranks',
    title: 'Pane (alerta fixo no topo)',
    make: () => {
      const s = withPrank('breakdown')
      const me = s.seat('resident')
      return phone(s.place(me, 'kitchen').conn(me))
    },
  },
  {
    id: 'valve',
    group: 'pranks',
    title: 'Válvula (segurando sozinho: esperando a outra)',
    isNew: true,
    make: () => {
      const s = withPrank('breakdown')
      const me = s.seat('resident')
      s.place(me, 'attic').do(me, { type: 'repair', station: 'attic-valve', hold: true }).wait(1500)
      return phone(s.conn(me))
    },
  },
  {
    id: 'valve-both',
    group: 'pranks',
    title: 'Válvula (as duas seguras: contando)',
    isNew: true,
    make: () => {
      const s = withPrank('breakdown')
      const me = s.seat('resident')
      const other = s.seat('resident', 1)
      s.place(me, 'attic').place(other, 'garage')
      s.do(me, { type: 'repair', station: 'attic-valve', hold: true })
      s.do(other, { type: 'repair', station: 'garage-valve', hold: true }).wait(1500)
      return phone(s.conn(me))
    },
  },
  {
    id: 'blackout-resident',
    group: 'pranks',
    title: 'Apagão (Morador vê "Alguém")',
    isNew: true,
    make: () => {
      const s = withPrank('blackout')
      return phone(s.conn(s.seat('resident', 1)))
    },
  },
  {
    id: 'blackout-trickster',
    group: 'pranks',
    title: 'Apagão (Traquinas vê todos)',
    isNew: true,
    make: () => {
      const s = withPrank('blackout')
      return phone(s.conn(s.seat('trickster', 1)))
    },
  },
  {
    id: 'fuses',
    group: 'pranks',
    title: 'Fusíveis (segurando no Apagão)',
    isNew: true,
    make: () => {
      const s = withPrank('blackout')
      const me = s.seat('resident')
      s.place(me, 'basement')
        .do(me, { type: 'repair', station: 'basement-fuses', hold: true })
        .wait(2000)
      return phone(s.conn(me))
    },
  },
  {
    id: 'door-lock',
    group: 'pranks',
    title: 'Porta trancada (com contagem)',
    isNew: true,
    make: () => {
      const s = withPrank('doorLock')
      return phone(s.conn(s.seat('resident', 1)))
    },
  },
  {
    id: 'finding',
    group: 'pranks',
    title: 'Sombra encontrada (avisar achado)',
    isNew: true,
    make: () => {
      const s = base()
      const t = s.seat('trickster')
      const v = s.seat('resident', 0)
      s.place(t, 'garage').place(v, 'garage').do(t, { type: 'scare', target: v })
      s.do(t, { type: 'move', to: 'conservatory' }).wait(3000)
      const w = s.seat('resident', 1)
      return phone(s.place(w, 'garage').conn(w))
    },
  },
  {
    id: 'shade',
    group: 'pranks',
    title: 'Você virou sombra',
    make: () => {
      const s = base()
      const t = s.seat('trickster')
      const v = s.seat('resident', 0)
      s.place(t, 'garage').place(v, 'garage').do(t, { type: 'scare', target: v })
      return { kind: 'phone', conn: s.conn(v) }
    },
  },

  // ---------- Puzzles ----------
  ...(['wires', 'lights', 'sliding', 'pipes', 'sudoku', 'sequence', 'vault', 'words'] as const).map(
    (type, i): Fixture => ({
      id: `puzzle-${type}`,
      group: 'puzzles',
      title: `Puzzle: ${type}`,
      isNew: i > 0,
      make: () => {
        const s = base()
        const me = s.seat('resident')
        const st = s.task(me, i % 6, type)
        s.open(me, st)
        if (type === 'vault') {
          const digits = (viewOf(s, me).puzzle?.view as { digits: number }).digits
          const guess = Array.from({ length: digits }, (_, k) => (k * 3 + 1) % 10)
          s.do(me, { type: 'puzzle-move', station: st, move: { guess } })
        }
        return phone(s.conn(me))
      },
    }),
  ),
  {
    id: 'hint-ready',
    group: 'puzzles',
    title: 'Dica pronta (revela um acerto)',
    isNew: true,
    make: () => {
      const s = base()
      const me = s.seat('resident')
      const st = s.task(me, 1, 'sudoku')
      s.open(me, st).do(me, {
        type: 'ask-hint',
        station: st,
        telemetry: { idleMs: 0, mistakes: 5, repeats: 0 },
      })
      return phone(s.conn(me))
    },
  },
  {
    id: 'hint-wait',
    group: 'puzzles',
    title: 'Esperando a dica (10 s)',
    isNew: true,
    make: () => {
      const s = base()
      const me = s.seat('resident')
      const st = s.task(me, 1, 'lights')
      const ask = {
        type: 'ask-hint',
        station: st,
        telemetry: { idleMs: 0, mistakes: 5, repeats: 0 },
      } as const
      s.open(me, st).do(me, ask).wait(500).do(me, ask).wait(3000)
      return phone(s.conn(me))
    },
  },
  {
    id: 'swap-wait',
    group: 'puzzles',
    title: 'Trocando o puzzle (15 s)',
    isNew: true,
    make: () => {
      const s = base()
      const me = s.seat('resident')
      const st = s.task(me, 2, 'pipes')
      s.open(me, st).do(me, { type: 'swap-puzzle', station: st }).wait(4000)
      return phone(s.conn(me))
    },
  },

  // ---------- Reunião ----------
  {
    id: 'meeting-opening',
    group: 'meeting',
    title: 'Reunião: abertura',
    isNew: true,
    make: () => {
      const s = base()
      s.do(s.seat('resident'), { type: 'ring-bell' }).wait(1000)
      return phone(s.conn(s.seat('resident', 2)))
    },
  },
  {
    id: 'meeting-chat',
    group: 'meeting',
    title: 'Reunião com chat livre',
    make: () => {
      const s = meeting('free')
      return phone(s.conn(s.seat('resident', 3)))
    },
  },
  {
    id: 'meeting-phrases',
    group: 'meeting',
    title: 'Chat só com frases prontas',
    isNew: true,
    make: () => {
      const s = meeting('phrasesOnly')
      return phone(s.conn(s.seat('resident', 3)))
    },
  },
  {
    id: 'meeting-off',
    group: 'meeting',
    title: 'Chat desligado (só voz)',
    isNew: true,
    make: () => {
      const s = meeting('off')
      return phone(s.conn(s.seat('resident', 3)))
    },
  },
  {
    id: 'meeting-shade',
    group: 'meeting',
    title: 'Chat somente leitura (sombra)',
    isNew: true,
    make: () => {
      const s = base()
      const t = s.seat('trickster')
      const v = s.seat('resident', 0)
      s.place(t, 'garage').place(v, 'garage').do(t, { type: 'scare', target: v })
      s.do(s.seat('resident', 1), { type: 'ring-bell' }).wait(gameData.rules.meeting.openingMs + 10)
      s.do(s.seat('resident', 2), { type: 'quick-phrase', phraseId: 'saw-nothing', args: [] })
      return phone(s.conn(v))
    },
  },
  {
    id: 'vote',
    group: 'meeting',
    title: 'Votação',
    make: () => {
      const s = toVote(meeting())
      return phone(s.conn(s.seat('resident', 3)))
    },
  },
  {
    id: 'voted',
    group: 'meeting',
    title: 'Voto enviado',
    isNew: true,
    make: () => {
      const s = toVote(meeting())
      const me = s.seat('resident', 3)
      return phone(s.do(me, { type: 'vote', target: s.seat('trickster') }).conn(me))
    },
  },
  {
    id: 'result',
    group: 'meeting',
    title: 'Resultado da votação',
    make: () => {
      const s = voteAll(toVote(meeting()))
      return phone(s.conn(s.seat('resident', 3)))
    },
  },

  // ---------- Fim ----------
  {
    id: 'end-residents',
    group: 'end',
    title: 'Fim: Moradores venceram',
    isNew: true,
    make: () => {
      const s = new Scene({ seats: 5 }).at(AFTER_PROTECTION)
      s.do(s.seat('resident'), { type: 'ring-bell' }).wait(gameData.rules.meeting.openingMs + 10)
      voteAll(toVote(s))
      s.wait(gameData.rules.meeting.resultMs + 10)
      return phone(s.conn(s.seat('resident')))
    },
  },
  {
    id: 'end-tricksters',
    group: 'end',
    title: 'Fim: Traquinas venceram (relógio)',
    isNew: true,
    make: () => {
      const s = base().at(gameData.rules.partyDurationsMs.default + 1000)
      return phone(s.conn(s.seat('trickster')))
    },
  },

  // ---------- Mesa ----------
  {
    id: 'table-lobby',
    group: 'table',
    title: 'Mesa: lobby (QR e código)',
    isNew: true,
    make: () => ({ kind: 'tableLobby', lobby: lobby(6, -1, 4) }),
  },
  {
    id: 'table-game',
    group: 'table',
    title: 'Mesa: casa em jogo (Pane)',
    make: () => {
      const s = withPrank('breakdown')
      return { kind: 'table', conn: s.conn('table'), code: 'K7P4QX' }
    },
  },
  {
    id: 'table-12',
    group: 'table',
    title: 'Mesa: 12 pessoas (Apagão)',
    isNew: true,
    make: () => {
      const s = new Scene({ seats: 12 }).at(AFTER_PROTECTION)
      s.do(s.seat('trickster'), { type: 'prank', prank: 'blackout' }).wait(3000)
      return { kind: 'table', conn: s.conn('table'), code: 'K7P4QX' }
    },
  },
  {
    id: 'table-calm',
    group: 'table',
    title: 'Mesa: sem travessura, histórico longo e apelidos de bot',
    isNew: true,
    make: () => {
      const s = tableHistory()
      return { kind: 'table', conn: s.conn('table'), code: 'K7P4QX' }
    },
  },
  {
    id: 'table-pranks',
    group: 'table',
    title: 'Mesa: três travessuras ao mesmo tempo',
    isNew: true,
    make: () => {
      const s = tableHistory()
      // Cada travessura por um Traquinas (as do histórico ainda estão em descanso).
      s.do(s.seat('trickster', 0), { type: 'prank', prank: 'breakdown' }).wait(4000)
      s.do(s.seat('trickster', 1), { type: 'prank', prank: 'blackout' }).wait(4000)
      s.do(s.seat('trickster', 2), { type: 'prank', prank: 'doorLock', door: ['hall', 'kitchen'] })
      s.wait(2000)
      return { kind: 'table', conn: s.conn('table'), code: 'K7P4QX' }
    },
  },
  {
    id: 'table-chat',
    group: 'table',
    title: 'Mesa: reunião (chat)',
    isNew: true,
    make: () => ({ kind: 'table', conn: meeting('free').conn('table') }),
  },
  {
    id: 'table-vote',
    group: 'table',
    title: 'Mesa: votação',
    isNew: true,
    make: () => {
      const s = toVote(meeting())
      s.do(s.seat('resident', 0), { type: 'vote', target: 'skip' })
      s.do(s.seat('resident', 1), { type: 'vote', target: s.seat('trickster') })
      return { kind: 'table', conn: s.conn('table') }
    },
  },
  {
    id: 'table-result',
    group: 'table',
    title: 'Mesa: resultado',
    make: () => ({ kind: 'table', conn: voteAll(toVote(meeting())).conn('table') }),
  },
  {
    id: 'table-end',
    group: 'table',
    title: 'Mesa: fim da partida',
    isNew: true,
    make: () => {
      const s = base().at(gameData.rules.partyDurationsMs.default + 1000)
      return { kind: 'table', conn: s.conn('table'), code: 'K7P4QX' }
    },
  },
]

/**
 * Mesa com 12 pessoas, apelidos de bot longos e um histórico de avisos maior que o cartão:
 * Apagão, sombra achada (aviso longo), Morador votado e Porta trancada. Na mesa, o 5º aviso
 * não cabe inteiro e some.
 */
function tableHistory(): Scene {
  const s = new Scene({ seats: 12 }).at(AFTER_PROTECTION)
  const t = s.seat('trickster')
  const victim = s.seat('resident', 0)
  const finder = s.seat('resident', 1)
  // Apelidos de bot longos (até 20 letras), um deles em quem acha a sombra (aviso longo).
  s.edit((st) => {
    const rename = (seat: SeatId, name: string): void => {
      const c = st.config.seats.find((x) => x.id === seat)
      if (c) c.nickname = name
    }
    rename(finder, 'Tartaruga Sorridente')
    rename(s.seat('resident', 5), 'Camaleão Corajoso')
    rename(s.seat('resident', 7), 'Coruja Atenta')
  })
  s.do(t, { type: 'prank', prank: 'blackout' })
  s.wait(gameData.rules.pranks.blackout.durationMs + 1000)
  s.place(t, 'basement').place(victim, 'basement').do(t, { type: 'scare', target: victim })
  s.place(t, 'kitchen').place(finder, 'basement')
  s.do(finder, { type: 'report-finding', victim })
  voteAll(toVote(s.wait(gameData.rules.meeting.openingMs + 10)), s.seat('resident', 4))
  s.wait(gameData.rules.meeting.resultMs + 1000)
  s.do(t, { type: 'prank', prank: 'doorLock', door: ['hall', 'kitchen'] })
  s.wait(gameData.rules.pranks.doorLock.durationMs + 1000)
  return s
}

/** Um Morador que não é o primeiro (para ser votado sem acabar a partida). */
function s0Resident(s: Scene): SeatId {
  return s.seat('resident', 4)
}

function viewOf(s: Scene, seat: SeatId): SeatView {
  return s.conn(seat).update?.view as SeatView
}
