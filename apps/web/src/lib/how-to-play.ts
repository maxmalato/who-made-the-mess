// "Como jogar": as regras em linguagem de leitura fácil, montadas a partir dos textos (i18n) e
// dos DADOS do jogo (rules.json e mansion.json). Assim, quando um valor muda nos dados, o texto
// muda junto. Regra nova ou regra que mudou: atualize os textos `how.*` (CLAUDE.md).
import type { GameData, RoomId, StationKind } from '@who-made-the-mess/engine'
import type { Text } from '../game/text.ts'

/** Um parágrafo, ou um parágrafo seguido de uma lista de itens. */
export type HowLine = string | { text: string; items: string[] }

export interface HowSection {
  id: string
  title: string
  lines: HowLine[]
}

/** Texto corrido de uma linha (parágrafo e itens), para buscas e testes. */
export function lineText(line: HowLine): string {
  return typeof line === 'string' ? line : [line.text, ...line.items].join(' ')
}

const sec = (ms: number): number => Math.round(ms / 1000)

/** Lista "a, b ou c" (ou "a, b e c") no idioma da tela. */
function list(tx: Text, items: readonly (string | number)[], last: 'how.or' | 'how.and'): string {
  const parts = items.map(String)
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} ${tx.t(last)} ${parts[parts.length - 1]}`
}
const orList = (tx: Text, items: readonly (string | number)[]): string => list(tx, items, 'how.or')
const andList = (tx: Text, items: readonly (string | number)[]): string =>
  list(tx, items, 'how.and')

/** Faixas de jogadores com o mesmo número de Traquinas: ["1 com 5 a 7 jogadores;", …]. */
function tricksterRanges(tx: Text, byPlayers: Readonly<Record<string, number>>): string[] {
  const counts = Object.entries(byPlayers)
    .map(([players, n]) => [Number(players), n] as const)
    .sort((a, b) => a[0] - b[0])
  const ranges: { n: number; from: number; to: number }[] = []
  for (const [players, n] of counts) {
    const last = ranges[ranges.length - 1]
    if (last && last.n === n && last.to === players - 1) last.to = players
    else ranges.push({ n, from: players, to: players })
  }
  return ranges.map((r, i) =>
    tx.tf(i === ranges.length - 1 ? 'how.tricksterRangeLast' : 'how.tricksterRange', r),
  )
}

function roomsWith(data: GameData, kind: StationKind): RoomId[] {
  return data.map.rooms.filter((r) => r.stations.some((s) => s.kind === kind)).map((r) => r.id)
}

export function howToPlay(tx: Text, data: GameData): HowSection[] {
  const r = data.rules
  const tasks = r.tasks.perResident
  const valves = roomsWith(data, 'valve').map((id) => tx.inRoom(id))
  const passages = data.map.secretPassages.map(([a, b]) => `${tx.room(a)} ↔ ${tx.room(b)}`)
  return [
    {
      id: 'goal',
      title: tx.t('how.goal.title'),
      lines: [
        tx.t('how.goal.text'),
        tx.tf('how.players', { min: r.players.min, max: r.players.max }),
        { text: tx.t('how.tricksterCount'), items: tricksterRanges(tx, r.tricksterCountByPlayers) },
      ],
    },
    {
      id: 'residents',
      title: tx.t('how.residents.title'),
      lines: [
        tx.tf('how.residents.walk', { s: sec(r.walkMs) }),
        tx.tf('how.residents.tasks', {
          n: tasks.easy + tasks.medium + tasks.hard,
          easy: tx.points(r.points.easy),
          medium: tx.points(r.points.medium),
          hard: tx.points(r.points.hard),
          bar: tx.t('ui.house'),
        }),
        tx.tf('how.residents.help', {
          free: r.hints.freeCount,
          s: sec(r.hints.waitMs),
          hint: tx.t('ui.hint'),
        }),
      ],
    },
    {
      id: 'tricksters',
      title: tx.t('how.tricksters.title'),
      lines: [
        tx.tf('how.tricksters.text', {
          s: sec(r.scare.cooldownMs),
          protect: sec(r.startProtectionMs),
        }),
        tx.tf('how.tricksters.passages', { list: andList(tx, passages) }),
        tx.tf('how.tricksters.blackout', {
          fuses: orList(tx, roomsWith(data, 'fuses').map(tx.inRoom)),
        }),
        tx.tf('how.tricksters.doorLock', { s: sec(r.pranks.doorLock.durationMs) }),
        tx.tf('how.tricksters.breakdown', {
          a: valves[0] ?? '',
          b: valves[1] ?? '',
          s: sec(r.pranks.breakdown.deadlineMs),
        }),
      ],
    },
    {
      id: 'shade',
      title: tx.t('how.shade.title'),
      lines: [tx.t('how.shade.text')],
    },
    {
      id: 'meeting',
      title: tx.t('how.meeting.title'),
      lines: [
        tx.tf('how.meeting.call', {
          bell: orList(tx, roomsWith(data, 'bell').map(tx.inRoom)),
          report: tx.t('ui.reportFinding'),
        }),
        tx.tf('how.meeting.vote', { chat: sec(r.meeting.chatMs), vote: sec(r.meeting.voteMs) }),
      ],
    },
    {
      id: 'win',
      title: tx.t('how.win.title'),
      lines: [
        tx.t('how.win.residents'),
        {
          text: tx.t('how.win.tricksters'),
          items: [
            tx.t('how.win.tricksters.many'),
            tx.t('how.win.tricksters.breakdown'),
            tx.tf('how.win.tricksters.clock', {
              list: orList(
                tx,
                r.partyDurationsMs.options.map((ms) => Math.round(ms / 60000)),
              ),
            }),
          ],
        },
      ],
    },
    {
      id: 'specials',
      title: tx.t('how.specials.title'),
      lines: [
        tx.tf('how.specials.watcher', { s: sec(r.abilities.peek.viewMs) }),
        tx.t('how.specials.caretaker'),
        tx.t('how.specials.sneaky'),
      ],
    },
    {
      id: 'screens',
      title: tx.t('how.screens.title'),
      lines: [
        tx.tf('how.screens.text', { tab: tx.t('ui.tabHouse') }),
        tx.tf('how.screens.map', { tab: tx.t('ui.tabMap') }),
        tx.tf('how.screens.sound', { label: tx.t('sound.label'), tab: tx.t('ui.tabHouse') }),
      ],
    },
  ]
}
