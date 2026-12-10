// Ficha da pessoa: forma + cor + letra (nada depende só da cor). Spec, seção 11.1.
// Arte final aprovada pelo dono do projeto em 10/12/2026 (mockup 19): as 8 primeiras são as dos
// mockups (a cruz com braços mais grossos); pentágono, estrela, coração e divisa são as fichas
// de 9 a 12. `cy` é o meio visual da forma (onde a letra fica centrada); `round` arredonda os
// cantos com um traço da mesma cor (a forma encolhe para não ficar maior que as outras).
export interface BadgeDef {
  shape: string
  color: string
  cy: number
  round?: boolean
}
export const BADGES: readonly BadgeDef[] = [
  { shape: 'M50 6 A44 44 0 1 1 49.9 6 Z', color: '#FF8A7A', cy: 50 },
  {
    shape: 'M24 8 H76 Q92 8 92 24 V76 Q92 92 76 92 H24 Q8 92 8 76 V24 Q8 8 24 8 Z',
    color: '#7FB2FF',
    cy: 50,
  },
  { shape: 'M50 6 L96 90 H4 Z', color: '#FFD166', cy: 64 },
  { shape: 'M50 3 L97 50 L50 97 L3 50 Z', color: '#7BE0A4', cy: 50 },
  { shape: 'M27 10 H73 L96 50 L73 90 H27 L4 50 Z', color: '#F4A6D7', cy: 50 },
  { shape: 'M32 5 H68 L95 32 V68 L68 95 H32 L5 68 V32 Z', color: '#8D96C4', cy: 50 },
  { shape: 'M8 8 H92 V62 L50 94 L8 62 Z', color: '#B9A4FF', cy: 44 },
  { shape: 'M31 4 H69 V31 H96 V69 H69 V96 H31 V69 H4 V31 H31 Z', color: '#5ED3F3', cy: 50 },
  { shape: 'M50 4 L96 38 L79 94 H21 L4 38 Z', color: '#FFB067', cy: 56, round: true },
  {
    shape:
      'M50 10 L65.9 32.2 L91.8 40.4 L75.7 62.3 L75.9 89.6 L50 81 L24.1 89.6 L24.3 62.3 L8.2 40.4 L34.1 32.2 Z',
    color: '#E8E1C4',
    cy: 56,
    round: true,
  },
  {
    shape:
      'M50 93 C22 74 5 58 5 35 C5 19 17 8 31 8 C40 8 46 13 50 21 C54 13 60 8 69 8 C83 8 95 19 95 35 C95 58 78 74 50 93 Z',
    color: '#FF6FA8',
    cy: 46,
  },
  { shape: 'M6 6 L50 24 L94 6 V62 L50 94 L6 62 Z', color: '#B8E05E', cy: 56, round: true },
]
/** Ficha vazada de quem foi eliminado (sempre junto da borda tracejada e do texto). */
export const OUT_FILL = '#2E3768'
export const OUT_LINE = '#B9C0EE'
export const OUT_LETTER = '#D9DDFB'
export const INK = '#161A33'
