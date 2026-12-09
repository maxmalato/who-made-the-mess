// Linha de execução da simulação: recebe { players, from, count } e devolve as medidas.
import { parentPort, workerData } from 'node:worker_threads'
import { gameData, parseGameData, wordList } from '@who-made-the-mess/content'
import { createPuzzleRegistry } from '@who-made-the-mess/puzzles'
import { mergePatch, runBatch } from './batch.ts'

// Dados com o remendo de calibração (se houver), validados pelo mesmo schema do jogo.
const data = workerData.rules
  ? parseGameData({ rules: mergePatch(gameData.rules, workerData.rules), map: gameData.map })
  : gameData
const puzzles = createPuzzleRegistry({ words: wordList })
const skill = workerData.skill ?? {}

parentPort.on('message', (job) => {
  const metrics = runBatch({ data, puzzles, skill, ...job })
  parentPort.postMessage({ job, metrics })
})
