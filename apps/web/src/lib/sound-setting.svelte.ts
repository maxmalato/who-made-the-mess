// Som ligado ou desligado, por aparelho (guardado no próprio aparelho; não é dado pessoal).
const KEY = 'wmtm.sound'

function load(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

class SoundSetting {
  on = $state(load())

  toggle(): void {
    this.on = !this.on
    try {
      localStorage.setItem(KEY, this.on ? 'on' : 'off')
    } catch {
      // Sem armazenamento (navegação privada): vale só nesta visita.
    }
  }
}

export const soundSetting = new SoundSetting()
