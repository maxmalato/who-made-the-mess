import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { GAME_ID, advance, nextDeadline } from '../src/index.ts'
import { cloneState } from '../src/util.ts'
import { deepFreeze, isDeepFrozen } from './support/deep-freeze.ts'
import { start } from './support/fixtures.ts'

describe('engine', () => {
  it('expõe o identificador do jogo', () => {
    expect(GAME_ID).toBe('who-made-the-mess')
  })
})

describe('deepFreeze (apoio aos testes de propriedade)', () => {
  it('congela qualquer valor JSON em todos os níveis', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        expect(isDeepFrozen(deepFreeze(value))).toBe(true)
      }),
    )
  })

  it('faz uma mutação falhar em modo estrito', () => {
    const state = deepFreeze({ seats: [{ id: 'a' }] })
    expect(() => {
      ;(state.seats[0] as { id: string }).id = 'b'
    }).toThrow(TypeError)
  })
})

describe('cloneState (cópia do estado a cada passo)', () => {
  it('copia o que muda e divide só regras, mapa e a instância do puzzle', () => {
    const s = start(8, 3)
    const seat = s.seatOrder.find((x) => s.players[x]?.side === 'resident') as string
    const task = s.players[seat]?.tasks[0]
    if (!task) throw new Error('sem tarefa')
    task.puzzle = {
      generation: 0,
      kind: 'client-verifiable',
      inst: { a: 1 },
      view: { b: 2 },
      state: { c: 3 },
      mistakes: 0,
      hint: null,
      swapReadyAt: null,
    }
    const c = cloneState(s)
    expect(c).toEqual(s)
    expect(c.rules).toBe(s.rules)
    expect(c.map).toBe(s.map)
    const copied = c.players[seat]?.tasks[0]?.puzzle
    expect(copied?.inst).toBe(task.puzzle.inst)
    expect(copied?.view).toBe(task.puzzle.view)
    expect(copied?.state).not.toBe(task.puzzle.state)
    expect(c.players).not.toBe(s.players)
    expect(c.players[seat]).not.toBe(s.players[seat])
    expect(c.players[seat]?.tasks[0]).not.toBe(task)
    expect(c.players[seat]?.cooldowns).not.toBe(s.players[seat]?.cooldowns)
    expect(c.effects).not.toBe(s.effects)
  })
})

describe('advance sem prazo vencido', () => {
  it('não copia o estado: devolve a entrada ou só anda o relógio', () => {
    const s = start(8, 1)
    const deadline = nextDeadline(s) as number
    expect(advance(s, s.now).state).toBe(s)
    const later = advance(s, deadline - 1)
    expect(later.events).toEqual([])
    expect(later.state.now).toBe(deadline - 1)
    expect(later.state.players).toBe(s.players)
    expect(s.now).toBe(0)
  })
})
