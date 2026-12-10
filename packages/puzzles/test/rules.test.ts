// Regras de cada tipo em casos pequenos e conferíveis à mão.
import { describe, expect, it } from 'vitest'
import {
  lights,
  minimalPresses,
  nextWordsGuess,
  pipes,
  rotate,
  sequence,
  SHAPES,
  sliding,
  slidingSolvable,
  solveSliding,
  sudoku,
  vaultBounds,
  wires,
} from '../src/index.ts'

describe('Fios', () => {
  it('ligar uma ponta da direita já usada desfaz a ligação anterior', () => {
    const inst = { left: [0, 1, 2], right: [2, 0, 1] }
    let st = wires.initial(inst)
    st = wires.apply(inst, st, { left: 0, right: 1 }) ?? st
    st = wires.apply(inst, st, { left: 1, right: 1 }) ?? st
    expect(st.links).toEqual([null, 1, null])
  })
})

describe('Luzes', () => {
  it('tocar no centro de 3×3 troca a cruz; um toque desperdiçado conta como erro', () => {
    const grid = [false, true, false, true, true, true, false, true, false]
    expect(minimalPresses(3, grid)).toEqual([4])
    const inst = { size: 3, grid }
    expect(lights.isMistake(inst, lights.initial(inst), { cell: 0 })).toBe(true)
    expect(lights.isMistake(inst, lights.initial(inst), { cell: 4 })).toBe(false)
    expect(
      lights.isSolved(inst, lights.apply(inst, lights.initial(inst), { cell: 4 }) ?? { grid }),
    ).toBe(true)
  })
})

describe('Deslizante', () => {
  it('só desliza peça vizinha do vazio; o solucionador acha o caminho mais curto', () => {
    const inst = { size: 3, board: [1, 2, 3, 4, 5, 6, 0, 7, 8] }
    const st = sliding.initial(inst)
    expect(sliding.apply(inst, st, { cell: 0 })).toBeNull()
    expect(solveSliding(3, inst.board)).toEqual([7, 8])
    expect(sliding.parseState(inst, { board: [1, 1, 3, 4, 5, 6, 0, 7, 8] })).toBeNull()
  })

  it('tabuleiro sem solução (duas peças trocadas) é recusado e não gasta busca', () => {
    const inst = { size: 3, board: [1, 2, 3, 4, 5, 6, 0, 7, 8] }
    const swapped = [2, 1, 3, 4, 5, 6, 7, 8, 0]
    expect(slidingSolvable(3, [1, 2, 3, 4, 5, 6, 7, 8, 0])).toBe(true)
    expect(slidingSolvable(3, inst.board)).toBe(true)
    expect(slidingSolvable(3, swapped)).toBe(false)
    expect(sliding.parseState(inst, { board: swapped })).toBeNull()
    expect(solveSliding(3, swapped)).toBeNull()
    // 4×4: o vazio numa linha par muda a regra; a paridade continua certa.
    expect(slidingSolvable(4, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15])).toBe(true)
    expect(slidingSolvable(4, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14, 0])).toBe(false)
  })
})

describe('Encanamento', () => {
  it('girar quatro vezes volta ao início; reta deitada liga Oeste e Leste', () => {
    expect(rotate(SHAPES.elbow, 4)).toBe(SHAPES.elbow)
    expect(rotate(SHAPES.straight, 1)).toBe(2 | 8)
    const inst = {
      size: 1,
      shapes: [SHAPES.straight],
      source: 0,
      sink: 0,
      start: [0],
      path: [0],
      turns: [1],
    }
    expect(pipes.isSolved(inst, { rot: [0] })).toBe(false)
    expect(pipes.isSolved(inst, { rot: [1] })).toBe(true)
    expect(pipes.isSolved(inst, { rot: [3] })).toBe(true)
  })
})

describe('Sudoku mini', () => {
  it('não deixa mudar um dado fixo; a dica corrige primeiro a casa errada', () => {
    const solution = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1]
    const givens = solution.map((n, i) => (i % 3 === 0 ? n : 0))
    const inst = { size: 4, boxRows: 2, boxCols: 2, givens, solution }
    const st = { grid: givens.map((n, i) => (i === 1 ? 3 : n)) }
    expect(sudoku.apply(inst, st, { cell: 0, value: 2 })).toBeNull()
    expect(sudoku.reveal(inst, st).data).toEqual({ cell: 1, value: 2 })
    expect(sudoku.restart(inst, st).grid[1]).toBe(0)
  })
})

describe('Sequência', () => {
  it('errar um botão recomeça a entrada', () => {
    const inst = { pads: 4, steps: [0, 2, 1] }
    let st = sequence.initial(inst)
    st = sequence.apply(inst, st, { pad: 0 }) ?? st
    expect(st.input).toEqual([0])
    st = sequence.apply(inst, st, { pad: 3 }) ?? st
    expect(st.input).toEqual([])
    expect(sequence.parseState(inst, { input: [0, 1] })).toBeNull()
  })
})

describe('Cofre e Palavras (solucionador sem o segredo)', () => {
  it('Cofre: estreita o intervalo de cada posição pelas respostas', () => {
    const st = {
      attempts: [{ guess: [5, 5], marks: ['up', 'ok'] as ('ok' | 'up' | 'down')[] }],
      revealed: [null, null],
    }
    expect(vaultBounds({ digits: 2 }, st)).toEqual([
      [6, 9],
      [5, 5],
    ])
  })

  it('Palavras: mantém as letras certas e não repete letra onde levou "não"', () => {
    const st = {
      attempts: [{ guess: 'OLOB', marks: ['no', 'no', 'no', 'no'] as ('ok' | 'no')[] }],
      revealed: [null, 'O', null, null],
    }
    const guess = nextWordsGuess({ letters: 'OLOB' }, st)
    expect(guess?.[1]).toBe('O')
    expect(guess?.[0]).not.toBe('O')
    expect(guess?.[3]).not.toBe('B')
  })
})
