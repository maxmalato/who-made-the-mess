// Roda lotes de partidas em várias linhas de execução (worker_threads) e junta as medidas.
// Em JavaScript puro para não precisar de tipos do Node; o cálculo (tipado) está em batch.ts.
import { availableParallelism } from 'node:os'
import { Worker } from 'node:worker_threads'

const CHUNK = 100

/**
 * @param {{ players: number[], games: number, workers?: number, rules?: unknown, skill?: unknown,
 *   onProgress?: (done: number, total: number) => void }} opts
 * @returns {Promise<Map<number, unknown[]>>} medidas por número de assentos, na ordem das sementes
 */
export async function runPool(opts) {
  const jobs = []
  for (const players of opts.players) {
    for (let from = 0; from < opts.games; from += CHUNK) {
      jobs.push({ players, from, count: Math.min(CHUNK, opts.games - from) })
    }
  }
  const results = new Map(opts.players.map((p) => [p, new Array(opts.games)]))
  const total = jobs.length
  let done = 0
  const size = Math.max(1, Math.min(opts.workers ?? availableParallelism(), jobs.length))
  const url = new URL('./worker.mjs', import.meta.url)
  await Promise.all(
    Array.from(
      { length: size },
      () =>
        new Promise((resolve, reject) => {
          const worker = new Worker(url, {
            workerData: { rules: opts.rules ?? null, skill: opts.skill ?? null },
          })
          const next = () => {
            const job = jobs.shift()
            if (!job) {
              void worker.terminate().then(resolve)
              return
            }
            worker.postMessage(job)
          }
          worker.on('message', ({ job, metrics }) => {
            const list = results.get(job.players)
            metrics.forEach((m, i) => (list[job.from + i] = m))
            done++
            opts.onProgress?.(done, total)
            next()
          })
          worker.on('error', reject)
          next()
        }),
    ),
  )
  return results
}

/** Lê `--nome valor` da linha de comando. */
export function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback
}

/** "5-12", "8" ou "5,6,8" → lista de números de assentos. */
export function parsePlayers(text) {
  return text.split(',').flatMap((part) => {
    const [a, b] = part.split('-').map(Number)
    if (b === undefined) return [a]
    return Array.from({ length: b - a + 1 }, (_, i) => a + i)
  })
}
