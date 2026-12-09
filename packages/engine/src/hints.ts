// Dica sob medida (regras, 6.4): o servidor escolhe o tipo de ajuda pelo que a pessoa está
// fazendo. A telemetria vem do cliente e não é confiável: mentir só piora a própria ajuda.
import type { HintKind, PuzzleTelemetry } from './puzzle.ts'
import type { RulesData } from './types.ts'

const MAX_IDLE_MS = 3_600_000
const MAX_COUNT = 1_000

const safeInt = (raw: unknown, max: number): number =>
  typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(max, Math.floor(raw))) : 0

/** Telemetria vinda do cliente, conferida (números inteiros, não negativos e limitados). */
export function sanitizeTelemetry(raw: unknown): PuzzleTelemetry {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  return {
    idleMs: safeInt(r.idleMs, MAX_IDLE_MS),
    mistakes: safeInt(r.mistakes, MAX_COUNT),
    repeats: safeInt(r.repeats, MAX_COUNT),
  }
}

/**
 * Ordem (a testar): laço → recomeçar; erros seguidos → revela um acerto; perto do fim →
 * "falta pouco"; parada → lembra a regra. Sem sinal nenhum, revela um acerto (quem pediu
 * ajuda precisa de algo concreto).
 */
export function chooseHintKind(
  telemetry: PuzzleTelemetry,
  progress: number,
  rules: RulesData,
): HintKind {
  const h = rules.hints
  if (telemetry.repeats >= h.loopRepeats) return 'restart'
  if (telemetry.mistakes >= h.offerAfterMistakes) return 'reveal'
  if (progress >= h.almostProgress) return 'almost'
  if (telemetry.idleMs >= h.idleMs) return 'reminder'
  return 'reveal'
}
