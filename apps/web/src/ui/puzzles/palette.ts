// Cores dos puzzles, sempre com uma letra ou forma junto (nada depende só da cor).
export const PUZZLE_COLORS = [
  '#FF8A7A',
  '#FFD166',
  '#7BE0A4',
  '#7FB2FF',
  '#C69CFF',
  '#FFB067',
  '#5ED3F3',
  '#F4A6D7',
] as const

export const LETTERS = 'ABCDEFGH'

/** Formas dos botões da Sequência (SVG, 0 a 100): círculo, quadrado, triângulo, losango. */
export const PAD_SHAPES = [
  'M50 12 A38 38 0 1 1 49.9 12 Z',
  'M16 16 H84 V84 H16 Z',
  'M50 10 L90 86 H10 Z',
  'M50 8 L92 50 L50 92 L8 50 Z',
] as const

export interface PuzzleCommon {
  paused: boolean
  marked: Set<number>
  play: (move: unknown) => void
}
