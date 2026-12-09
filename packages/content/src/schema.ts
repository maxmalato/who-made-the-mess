// Schemas (Zod 4) dos dados do jogo. Todo valor (inicial) das regras passa por aqui antes de
// chegar ao motor; um dado inválido falha cedo, com mensagem clara.
import type { Door, MansionMap, RoomId, RulesData } from '@who-made-the-mess/engine'
import { z } from 'zod'

export const ROOM_IDS = [
  'attic',
  'library',
  'guestRoom',
  'kitchen',
  'hall',
  'diningRoom',
  'basement',
  'conservatory',
  'garage',
] as const satisfies readonly RoomId[]

const roomId = z.enum(ROOM_IDS)
const level = z.enum(['easy', 'medium', 'hard'])
const ms = z.number().int().nonnegative()
const positiveMs = z.number().int().positive()
const count = z.number().int().nonnegative()
const doorSchema = z
  .tuple([roomId, roomId])
  .refine(([a, b]) => a < b, 'A porta deve ter as salas em ordem alfabética e diferentes.')

export const mansionMapSchema: z.ZodType<MansionMap> = z
  .object({
    rooms: z.array(
      z.object({
        id: roomId,
        level,
        grid: z.tuple([count, count]),
        stations: z.array(
          z.object({
            id: z.string().regex(/^[a-z][a-zA-Z]*(-[a-z]+)+$/),
            room: roomId,
            kind: z.enum(['puzzle', 'bell', 'presenceBoard', 'fuses', 'valve']),
          }),
        ),
      }),
    ),
    doors: z.array(doorSchema),
    secretPassages: z.array(doorSchema),
    startRoom: roomId,
  })
  .superRefine((map, ctx) => {
    const ids = map.rooms.map((r) => r.id)
    if (new Set(ids).size !== ids.length || ids.length !== ROOM_IDS.length) {
      ctx.addIssue({ code: 'custom', message: 'Cada sala deve aparecer exatamente uma vez.' })
    }
    const grids = map.rooms.map((r) => r.grid.join(','))
    if (new Set(grids).size !== grids.length) {
      ctx.addIssue({ code: 'custom', message: 'Duas salas na mesma posição da grade.' })
    }
    const stations = map.rooms.flatMap((r) => r.stations.map((s) => ({ ...s, owner: r.id })))
    if (new Set(stations.map((s) => s.id)).size !== stations.length) {
      ctx.addIssue({ code: 'custom', message: 'Id de estação repetido.' })
    }
    for (const s of stations) {
      if (s.room !== s.owner) {
        ctx.addIssue({ code: 'custom', message: `A estação ${s.id} está na sala errada.` })
      }
    }
    const key = (d: Door): string => d.join('|')
    const all = [...map.doors, ...map.secretPassages].map(key)
    if (new Set(all).size !== all.length) {
      ctx.addIssue({ code: 'custom', message: 'Porta ou passagem repetida.' })
    }
  })

const prank = z.object({ durationMs: positiveMs, cooldownMs: ms })

export const rulesDataSchema: z.ZodType<RulesData> = z
  .object({
    players: z.object({ min: z.number().int().min(2), max: z.number().int().min(2) }),
    tricksterCountByPlayers: z.record(z.string().regex(/^\d+$/), z.number().int().positive()),
    partyDurationsMs: z.object({ default: positiveMs, options: z.array(positiveMs).min(1) }),
    walkMs: positiveMs,
    secretPassageMs: positiveMs,
    startProtectionMs: ms,
    scare: z.object({ cooldownMs: ms, afterMeetingCooldownMs: ms }),
    bell: z.object({ usesPerSeat: count }),
    meeting: z.object({
      openingMs: positiveMs,
      chatMs: positiveMs,
      voteMs: positiveMs,
      resultMs: positiveMs,
      cancelsEffects: z.boolean(),
      endVoteWhenAllVoted: z.boolean(),
    }),
    tasks: z.object({
      perResident: z.object({ easy: count, medium: count, hard: count }),
      decoyMs: positiveMs,
      maxSameTypePerSeat: z.number().int().positive(),
    }),
    puzzleTypes: z
      .array(
        z.enum(['wires', 'lights', 'sliding', 'pipes', 'sudoku', 'sequence', 'vault', 'words']),
      )
      .min(1),
    points: z.object({
      easy: z.number().int().positive(),
      medium: z.number().int().positive(),
      hard: z.number().int().positive(),
    }),
    hints: z.object({
      freeCount: count,
      waitMs: ms,
      pointPenalty: count,
      minPoints: z.number().int().positive(),
      offerAfterMistakes: count,
      idleMs: ms,
    }),
    swapPuzzleWaitMs: ms,
    pranks: z.object({
      blackout: prank,
      doorLock: prank,
      breakdown: z.object({
        deadlineMs: positiveMs,
        cooldownMs: ms,
        maxPerMatch: count,
        blockedLastMs: ms,
      }),
      secretPassage: z.object({ cooldownMs: ms }),
    }),
    repair: z.object({ fusesHoldMs: positiveMs, valveHoldMs: positiveMs }),
    presenceBoard: z.object({ viewMs: positiveMs, cooldownMs: ms }),
    abilities: z.object({
      peek: z.object({ viewMs: positiveMs, cooldownMs: ms }),
      quickHands: z.object({ repairFactor: z.number().gt(0).lte(1) }),
    }),
    specials: z.object({
      watcher: z.object({ minPlayers: count }),
      caretaker: z.object({ minPlayers: count }),
      sneaky: z.object({ minPlayers: count, minTricksters: count }),
    }),
    chat: z.object({
      maxLength: z.number().int().positive(),
      minIntervalMs: ms,
      phrases: z.array(
        z.object({
          id: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
          args: z.array(z.enum(['room', 'seat'])),
        }),
      ),
    }),
    maxNotices: z.number().int().positive(),
  })
  .superRefine((rules, ctx) => {
    if (rules.players.min > rules.players.max) {
      ctx.addIssue({ code: 'custom', message: 'players.min maior que players.max.' })
    }
    for (let n = rules.players.min; n <= rules.players.max; n++) {
      const t = rules.tricksterCountByPlayers[String(n)]
      if (t === undefined || t >= n - t) {
        ctx.addIssue({
          code: 'custom',
          message: `Número de Traquinas inválido para ${n} assentos.`,
        })
      }
    }
    if (!rules.partyDurationsMs.options.includes(rules.partyDurationsMs.default)) {
      ctx.addIssue({ code: 'custom', message: 'A duração padrão deve estar entre as opções.' })
    }
    if (new Set(rules.puzzleTypes).size !== rules.puzzleTypes.length) {
      ctx.addIssue({ code: 'custom', message: 'Tipo de puzzle repetido.' })
    }
    const phraseIds = rules.chat.phrases.map((p) => p.id)
    if (new Set(phraseIds).size !== phraseIds.length) {
      ctx.addIssue({ code: 'custom', message: 'Frase pronta repetida.' })
    }
  })
