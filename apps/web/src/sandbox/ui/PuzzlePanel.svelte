<script lang="ts">
  // Puzzle aberto (interface mínima do sandbox; a arte final é da Etapa 5). Joga só com a
  // parte pública (`localPuzzle`); o motor confere o estado final ou cada tentativa com segredo.
  import { gameData, type MessageKey } from '@who-made-the-mess/content'
  import type { PuzzleView } from '@who-made-the-mess/engine'
  import {
    localPuzzle,
    rotate,
    type LightsInst,
    type LightsState,
    type PipesState,
    type PipesView,
    type SequenceInst,
    type SequenceState,
    type SlidingInst,
    type SlidingState,
    type SudokuState,
    type SudokuView,
    type VaultState,
    type WiresInst,
    type WiresState,
    type WordsState,
    type WordsView,
  } from '@who-made-the-mess/puzzles'
  import type { Connection } from '../connection.svelte.ts'
  import { localStates, recordMove, telemetryFor } from '../puzzle-local.svelte.ts'
  import { secondsLeft, type Text } from '../text.ts'

  interface Props {
    conn: Connection
    tx: Text
    puzzle: PuzzleView
    now: number
    title: string
  }
  let { conn, tx, puzzle, now, title }: Props = $props()

  const COLORS = [
    '#ff6b6b',
    '#ffd93d',
    '#6bcb77',
    '#4d96ff',
    '#c77dff',
    '#ff9f45',
    '#5ee6d6',
    '#f4f1e8',
  ]
  const SEQUENCE_STEP_MS = 700
  const GLYPHS: Record<number, string> = {
    5: '│',
    10: '─',
    3: '└',
    6: '┌',
    12: '┐',
    9: '┘',
    7: '├',
    14: '┬',
    13: '┤',
    11: '┴',
    15: '┼',
  }

  const key = $derived(`${puzzle.station}#${puzzle.generation}`)
  const local = $derived(localPuzzle(puzzle.type))
  const client = $derived(puzzle.kind === 'client-verifiable')
  const current = $derived(client ? (localStates[key] ?? puzzle.state) : puzzle.state)
  const paused = $derived(puzzle.pausedUntil !== null && now < puzzle.pausedUntil)
  const view = $derived(puzzle.view)

  // Seleções da interface (zeradas a cada puzzle novo).
  let wiresLeft = $state<number | null>(null)
  let vaultDigits = $state<number[]>([])
  let wordPicks = $state<number[]>([])
  let showStart = $state<number | null>(null)
  let lastKey = ''
  $effect(() => {
    if (key === lastKey) return
    lastKey = key
    wiresLeft = null
    wordPicks = []
    vaultDigits =
      puzzle.type === 'vault'
        ? Array.from({ length: (view as { digits: number } | null)?.digits ?? 0 }, () => 5)
        : []
    showStart = puzzle.type === 'sequence' ? now : null
  })

  const tel = $derived(telemetryFor(key, now))
  // Relido a cada tique (`now`): a telemetria local não é reativa.
  const mistakes = $derived(client ? telemetryFor(key, now).mistakes : puzzle.mistakes)
  const blink = $derived(mistakes >= gameData.rules.hints.offerAfterMistakes)

  function snapshot<T>(value: T): T {
    return $state.snapshot(value) as T
  }

  function play(move: unknown): void {
    if (paused || view === null) return
    recordMove(tel, move, now)
    if (!client) {
      conn.act({ type: 'puzzle-move', station: puzzle.station, move })
      return
    }
    const before = snapshot(current)
    const next = local.move(view, before, move)
    if (next === null) return
    // Sequência: errar um botão zera a entrada (conta como erro).
    if (puzzle.type === 'sequence' && (next as SequenceState).input.length === 0) tel.mistakes++
    localStates[key] = next
    if (local.isSolved(view, next)) {
      conn.act({ type: 'puzzle-submit', station: puzzle.station, finalState: next })
    }
  }

  function askHint(): void {
    conn.act({
      type: 'ask-hint',
      station: puzzle.station,
      telemetry: {
        idleMs: Math.max(0, now - tel.lastMoveAt),
        mistakes: tel.mistakes,
        repeats: tel.repeats,
      },
      ...(client ? { state: snapshot(current) } : {}),
    })
    tel.mistakes = 0
    tel.repeats = 0
  }

  function leave(): void {
    conn.act({ type: 'leave-station', ...(client ? { state: snapshot(current) } : {}) })
  }

  // ---------- Dica ----------
  const hint = $derived(puzzle.hint?.ready ? puzzle.hint : null)
  const hintData = $derived((hint?.data ?? null) as Record<string, unknown> | null)
  /** Casas destacadas pela dica (índices de casa, ponta, posição). */
  const marked = $derived.by(() => {
    const d = hintData
    if (!hint || !d) return new Set<number>()
    if (hint.kind === 'reminder') return new Set((d.cells as number[] | undefined) ?? [])
    for (const k of ['cell', 'left', 'position', 'pad']) {
      if (typeof d[k] === 'number') return new Set([d[k] as number])
    }
    return new Set<number>()
  })

  function k(text: string): MessageKey {
    return text as MessageKey
  }

  const hintText = $derived.by(() => {
    if (!hint) return null
    if (hint.kind === 'almost') return tx.t('hint.almost')
    if (hint.kind === 'restart') return tx.t('hint.restart')
    if (hint.kind === 'reminder')
      return tx.tf('hint.reminder', { rule: tx.t(k(`rule.${puzzle.type}`)) })
    const d = hintData
    if (!d || d.restart === true) return d ? tx.t('hint.restart') : tx.t('hint.reveal.none')
    const n = (x: unknown): number => (typeof x === 'number' ? x + 1 : 0)
    switch (puzzle.type) {
      case 'wires':
        return tx.tf('hint.reveal.wires', { left: n(d.left), right: n(d.right) })
      case 'pipes':
        return tx.tf('hint.reveal.pipes', { turns: Number(d.turns) })
      case 'sudoku':
        return tx.tf('hint.reveal.sudoku', { value: Number(d.value) })
      case 'sequence':
        return tx.tf('hint.reveal.sequence', { pad: n(d.pad) })
      case 'vault':
        return tx.tf('hint.reveal.vault', { position: n(d.position), digit: Number(d.digit) })
      case 'words':
        return tx.tf('hint.reveal.words', { position: n(d.position), letter: String(d.letter) })
      default:
        return tx.t(k(`hint.reveal.${puzzle.type}`))
    }
  })

  function restartFromHint(): void {
    const st = (hintData as { state?: unknown } | null)?.state
    if (client && st !== undefined) localStates[key] = st
  }

  // ---------- Sequência ----------
  const showIndex = $derived(
    showStart === null
      ? Number.POSITIVE_INFINITY
      : Math.floor((now - showStart) / SEQUENCE_STEP_MS),
  )
  const seq = $derived(puzzle.type === 'sequence' ? (view as SequenceInst | null) : null)
  const showing = $derived(seq !== null && showIndex < seq.steps.length)
  const flashing = $derived(seq && showing ? (seq.steps[showIndex] ?? null) : null)

  // ---------- Palavras ----------
  const letters = $derived(
    puzzle.type === 'words' ? [...((view as WordsView | null)?.letters ?? '')] : [],
  )
  const wordGuess = $derived(wordPicks.map((i) => letters[i] ?? '').join(''))

  const markText = (m: string): string => tx.t(k(`ui.mark.${m}`))
  const markSign = (m: string): string => ({ ok: '✓', up: '↑', down: '↓', no: '✗' })[m] ?? '?'
</script>

<div class="puzzle" role="group" aria-label={title}>
  <strong>{title}</strong>
  {#if view === null}
    <p class="note" aria-live="polite">
      {tx.tf('ui.swapWait', { s: secondsLeft(puzzle.pausedUntil ?? now, now) })}
    </p>
  {:else}
    <p class="note">{tx.t(k(`rule.${puzzle.type}`))}</p>

    {#if puzzle.type === 'wires'}
      {@const v = view as WiresInst}
      {@const st = current as WiresState}
      <div class="wires">
        <div class="col">
          {#each v.left as color, i (i)}
            <button
              class="end"
              class:marked={marked.has(i)}
              aria-pressed={wiresLeft === i}
              aria-label="{tx.tf('ui.leftEnd', { n: i + 1 })} · {'ABCDEFGH'[color]}"
              disabled={paused}
              onclick={() => (wiresLeft = i)}
            >
              <span class="swatch" style:background={COLORS[color]}></span>{'ABCDEFGH'[color]}
              {#if st.links[i] !== null && st.links[i] !== undefined}→ {(st.links[i] ?? 0) + 1}{/if}
            </button>
          {/each}
        </div>
        <div class="col">
          {#each v.right as color, j (j)}
            <button
              class="end"
              aria-label="{tx.tf('ui.rightEnd', { n: j + 1 })} · {'ABCDEFGH'[color]}"
              disabled={paused || wiresLeft === null}
              onclick={() => {
                if (wiresLeft !== null) play({ left: wiresLeft, right: j })
                wiresLeft = null
              }}
            >
              {j + 1} <span class="swatch" style:background={COLORS[color]}></span>{'ABCDEFGH'[
                color
              ]}
            </button>
          {/each}
        </div>
      </div>
    {:else if puzzle.type === 'lights'}
      {@const v = view as LightsInst}
      {@const st = current as LightsState}
      <div class="grid" style:grid-template-columns="repeat({v.size}, 48px)">
        {#each st.grid as on, i (i)}
          <button
            class="cell"
            class:on
            class:marked={marked.has(i)}
            aria-label="{tx.tf('ui.cell', { n: i + 1 })}: {on
              ? tx.t('ui.lightOn')
              : tx.t('ui.lightOff')}"
            disabled={paused}
            onclick={() => play({ cell: i })}
          >
            {on ? '●' : '·'}
          </button>
        {/each}
      </div>
    {:else if puzzle.type === 'sliding'}
      {@const v = view as SlidingInst}
      {@const st = current as SlidingState}
      <div class="grid" style:grid-template-columns="repeat({v.size}, 48px)">
        {#each st.board as tile, i (i)}
          <button
            class="cell"
            class:marked={marked.has(i)}
            aria-label={tile === 0 ? tx.t('ui.empty') : String(tile)}
            disabled={paused || tile === 0}
            onclick={() => play({ cell: i })}
          >
            {tile === 0 ? '' : tile}
          </button>
        {/each}
      </div>
    {:else if puzzle.type === 'pipes'}
      {@const v = view as PipesView}
      {@const st = current as PipesState}
      <div class="grid" style:grid-template-columns="56px repeat({v.size}, 48px) 56px">
        {#each Array.from({ length: v.size }, (_, r) => r) as r (r)}
          <span class="edge">{r === v.source ? `${tx.t('ui.entrance')} ▶` : ''}</span>
          {#each Array.from({ length: v.size }, (_, c) => r * v.size + c) as i (i)}
            <button
              class="cell pipe"
              class:marked={marked.has(i)}
              aria-label={tx.tf('ui.cell', { n: i + 1 })}
              disabled={paused}
              onclick={() => play({ cell: i })}
            >
              {GLYPHS[rotate(v.shapes[i] ?? 0, st.rot[i] ?? 0)] ?? '?'}
            </button>
          {/each}
          <span class="edge">{r === v.sink ? `▶ ${tx.t('ui.exit')}` : ''}</span>
        {/each}
      </div>
    {:else if puzzle.type === 'sudoku'}
      {@const v = view as SudokuView}
      {@const st = current as SudokuState}
      <div class="grid" style:grid-template-columns="repeat({v.size}, 44px)">
        {#each st.grid as value, i (i)}
          {@const r = Math.floor(i / v.size)}
          {@const c = i % v.size}
          <button
            class="cell"
            class:given={v.givens[i] !== 0}
            class:marked={marked.has(i)}
            class:box-right={(c + 1) % v.boxCols === 0 && c + 1 < v.size}
            class:box-bottom={(r + 1) % v.boxRows === 0 && r + 1 < v.size}
            aria-label="{tx.tf('ui.cell', { n: i + 1 })}: {value === 0 ? tx.t('ui.empty') : value}"
            disabled={paused || v.givens[i] !== 0}
            onclick={() => play({ cell: i, value: (value + 1) % (v.size + 1) })}
          >
            {value === 0 ? '' : value}
          </button>
        {/each}
      </div>
    {:else if puzzle.type === 'sequence' && seq}
      {@const st = current as SequenceState}
      <p class="note" aria-live="polite">
        {showing ? '…' : `${tx.t('ui.yourTurn')} ${st.input.length} / ${seq.steps.length}`}
      </p>
      <div class="buttons">
        {#each Array.from({ length: seq.pads }, (_, p) => p) as p (p)}
          <button
            class="pad"
            class:flash={flashing === p}
            class:marked={marked.has(p)}
            style:border-color={COLORS[p]}
            aria-label={tx.tf('ui.pad', { n: p + 1 })}
            disabled={paused || showing}
            onclick={() => play({ pad: p })}
          >
            {p + 1}
          </button>
        {/each}
      </div>
      <button disabled={paused || showing} onclick={() => (showStart = now)}>
        {tx.t('ui.showSequence')}
      </button>
    {:else if puzzle.type === 'vault'}
      {@const st = current as VaultState}
      <div class="buttons">
        {#each vaultDigits as digit, i (i)}
          <label class="digit" class:marked={marked.has(i)}>
            <span class="sr-only">{tx.tf('ui.digit', { n: i + 1 })}</span>
            <select
              value={st.revealed[i] ?? digit}
              disabled={paused || st.revealed[i] !== null}
              onchange={(e) =>
                (vaultDigits[i] = Number((e.currentTarget as HTMLSelectElement).value))}
            >
              {#each Array.from({ length: 10 }, (_, d) => d) as d (d)}<option value={d}>
                  {d}
                </option>{/each}
            </select>
          </label>
        {/each}
      </div>
      <button
        class="primary"
        disabled={paused}
        onclick={() => play({ guess: vaultDigits.map((d, i) => st.revealed[i] ?? d) })}
      >
        {tx.t('ui.tryGuess')}
      </button>
      {#if st.attempts.length > 0}
        <p class="label">{tx.t('ui.attempts')}</p>
        <ol class="attempts">
          {#each st.attempts.slice(-6) as a, n (n)}
            <li>
              {#each a.guess as g, i (i)}<span class="mark {a.marks[i]}">
                  {g}{markSign(a.marks[i] ?? '')}<span class="sr-only">
                    {markText(a.marks[i] ?? '')}
                  </span>
                </span>{/each}
            </li>
          {/each}
        </ol>
      {/if}
    {:else if puzzle.type === 'words'}
      {@const st = current as WordsState}
      <p class="guess" aria-live="polite">{wordGuess.padEnd(letters.length, '_')}</p>
      <div class="buttons">
        {#each letters as letter, i (i)}
          <button
            class="cell"
            disabled={paused || wordPicks.includes(i)}
            onclick={() => (wordPicks = [...wordPicks, i])}
          >
            {letter}
          </button>
        {/each}
      </div>
      <div class="buttons">
        <button disabled={wordPicks.length === 0} onclick={() => (wordPicks = [])}>
          {tx.t('ui.clear')}
        </button>
        <button
          class="primary"
          disabled={paused || wordPicks.length !== letters.length}
          onclick={() => {
            play({ guess: wordGuess })
            wordPicks = []
          }}
        >
          {tx.t('ui.tryGuess')}
        </button>
      </div>
      {#if st.revealed.some((x) => x !== null)}
        <p class="note">{st.revealed.map((x) => x ?? '_').join(' ')}</p>
      {/if}
      {#if st.attempts.length > 0}
        <p class="label">{tx.t('ui.attempts')}</p>
        <ol class="attempts">
          {#each st.attempts.slice(-6) as a, n (n)}
            <li>
              {#each [...a.guess] as ch, i (i)}<span class="mark {a.marks[i]}">
                  {ch}{markSign(a.marks[i] ?? '')}<span class="sr-only">
                    {markText(a.marks[i] ?? '')}
                  </span>
                </span>{/each}
            </li>
          {/each}
        </ol>
      {/if}
    {/if}
  {/if}

  <div class="buttons">
    <button class:blink disabled={paused || view === null} onclick={askHint}>
      {tx.t('ui.hint')}
    </button>
    <button
      disabled={paused}
      onclick={() => conn.act({ type: 'swap-puzzle', station: puzzle.station })}
    >
      {tx.t('ui.swap')}
    </button>
    <button onclick={leave}>{tx.t('ui.leave')}</button>
  </div>
  <p class="note">
    {puzzle.nextHintFree
      ? tx.t('ui.hintFree')
      : tx.tf('ui.hintPaid', { s: gameData.rules.hints.waitMs / 1000 })}
  </p>
  <div aria-live="polite">
    {#if puzzle.hint && !puzzle.hint.ready}
      <p class="note">{tx.tf('ui.hintWait', { s: secondsLeft(puzzle.hint.readyAt, now) })}</p>
    {:else if hintText}
      <p class="hint">{hintText}</p>
      {#if hint?.kind === 'restart' && client}
        <button onclick={restartFromHint}>{tx.t('hint.restartButton')}</button>
      {/if}
    {/if}
  </div>
</div>

<style>
  .puzzle {
    border: 2px solid #5ec8ff;
    border-radius: 8px;
    padding: 6px;
    margin: 6px 0;
  }
  .grid {
    display: grid;
    margin: 6px 0;
  }
  .grid > * {
    margin: 0 4px 4px 0;
  }
  .cell {
    min-width: 44px;
    padding: 0;
    font-size: 1.2em;
  }
  .cell.on {
    background: #ffc857;
    color: #161a33;
  }
  .pipe {
    font-size: 1.6em;
    line-height: 1;
  }
  .edge {
    align-self: center;
    font-size: 0.8em;
  }
  .given {
    font-weight: 800;
    color: #ffc857;
  }
  .box-right {
    border-right-width: 5px;
  }
  .box-bottom {
    border-bottom-width: 5px;
  }
  .marked {
    outline: 3px dashed #ff6b9a;
    outline-offset: 1px;
  }
  .wires {
    display: flex;
  }
  .col {
    display: flex;
    flex-direction: column;
    margin-right: 16px;
  }
  .col > * {
    margin-bottom: 4px;
  }
  .swatch {
    display: inline-block;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    margin-right: 4px;
    vertical-align: middle;
  }
  .pad {
    min-width: 56px;
    min-height: 56px;
    border-width: 4px;
    font-size: 1.3em;
  }
  .pad.flash {
    background: #f4f1e8;
    color: #161a33;
  }
  .attempts {
    margin: 4px 0;
    padding-left: 20px;
  }
  .mark {
    margin-right: 6px;
    font-family: monospace;
    font-size: 1.1em;
  }
  .mark.ok {
    color: #6bcb77;
  }
  .mark.up,
  .mark.down,
  .mark.no {
    color: #ffd93d;
  }
  .guess {
    font-family: monospace;
    font-size: 1.6em;
    letter-spacing: 6px;
  }
  .hint {
    border-left: 4px solid #ffc857;
    padding-left: 8px;
  }
  .blink {
    animation: blink 1s infinite alternate;
  }
  @keyframes blink {
    to {
      background: #ffc857;
      color: #161a33;
    }
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .label {
    margin: 6px 0 0;
    font-weight: 700;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
  }
  .buttons > * {
    margin: 0 6px 6px 0;
  }
  .note {
    color: #b9c0ee;
    font-size: 0.9em;
  }
</style>
