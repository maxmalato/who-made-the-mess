// Lote de partidas com sementes fixas, e dados de teste com valores trocados (calibração).
import type { BotSkill } from '@who-made-the-mess/bots'
import { DEFAULT_SKILL } from '@who-made-the-mess/bots'
import type { GameData, PuzzleRegistry } from '@who-made-the-mess/engine'
import { simulateGame, type GameMetrics } from './simulate.ts'

/** Semente fixa da partida `index` com `players` assentos (a mesma em toda rodada). */
export const seedFor = (players: number, index: number): number => players * 1_000_000 + index + 1

export interface BatchOptions {
  data: GameData
  puzzles: PuzzleRegistry
  players: number
  /** Primeira partida (índice) e quantas rodar. */
  from: number
  count: number
  /** Remendo sobre `DEFAULT_SKILL` (objetos juntados por chave). */
  skill?: unknown
}

export function runBatch(opts: BatchOptions): GameMetrics[] {
  // Remendo profundo: `{"solveMs":{"hard":90000}}` mantém os outros níveis.
  const skill: BotSkill = mergePatch(DEFAULT_SKILL, opts.skill ?? {})
  const out: GameMetrics[] = []
  for (let i = opts.from; i < opts.from + opts.count; i++) {
    out.push(
      simulateGame({
        data: opts.data,
        puzzles: opts.puzzles,
        players: opts.players,
        seed: seedFor(opts.players, i),
        skill,
      }),
    )
  }
  return out
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

/**
 * Junta um remendo nos dados (objetos por chave; listas e números são trocados inteiros).
 * Ex.: `{ "scare": { "cooldownMs": 40000 } }`. Quem chama valida o resultado com o schema.
 */
export function mergePatch<T>(base: T, patch: unknown): T {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch as T
  if (base === null || typeof base !== 'object' || Array.isArray(base)) return patch as T
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [key, value] of Object.entries(patch as Record<string, Json>)) {
    out[key] = mergePatch(out[key], value)
  }
  return out as T
}
