// Contador de uso (spec, seção 9; plano gratuito): quantas salas e partidas por dia (UTC, o mesmo
// reinício dos limites da Cloudflare). Passou do teto, a criação de sala (ou o início da partida)
// responde "servidor cheio". Só números: nenhum dado de pessoa.
import { DurableObject } from 'cloudflare:workers'
import { roomParams } from '@who-made-the-mess/content'

export const USAGE_NAME = 'usage'

export type UsageKind = 'room' | 'game'

export interface UsageCount {
  /** Dia em UTC (AAAA-MM-DD). */
  day: string
  rooms: number
  games: number
}

const KEY = 'count'

export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10)
}

export class Usage extends DurableObject<Env> {
  /** Conta uma sala ou partida; `false` se o teto do dia já foi atingido. */
  async reserve(kind: UsageKind, now: number): Promise<boolean> {
    const day = utcDay(now)
    const stored = await this.ctx.storage.get<UsageCount>(KEY)
    const count = stored?.day === day ? stored : { day, rooms: 0, games: 0 }
    const max = kind === 'room' ? roomParams.usage.maxRoomsPerDay : roomParams.usage.maxGamesPerDay
    const used = kind === 'room' ? count.rooms : count.games
    if (used >= max) return false
    const next = kind === 'room' ? { ...count, rooms: used + 1 } : { ...count, games: used + 1 }
    await this.ctx.storage.put(KEY, next)
    return true
  }

  async read(now: number): Promise<UsageCount> {
    const day = utcDay(now)
    const stored = await this.ctx.storage.get<UsageCount>(KEY)
    return stored?.day === day ? stored : { day, rooms: 0, games: 0 }
  }
}
