// Resume a CPU de cada invocação a partir da saída de `wrangler tail --format json` (Etapa 9).
// Uso: node scripts/cpu-report.mjs <arquivo> [limite em ms]
// Imprime uma tabela em Markdown, por tipo de invocação, só com números: nenhum endereço,
// código de sala, log ou mensagem de erro sai daqui (regra da informação escondida).
// Sai com código 1 se alguma invocação estourou a CPU (erro 1102). Passar do limite de
// referência só aparece na tabela: a documentação não diz se os 10 ms valem para o objeto.
import { readFileSync } from 'node:fs'

const file = process.argv[2]
const limitMs = Number(process.argv[3] ?? 10)
if (!file) {
  console.error('Uso: node scripts/cpu-report.mjs <arquivo> [limite em ms]')
  process.exit(2)
}

/** Separa objetos JSON escritos um depois do outro (em uma ou em várias linhas). */
function splitJson(text) {
  const out = []
  let depth = 0
  let start = -1
  let inString = false
  let escaped = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') inString = true
    else if (c === '{') {
      if (depth === 0) start = i
      depth++
    } else if (c === '}' && depth > 0) {
      depth--
      if (depth === 0) {
        try {
          out.push(JSON.parse(text.slice(start, i + 1)))
        } catch {
          // Linha de aviso do wrangler, não é evento.
        }
      }
    }
  }
  return out
}

/** Tipo da invocação, sem nenhum dado dela (só a forma do evento). */
function kindOf(item) {
  const e = item.event ?? {}
  const model = item.executionModel === 'durableObject' ? 'objeto' : 'worker'
  let kind = 'outro'
  if (e.request) kind = e.request.headers?.upgrade === 'websocket' ? 'conexão (websocket)' : 'fetch'
  else if ('scheduledTime' in e) kind = 'alarme'
  else if (e.getWebSocketEvent || e.webSocketEventType)
    kind = `websocket ${(e.getWebSocketEvent ?? e).webSocketEventType ?? ''}`.trim()
  else if (e.rpcMethod !== undefined || e.type === 'jsrpc') kind = 'rpc'
  return `${model}: ${kind}`
}

const quantile = (sorted, q) =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0

function report(items, limit) {
  const groups = new Map()
  let withCpu = 0
  let exceeded = 0
  for (const item of items) {
    const kind = kindOf(item)
    const g = groups.get(kind) ?? { count: 0, cpu: [], wall: [], exceeded: 0 }
    g.count++
    if (typeof item.cpuTime === 'number') {
      g.cpu.push(item.cpuTime)
      withCpu++
    }
    if (typeof item.wallTime === 'number') g.wall.push(item.wallTime)
    if (item.outcome === 'exceededCpu') {
      g.exceeded++
      exceeded++
    }
    groups.set(kind, g)
  }
  const lines = [
    '| Invocação | Quantas | CPU mediana | CPU p99 | CPU máxima | Acima do limite | Estourou a CPU |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ]
  let over = 0
  for (const [kind, g] of [...groups].sort((a, b) => b[1].count - a[1].count)) {
    const cpu = g.cpu.sort((a, b) => a - b)
    const above = cpu.filter((ms) => ms > limit).length
    over += above
    lines.push(
      `| ${kind} | ${g.count} | ${quantile(cpu, 0.5)} ms | ${quantile(cpu, 0.99)} ms | ${cpu.length ? cpu[cpu.length - 1] : 0} ms | ${above} | ${g.exceeded} |`,
    )
  }
  return { text: lines.join('\n'), total: items.length, withCpu, exceeded, over }
}

const items = splitJson(readFileSync(file, 'utf8')).filter(
  (o) => o && typeof o === 'object' && 'outcome' in o,
)
const r = report(items, limitMs)
console.log(`### CPU por invocação (limite de referência: ${limitMs} ms)\n`)
console.log(`Invocações lidas: ${r.total}; com tempo de CPU: ${r.withCpu}.\n`)
if (r.total === 0) {
  console.log('Nenhuma invocação chegou pelo `wrangler tail`. Confira o token (Workers Tail Read).')
  process.exit(1)
}
if (r.withCpu === 0) {
  // Mostra só os nomes dos campos, para ajustar este roteiro, nunca os valores.
  console.log(
    `O tail não trouxe \`cpuTime\`. Campos recebidos: ${Object.keys(items[0]).sort().join(', ')}.\n`,
  )
}
console.log(r.text)
console.log(`\nAcima de ${limitMs} ms: ${r.over}. Estourou a CPU (erro 1102): ${r.exceeded}.`)
process.exit(r.exceeded > 0 ? 1 : 0)
