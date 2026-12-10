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

/** Parâmetros de um tipo nos três níveis, com limites que o gerador aguenta. */
const levels = <T extends z.ZodType>(shape: T) =>
  z.object({ easy: shape, medium: shape, hard: shape })
const between = (min: number, max: number) => z.number().int().min(min).max(max)
const sudokuLevel = z
  .object({
    size: between(4, 9),
    boxRows: between(1, 9),
    boxCols: between(1, 9),
    givens: between(0, 81),
  })
  .refine((p) => p.boxRows * p.boxCols === p.size, 'Sudoku: caixa deve ter size casas.')
  .refine((p) => p.givens < p.size * p.size, 'Sudoku: dados demais.')

export const puzzleParamsSchema = z.object({
  wires: levels(z.object({ pairs: between(2, 8) })),
  lights: levels(z.object({ size: between(2, 6), presses: between(1, 36) })),
  // O solucionador do Deslizante (IDA*) tem limite de busca: até 4×4.
  sliding: levels(z.object({ size: between(2, 4), scramble: between(1, 60) })),
  pipes: levels(z.object({ size: between(2, 7) })),
  sudoku: levels(sudokuLevel),
  sequence: levels(z.object({ pads: between(2, 9), steps: between(1, 16) })),
  vault: levels(z.object({ digits: between(1, 8) })),
  words: levels(z.object({ letters: between(3, 8) })),
})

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
    puzzleParams: puzzleParamsSchema,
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
      almostProgress: z.number().gt(0).lte(1),
      loopRepeats: z.number().int().positive(),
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

/**
 * Lista curada de Palavras (spec, seção 6): por número de letras, só A a Z maiúsculas (sem
 * acento nem cedilha), sem repetir e sem duas palavras anagramas (a resposta é única).
 */
export const wordListSchema = z
  .record(z.string().regex(/^[0-9]+$/), z.array(z.string().regex(/^[A-Z]+$/)).min(1))
  .superRefine((list, ctx) => {
    for (const [length, words] of Object.entries(list)) {
      const seen = new Map<string, string>()
      for (const word of words) {
        if (word.length !== Number(length)) {
          ctx.addIssue({ code: 'custom', message: `"${word}" não tem ${length} letras.` })
        }
        if (new Set(word).size === 1) {
          ctx.addIssue({ code: 'custom', message: `"${word}" tem uma letra só.` })
        }
        const key = [...word].sort().join('')
        const other = seen.get(key)
        if (other !== undefined) {
          ctx.addIssue({ code: 'custom', message: `"${other}" e "${word}" são anagramas.` })
        }
        seen.set(key, word)
      }
    }
  })

/**
 * Metas da simulação (regras, seção 13; todas (inicial)). Taxa de vitória dos Moradores por número
 * de assentos [mín, máx]; mediana da duração [mín, máx]; fração mínima de partidas com reunião e
 * com cada travessura; e o tamanho da checagem reduzida que roda na CI (e as diferenças já explicadas).
 */
const fraction = z.number().min(0).max(1)

export const simTargetsSchema = z.object({
  residentWinRate: z.record(z.string().regex(/^[0-9]+$/), z.tuple([fraction, fraction])),
  medianDurationMs: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  minMeetingRate: fraction,
  minPrankUseRate: fraction,
  ci: z.object({
    players: z.array(z.number().int().min(1)).min(1),
    games: z.number().int().min(1),
    /**
     * Metas que a simulação ainda não cumpre, com o motivo registrado nas regras (ponto em aberto).
     * A CI mostra, mas não falha por elas. Formato "assentos:meta", ex.: "6:residentWinRate".
     */
    knownGaps: z.array(z.string().regex(/^[0-9]+:[A-Za-z.]+$/)),
  }),
})

export type SimTargets = z.infer<typeof simTargetsSchema>

/**
 * Listas de apelidos (regras, seção 12: adjetivo + animal, em PT-BR e EN). As duas línguas são
 * alinhadas por índice, então o mesmo par vale nos dois idiomas. Sem repetir e sem texto vazio.
 */
const word = z.string().regex(/^\p{L}+$/u)
export const nicknameListSchema = z
  .object({
    animals: z.array(z.object({ pt: word, ptGender: z.enum(['m', 'f']), en: word })).min(12),
    traits: z.array(z.object({ ptM: word, ptF: word, en: word })).min(12),
  })
  .superRefine((list, ctx) => {
    const unique = (values: string[], what: string): void => {
      if (new Set(values).size !== values.length)
        ctx.addIssue({ code: 'custom', message: `${what} repetido.` })
    }
    unique(
      list.animals.map((a) => a.pt),
      'Animal (PT)',
    )
    unique(
      list.animals.map((a) => a.en),
      'Animal (EN)',
    )
    unique(
      list.traits.map((t) => t.ptM),
      'Adjetivo (PT)',
    )
    unique(
      list.traits.map((t) => t.en),
      'Adjetivo (EN)',
    )
  })

export type NicknameList = z.infer<typeof nicknameListSchema>

/**
 * Parâmetros das salas (kit e servidor; spec, seções 8 a 10). Todos (inicial): mínimo de
 * pessoas, tempo até o bot assumir, expiração (sala, lobby parado, fim, partida abandonada), agrupamento, gravação, limites de mensagem e o
 * teto diário de uso do plano gratuito.
 */
export const nameLengthSchema = z
  .object({ min: z.number().int().min(1), max: z.number().int().max(24) })
  .refine((n) => n.min <= n.max, 'Mínimo maior que o máximo.')

export type NameLength = z.infer<typeof nameLengthSchema>

export const roomParamsSchema = z.object({
  minHumans: z.number().int().min(1),
  /** Tamanho do nome digitado no lobby (inicial). */
  nameLength: nameLengthSchema,
  botTakeoverMs: positiveMs,
  botThinkMs: positiveMs,
  roomTtlMs: positiveMs,
  lobbyIdleMs: positiveMs,
  finishedTtlMs: positiveMs,
  abandonedMs: positiveMs,
  batchMs: z.number().int().min(10).max(250),
  persistEveryMs: positiveMs,
  messages: z.object({
    windowMs: positiveMs,
    max: z.number().int().positive(),
    maxBytes: z.number().int().min(1024),
  }),
  usage: z.object({
    maxRoomsPerDay: z.number().int().positive(),
    maxGamesPerDay: z.number().int().positive(),
  }),
})

export type RoomParams = z.infer<typeof roomParamsSchema>

/**
 * Palavras bloqueadas em nomes (e, depois, no chat). Melhor esforço: `contains` vale dentro de
 * qualquer parte do texto; `words` só vale como palavra inteira (para não barrar nomes comuns que
 * contêm essas letras). Tudo em minúsculas, sem acento.
 */
const blockedWord = z.string().regex(/^[a-z]{2,}$/)
export const blockedWordsSchema = z.object({
  contains: z.array(blockedWord).min(1),
  words: z.array(blockedWord).min(1),
})

export type BlockedWords = z.infer<typeof blockedWordsSchema>
