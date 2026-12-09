// Limite de mensagens por conexão (spec, seção 8): janela fixa com relógio injetado. Em tempo
// real o limite é mais alto que o dos jogos em turnos (valores em room.json, todos (inicial)).

export interface WindowCounter {
  windowStart: number
  count: number
}

export const EMPTY_COUNTER: WindowCounter = { windowStart: 0, count: 0 }

/** Conta uma mensagem. Devolve o novo contador e se ela passou do limite. */
export function countMessage(
  counter: WindowCounter,
  now: number,
  limit: { windowMs: number; max: number },
): { counter: WindowCounter; allowed: boolean } {
  const fresh = now - counter.windowStart >= limit.windowMs || now < counter.windowStart
  const next = fresh ? { windowStart: now, count: 1 } : { ...counter, count: counter.count + 1 }
  return { counter: next, allowed: next.count <= limit.max }
}
