import { describe, expect, it } from 'vitest'
import type { EventPayload, GameEvent } from '@who-made-the-mess/engine'
import { buzzes, CUES, cueLength, cueOf, pickCue, type Cue } from '../src/lib/sound.ts'

const ev = (payload: EventPayload): GameEvent =>
  ({ at: 0, to: { kind: 'all' }, payload }) as GameEvent

describe('sons', () => {
  it('só eventos públicos tocam som (nada que conte algo privado a quem está perto)', () => {
    expect(cueOf(ev({ type: 'prank-started', prank: 'blackout' }))).toBe('prank')
    expect(cueOf(ev({ type: 'game-finished', winner: 'resident', reason: 'tasks' }))).toBe('end')
    // Privados: tarefa feita, dica pronta, susto visto, chegada de alguém.
    expect(cueOf(ev({ type: 'task-done', station: 'k1', points: 2 } as EventPayload))).toBeNull()
    expect(cueOf(ev({ type: 'hint-ready', station: 'k1' } as EventPayload))).toBeNull()
    expect(
      cueOf(
        ev({ type: 'scare-witnessed', actor: null, victim: 's2', room: 'hall' } as EventPayload),
      ),
    ).toBeNull()
  })

  it('vibra só na travessura e na reunião; nunca no susto (nem no de quem levou)', () => {
    expect(buzzes(ev({ type: 'prank-started', prank: 'blackout' }))).toBe(true)
    expect(buzzes(ev({ type: 'meeting-started' } as EventPayload))).toBe(true)
    expect(
      buzzes(
        ev({ type: 'scare-witnessed', actor: 's1', victim: 's2', room: 'hall' } as EventPayload),
      ),
    ).toBe(false)
    expect(buzzes(ev({ type: 'task-done', station: 'k1', points: 2 } as EventPayload))).toBe(false)
  })

  it('vários eventos juntos: toca só o mais importante', () => {
    expect(pickCue([])).toBeNull()
    expect(
      pickCue([
        ev({ type: 'prank-started', prank: 'blackout' }),
        ev({ type: 'game-finished', winner: 'trickster', reason: 'breakdown' }),
      ]),
    ).toBe('end')
  })

  it('sons curtos e baixos, em frequências confortáveis', () => {
    for (const cue of Object.keys(CUES) as Cue[]) {
      expect(cueLength(cue)).toBeLessThanOrEqual(1.5)
      for (const n of CUES[cue]) {
        expect(n.gain).toBeLessThanOrEqual(0.25)
        expect(n.freq).toBeGreaterThanOrEqual(150)
        expect(n.freq).toBeLessThanOrEqual(2500)
        expect(n.dur).toBeGreaterThan(0)
      }
    }
  })
})
