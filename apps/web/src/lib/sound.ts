// Sons do jogo (Etapa 8): originais, gerados no navegador com a Web Audio API (sem arquivos de
// áudio e sem dependência). Som é sempre um extra: todo som acompanha um aviso na tela, e cada
// aparelho pode desligar.
//
// Só eventos PÚBLICOS tocam som (travessura, reunião, fim da partida), porque todos os recebem ao
// mesmo tempo. Um som de "tarefa feita", "dica pronta" ou "susto" no celular contaria a quem está
// perto algo que só a pessoa sabe (por exemplo, que ela é Moradora ou que levou um susto). No
// modo mesa com a mesa ligada, só a mesa toca; os celulares ficam quietos.
import type { GameEvent } from '@who-made-the-mess/engine'

export type Cue = 'prank' | 'meeting' | 'end'

/** Uma nota: frequência (Hz), início e duração (s), forma da onda e volume (0 a 1). */
export interface Note {
  freq: number
  at: number
  dur: number
  wave: 'sine' | 'triangle' | 'square'
  gain: number
}

// Desenhos originais, curtos e suaves (público de 8 anos ou mais; nada de susto alto).
export const CUES: Record<Cue, readonly Note[]> = {
  // Travessura: "di-dum, di-dum", alerta amigável.
  prank: [
    { freq: 784, at: 0, dur: 0.16, wave: 'triangle', gain: 0.22 },
    { freq: 587, at: 0.18, dur: 0.16, wave: 'triangle', gain: 0.22 },
    { freq: 784, at: 0.4, dur: 0.16, wave: 'triangle', gain: 0.22 },
    { freq: 587, at: 0.58, dur: 0.22, wave: 'triangle', gain: 0.22 },
  ],
  // Reunião: duas batidas de sino (fundamental e um harmônico mais fraco).
  meeting: [
    { freq: 880, at: 0, dur: 0.7, wave: 'sine', gain: 0.2 },
    { freq: 2217, at: 0, dur: 0.35, wave: 'sine', gain: 0.05 },
    { freq: 880, at: 0.45, dur: 0.9, wave: 'sine', gain: 0.2 },
    { freq: 2217, at: 0.45, dur: 0.4, wave: 'sine', gain: 0.05 },
  ],
  // Fim da partida: arpejo para cima (igual para os dois lados).
  end: [
    { freq: 523, at: 0, dur: 0.18, wave: 'triangle', gain: 0.2 },
    { freq: 659, at: 0.15, dur: 0.18, wave: 'triangle', gain: 0.2 },
    { freq: 784, at: 0.3, dur: 0.18, wave: 'triangle', gain: 0.2 },
    { freq: 1047, at: 0.45, dur: 0.5, wave: 'triangle', gain: 0.2 },
  ],
}

/** Ordem de importância quando vários eventos chegam juntos (toca um só). */
const PRIORITY: readonly Cue[] = ['end', 'meeting', 'prank']

/** O som de um evento, ou null. Só eventos públicos (veja o comentário no topo). */
/**
 * Vibra só nos avisos públicos que pedem atenção já: travessura e reunião (decisão de
 * 10/12/2026, ponto em aberto 27 das regras). Nunca no susto: com todos na mesma sala de
 * verdade, a vibração contaria a eliminação antes de alguém achar a sombra.
 */
export function buzzes(event: GameEvent): boolean {
  const t = event.payload.type
  return t === 'prank-started' || t === 'meeting-started'
}

export function cueOf(event: GameEvent): Cue | null {
  const p = event.payload
  if (p.type === 'prank-started') return 'prank'
  if (p.type === 'meeting-started') return 'meeting'
  if (p.type === 'game-finished') return 'end'
  return null
}

/** O som mais importante de um lote de eventos novos, ou null. */
export function pickCue(events: readonly GameEvent[]): Cue | null {
  const cues = new Set<Cue>()
  for (const e of events) {
    const c = cueOf(e)
    if (c) cues.add(c)
  }
  return PRIORITY.find((c) => cues.has(c)) ?? null
}

/** Duração de um som, em segundos. */
export function cueLength(cue: Cue): number {
  return Math.max(...CUES[cue].map((n) => n.at + n.dur))
}

// ---------- Tocar (navegador) ----------

type AudioCtor = typeof AudioContext
let ctx: AudioContext | null = null

function audioCtor(): AudioCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

/**
 * Prepara o áudio no primeiro toque ou tecla (os navegadores só liberam som depois de um gesto
 * da pessoa). Chamar uma vez ao abrir o app.
 */
export function armAudio(): void {
  const Ctor = audioCtor()
  if (!Ctor) return
  const unlock = (): void => {
    try {
      if (!ctx) ctx = new Ctor()
      if (ctx.state === 'suspended') void ctx.resume()
    } catch {
      // Sem áudio neste aparelho: o jogo segue só com os avisos na tela.
    }
  }
  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('keydown', unlock)
}

/** Toca um som (se o áudio já foi liberado por um gesto). Nunca lança erro. */
export function playCue(cue: Cue): void {
  if (!ctx || ctx.state !== 'running') return
  try {
    const t0 = ctx.currentTime + 0.02
    for (const n of CUES[cue]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = n.wave
      osc.frequency.setValueAtTime(n.freq, t0 + n.at)
      // Envelope curto: sobe em 10 ms e cai até quase zero (sem estalo).
      gain.gain.setValueAtTime(0.0001, t0 + n.at)
      gain.gain.exponentialRampToValueAtTime(n.gain, t0 + n.at + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t0 + n.at)
      osc.stop(t0 + n.at + n.dur + 0.02)
    }
  } catch {
    // Ignora: o som é só um extra.
  }
}
