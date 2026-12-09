// Sequência (memória): o jogo mostra uma sequência de botões e a pessoa repete (regras, 6.2).
// Errar um botão recomeça a entrada (a sequência continua a mesma).
import { Rand, intArray, isInt, isRecord, param, type PuzzleDef } from '../core.ts'

export interface SequenceInst {
  pads: number
  steps: number[]
}
export interface SequenceState {
  input: number[]
}
export interface SequenceMove {
  pad: number
}

export const sequence: PuzzleDef<SequenceInst, SequenceInst, SequenceState, SequenceMove> = {
  type: 'sequence',
  kind: 'client-verifiable',
  generate(_level, seed, params) {
    const pads = param(params, 'pads')
    const length = param(params, 'steps')
    const rand = new Rand(seed)
    const steps: number[] = []
    for (let i = 0; i < length; i++) {
      // Sem o mesmo botão duas vezes seguidas: fica mais fácil de ver na tela.
      const options = Array.from({ length: pads }, (_, p) => p).filter((p) => p !== steps[i - 1])
      steps.push(rand.pick(options))
    }
    return { pads, steps }
  },
  view: (inst) => ({ pads: inst.pads, steps: [...inst.steps] }),
  initial: () => ({ input: [] }),
  parseState(inst, raw) {
    if (!isRecord(raw) || !Array.isArray(raw.input) || raw.input.length > inst.steps.length) {
      return null
    }
    const input = intArray(raw.input, raw.input.length, 0, inst.pads - 1)
    if (!input || input.some((p, i) => p !== inst.steps[i])) return null
    return { input }
  },
  parseMove: (raw) => (isRecord(raw) && isInt(raw.pad, 0, 15) ? { pad: raw.pad } : null),
  apply(inst, st, move) {
    if (move.pad >= inst.pads || st.input.length >= inst.steps.length) return null
    return inst.steps[st.input.length] === move.pad
      ? { input: [...st.input, move.pad] }
      : { input: [] }
  },
  isSolved: (inst, st) => st.input.length === inst.steps.length,
  progress: (inst, st) => st.input.length / inst.steps.length,
  isMistake: (inst, st, move) => inst.steps[st.input.length] !== move.pad,
  solve: (view, st) => view.steps.slice(st.input.length).map((pad) => ({ pad })),
  reveal: (inst, st) => ({
    data: { pad: inst.steps[st.input.length] ?? null, replay: true },
    state: st,
  }),
  region: (_inst, st) => [st.input.length],
  restart: () => ({ input: [] }),
  local: {
    apply: (view, st, move) => sequence.apply(view, st, move),
    isSolved: (view, st) => sequence.isSolved(view, st),
  },
}
