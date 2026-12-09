// Regra da tela da mesa (CLAUDE.md, Qualidade): só é oferecida em tela física grande.
export const TABLE_MIN_SCREEN_PX = 600

/** Indica se a tela permite mostrar a mesa: Math.min(largura, altura) >= 600. */
export function canShowTable(screen: Pick<Screen, 'width' | 'height'>): boolean {
  return Math.min(screen.width, screen.height) >= TABLE_MIN_SCREEN_PX
}
