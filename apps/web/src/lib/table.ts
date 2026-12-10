// Regra da tela da mesa (CLAUDE.md, Qualidade): só é oferecida em tela física grande e nunca
// em celular, em pé ou deitado.
export const TABLE_MIN_SCREEN_PX = 600

/** O que o navegador diz sobre o aparelho (os campos de celular faltam em navegadores antigos). */
export interface DeviceInfo {
  readonly screen: Pick<Screen, 'width' | 'height'>
  /** `navigator.userAgent`. */
  readonly userAgent?: string | undefined
  /** `navigator.userAgentData.mobile` (só em Chromium recente). */
  readonly mobile?: boolean | undefined
}

// "Mobi" é o marcador de celular recomendado pela MDN (detecção pelo user agent); iPhone e iPod
// entram por garantia. Tablets (iPad, Android sem "Mobile") e TVs não têm esse marcador.
const MOBILE_UA = /Mobi|iPhone|iPod/i

/**
 * Indica se o aparelho pode mostrar a mesa: não se declara celular e o menor lado da tela tem
 * pelo menos 600 px. Só o tamanho não basta: celulares grandes e alguns navegadores Android
 * informam uma tela maior que a real.
 */
export function canShowTable(device: DeviceInfo): boolean {
  if (device.mobile === true) return false
  if (device.userAgent !== undefined && MOBILE_UA.test(device.userAgent)) return false
  return Math.min(device.screen.width, device.screen.height) >= TABLE_MIN_SCREEN_PX
}

/** Lê o aparelho atual no navegador. */
export function currentDevice(): DeviceInfo {
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } }
  return { screen: window.screen, userAgent: nav.userAgent, mobile: nav.userAgentData?.mobile }
}
