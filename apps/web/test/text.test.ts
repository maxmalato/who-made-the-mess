import { gameData } from '@who-made-the-mess/content'
import type { PublicView } from '@who-made-the-mess/engine'
import { describe, expect, it } from 'vitest'
import { chatText, makeText, meetingTitle, nameOf } from '../src/game/text.ts'
import { FIXTURES } from '../src/screens/fixtures.ts'

const tx = makeText('pt-BR')
const shot = FIXTURES.find((f) => f.make().kind === 'phone')?.make()
if (!shot || shot.kind !== 'phone') throw new Error('sem cena de celular')
const view = shot.conn.update?.view as PublicView

describe('textos das telas', () => {
  it('frases prontas: cada lacuna é preenchida pelo tipo dela nos dados', () => {
    const seat = view.roster[0]?.seat as string
    for (const phrase of gameData.rules.chat.phrases) {
      const args = phrase.args.map((kind) => (kind === 'room' ? 'kitchen' : seat))
      const text = chatText(tx, view, {
        id: 1,
        from: seat,
        at: 0,
        kind: 'phrase',
        phraseId: phrase.id,
        args,
      })
      expect(text).not.toMatch(/\{|\}/)
      if (phrase.args.includes('seat')) expect(text).toContain(nameOf(view, seat))
      if (phrase.args.includes('room')) expect(text).toContain(tx.inRoom('kitchen'))
    }
  })

  it('título da reunião: sino ou achado com a sala', () => {
    const [a, b] = view.roster.map((r) => r.seat)
    const bell = meetingTitle(tx, view, {
      reason: 'bell',
      caller: a as string,
      victim: null,
      room: null,
    })
    expect(bell).toContain(nameOf(view, a ?? null))
    const finding = meetingTitle(tx, view, {
      reason: 'finding',
      caller: a as string,
      victim: b as string,
      room: 'kitchen',
    })
    expect(finding).toContain(nameOf(view, b ?? null))
    expect(finding).toContain(tx.inRoom('kitchen'))
  })
})
