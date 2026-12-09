// Puzzle falso do protótipo de sensação (roadmap, Etapa 2): a barra enche no tempo do nível
// e então a pessoa toca em "Concluir". Guarda o progresso ao sair (como o puzzle real fará).
// A dica é fingida: a 1ª é grátis; as seguintes param a barra por `waitMs` (regras, 6.4).
import type { StationId } from '@who-made-the-mess/engine'

interface Open {
  station: StationId
  openedAt: number
  /** Instantes das dicas pagas (cada uma para a barra por `waitMs`). */
  paidHints: number[]
}

export class FakePuzzles {
  private saved = new Map<StationId, number>()
  private hints = new Map<StationId, number>()
  private open: Open | null = null
  private readonly waitMs: number
  private readonly freeHints: number

  constructor(waitMs: number, freeHints: number) {
    this.waitMs = waitMs
    this.freeHints = freeHints
  }

  /** Acompanha a estação aberta no motor (`null` = nenhuma). Guarda o progresso ao trocar. */
  sync(station: StationId | null, now: number): void {
    if (this.open?.station === station) return
    if (this.open) this.saved.set(this.open.station, this.progress(now))
    this.open = station ? { station, openedAt: now, paidHints: [] } : null
  }

  /** Tempo de puzzle acumulado na estação aberta. */
  progress(now: number): number {
    const o = this.open
    if (!o) return 0
    const paused = o.paidHints.reduce(
      (sum, h) => sum + Math.min(this.waitMs, Math.max(0, now - h)),
      0,
    )
    return (this.saved.get(o.station) ?? 0) + Math.max(0, now - o.openedAt - paused)
  }

  /** Pede uma dica. Devolve até quando a barra fica parada (ou `null` se foi grátis). */
  hint(now: number): number | null {
    const o = this.open
    if (!o) return null
    const used = this.hints.get(o.station) ?? 0
    this.hints.set(o.station, used + 1)
    if (used < this.freeHints) return null
    o.paidHints.push(now)
    return now + this.waitMs
  }

  /** Até quando a barra está parada por dica paga (ou `null`). */
  waitingUntil(now: number): number | null {
    const last = this.open?.paidHints.at(-1)
    if (last === undefined) return null
    return now < last + this.waitMs ? last + this.waitMs : null
  }

  hintsUsed(station: StationId): number {
    return this.hints.get(station) ?? 0
  }
}
