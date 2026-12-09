// Atalhos de texto das telas. Todo texto do jogo vem do i18n do `content`.
import { t, tf, type Locale, type MessageKey } from '@who-made-the-mess/content'
import type {
  ChatMessage,
  GameEvent,
  Level,
  Notice,
  PrankType,
  PublicView,
  PuzzleType,
  RejectReason,
  RoomId,
  SeatId,
  Side,
  SpecialRole,
  StationId,
} from '@who-made-the-mess/engine'

export type Text = ReturnType<typeof makeText>

export function makeText(locale: Locale) {
  const k = (key: string): string => t(locale, key as MessageKey)
  const room = (r: RoomId): string => k(`room.${r}`)
  const inRoom = (r: RoomId): string => k(`in.${r}`)
  const points = (n: number): string => tf(locale, n === 1 ? 'points.one' : 'points.other', { n })
  return {
    locale,
    t: (key: MessageKey): string => t(locale, key),
    tf: (key: MessageKey, vars: Record<string, string | number>): string => tf(locale, key, vars),
    room,
    inRoom,
    points,
    station: (s: StationId): string => k(`station.${s}`),
    level: (l: Level): string => k(`level.${l}`),
    levelPoints: (l: Level, n: number): string => `${k(`level.${l}`)} · ${points(n)}`,
    puzzle: (p: PuzzleType): string => k(`puzzle.${p}`),
    /** Frase pronta com os marcadores trocados por reticências (rótulo do seletor). */
    // "Vi {seat} {inRoom}." vira "Vi …" (o botão abre a escolha dos complementos).
    phraseLabel: (id: string): string =>
      k(`phrase.${id}`)
        .replace(/(\{\w+\}[\s.]*)+/g, '… ')
        .trim(),
    prank: (p: PrankType): string => k(`prank.${p}`),
    side: (s: Side): string => k(`side.${s}`),
    special: (s: SpecialRole): string => k(`special.${s}`),
    reject: (r: RejectReason | string): string => k(`reject.${r}`) ?? k('reject.unknown'),
  }
}

/** Apelido de um assento a partir da lista pública. */
export function nameOf(view: PublicView, seat: SeatId | null): string {
  if (seat === null) return '?'
  return view.roster.find((r) => r.seat === seat)?.nickname ?? seat
}

/** Segundos inteiros que faltam (nunca negativo). */
export function secondsLeft(until: number, now: number): number {
  return Math.max(0, Math.ceil((until - now) / 1000))
}

/** Relógio da festa com dois dígitos nos minutos ("07:12"). */
export function partyClockText(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

/** Festa que falta agora (o relógio só anda durante o jogo). */
export function partyRemaining(view: PublicView, now: number): number {
  return view.phase === 'playing'
    ? Math.max(0, view.partyRemainingMs - (now - view.now))
    : view.partyRemainingMs
}

/** Porcentagem inteira da casa arrumada. */
export function housePercent(view: PublicView): number {
  const { earned, total } = view.houseProgress
  return total > 0 ? Math.floor((100 * earned) / total) : 0
}

/** Ficha de um assento (pela lista pública). */
export function badgeOf(view: PublicView, seat: SeatId | null): number {
  return view.roster.find((r) => r.seat === seat)?.badge ?? 0
}

export function clockText(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function noticeText(tx: Text, view: PublicView, n: Notice): string {
  switch (n.kind) {
    case 'meeting-called':
      return n.reason === 'bell'
        ? tx.tf('ui.meetingBell', { name: nameOf(view, n.caller) })
        : tx.tf('ui.meetingFinding', {
            name: nameOf(view, n.caller),
            victim: nameOf(view, n.victim),
            inRoom: n.room ? tx.inRoom(n.room) : '',
          })
    case 'prank-started':
      return tx.tf('notice.prankStarted', { prank: tx.prank(n.prank) })
    case 'prank-ended':
      return tx.tf(n.repaired ? 'notice.prankRepaired' : 'notice.prankEnded', {
        prank: tx.prank(n.prank),
      })
    case 'voted-out': {
      if (n.seat === null) return tx.t('ui.nobodyOut')
      const out = tx.tf('ui.votedOut', { name: nameOf(view, n.seat) })
      if (n.revealed === null) return out
      return `${out} ${tx.t(n.revealed === 'trickster' ? 'ui.wasTrickster' : 'ui.wasResident')}`
    }
  }
}

/** Texto do que a pessoa viu (eventos dirigidos e públicos). `null` = não mostrar no registro. */
export function eventText(tx: Text, view: PublicView, e: GameEvent): string | null {
  const p = e.payload
  switch (p.type) {
    case 'person-left':
      return tx.tf('event.left', { name: p.seat ? nameOf(view, p.seat) : tx.t('ui.someone') })
    case 'person-arrived':
      return tx.tf('event.arrived', { name: p.seat ? nameOf(view, p.seat) : tx.t('ui.someone') })
    case 'scare-witnessed':
      return p.actor
        ? tx.tf('event.scare', { actor: nameOf(view, p.actor), victim: nameOf(view, p.victim) })
        : tx.tf('event.scareSomeone', { victim: nameOf(view, p.victim) })
    case 'task-done':
      return tx.tf('event.taskDone', { n: p.points })
    case 'hint-ready':
      return tx.t('event.hintReady')
    case 'prank-started':
      return tx.tf('notice.prankStarted', { prank: tx.prank(p.prank) })
    case 'prank-ended':
      return tx.tf(p.repaired ? 'notice.prankRepaired' : 'notice.prankEnded', {
        prank: tx.prank(p.prank),
      })
    default:
      return null
  }
}

export function chatText(tx: Text, view: PublicView, m: ChatMessage): string {
  if (m.kind === 'text') return m.text
  const def = { room: '', inRoom: '', seat: '' }
  const [a, b] = m.args
  if (m.phraseId === 'i-was-in' && a) def.inRoom = tx.inRoom(a as RoomId)
  if (m.phraseId === 'saw-in') {
    def.seat = nameOf(view, a ?? null)
    if (b) def.inRoom = tx.inRoom(b as RoomId)
  }
  if (m.phraseId === 'i-think') def.seat = nameOf(view, a ?? null)
  return tx.tf(`phrase.${m.phraseId}` as MessageKey, def)
}
