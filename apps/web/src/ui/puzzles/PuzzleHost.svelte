<script lang="ts">
  // Tarefa-puzzle aberta (mockup 08). Joga só com a parte pública: nos tipos conferidos no
  // cliente, o estado fica no celular e vai ao servidor ao terminar, ao pedir ajuda ou ao sair;
  // no Cofre e nas Palavras, cada tentativa vai ao servidor (o segredo nunca chega aqui).
  import { gameData } from '@who-made-the-mess/content'
  import type { PuzzleView, SeatView } from '@who-made-the-mess/engine'
  import {
    localPuzzle,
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
    type VaultView,
    type WiresInst,
    type WiresState,
    type WordsState,
    type WordsView,
  } from '@who-made-the-mess/puzzles'
  import type { Connection } from '../../game/connection.svelte.ts'
  import { recordMove } from '../../game/puzzle-local.svelte.ts'
  import type { Text } from '../../game/text.ts'
  import HintPanel from './HintPanel.svelte'
  import Lights from './Lights.svelte'
  import Pipes from './Pipes.svelte'
  import Sequence from './Sequence.svelte'
  import Sliding from './Sliding.svelte'
  import Sudoku from './Sudoku.svelte'
  import Vault from './Vault.svelte'
  import Wires from './Wires.svelte'
  import Words from './Words.svelte'

  interface Props {
    view: SeatView
    puzzle: PuzzleView
    now: number
    tx: Text
    conn: Connection
  }
  let { view, puzzle, now, tx, conn }: Props = $props()

  const key = $derived(`${puzzle.station}#${puzzle.generation}`)
  const local = $derived(localPuzzle(puzzle.type))
  const client = $derived(puzzle.kind === 'client-verifiable')
  const current = $derived(client ? (conn.puzzles.states[key] ?? puzzle.state) : puzzle.state)
  const paused = $derived(puzzle.pausedUntil !== null && now < puzzle.pausedUntil)
  const pview = $derived(puzzle.view)
  const task = $derived(view.tasks.find((t) => t.station === puzzle.station))
  const title = $derived(`${tx.station(puzzle.station)} · ${tx.puzzle(puzzle.type)}`)
  const RULE_KEY = {
    wires: 'rule.wires',
    lights: 'rule.lights',
    sliding: 'rule.sliding',
    pipes: 'rule.pipes',
    sudoku: 'rule.sudoku',
    sequence: 'rule.sequence',
    vault: 'rule.vault',
    words: 'rule.words',
  } as const

  const tel = $derived(conn.puzzles.telemetryFor(key, now))
  // Relido a cada tique (`now`): a telemetria local não é reativa.
  const mistakes = $derived(client ? conn.puzzles.telemetryFor(key, now).mistakes : puzzle.mistakes)
  const blink = $derived(mistakes >= gameData.rules.hints.offerAfterMistakes)

  function snapshot<T>(value: T): T {
    return $state.snapshot(value) as T
  }

  function play(move: unknown): void {
    if (paused || pview === null) return
    recordMove(tel, move, now)
    if (!client) {
      conn.act({ type: 'puzzle-move', station: puzzle.station, move })
      return
    }
    const before = snapshot(current)
    const next = local.move(pview, before, move)
    if (next === null) return
    // Sequência: errar um botão zera a entrada (conta como erro).
    if (puzzle.type === 'sequence' && (next as SequenceState).input.length === 0) tel.mistakes++
    conn.puzzles.states[key] = next
    if (local.isSolved(pview, next)) {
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

  // ---------- Dica: casas destacadas ----------
  const hint = $derived(puzzle.hint?.ready ? puzzle.hint : null)
  const hintData = $derived((hint?.data ?? null) as Record<string, unknown> | null)
  const marked = $derived.by(() => {
    const d = hintData
    if (!hint || !d) return new Set<number>()
    if (hint.kind === 'reminder') return new Set((d.cells as number[] | undefined) ?? [])
    for (const k of ['cell', 'left', 'position', 'pad']) {
      if (typeof d[k] === 'number') return new Set([d[k] as number])
    }
    return new Set<number>()
  })

  function restartFromHint(): void {
    const st = (hintData as { state?: unknown } | null)?.state
    if (client && st !== undefined) conn.puzzles.states[key] = st
  }
</script>

<div class="host" role="group" aria-label={title}>
  <header class="head">
    <button class="btn leave" onclick={leave}>{tx.t('ui.leave')}</button>
    <div class="title">
      <h2>{title}</h2>
      <span class="lvl {puzzle.level}">
        {tx.levelPoints(puzzle.level, task?.points ?? gameData.rules.points[puzzle.level])}
      </span>
    </div>
  </header>

  {#if pview === null}
    <p class="swap" aria-live="polite">
      {tx.tf('ui.swapWait', {
        s: Math.max(0, Math.ceil(((puzzle.pausedUntil ?? now) - now) / 1000)),
      })}
    </p>
  {:else}
    <p class="rule">{tx.t(RULE_KEY[puzzle.type])}</p>
    <div class="board" class:paused>
      {#key key}
        {#if puzzle.type === 'wires'}
          <Wires
            view={pview as WiresInst}
            st={current as WiresState}
            {paused}
            {marked}
            {tx}
            {play}
          />
        {:else if puzzle.type === 'lights'}
          <Lights
            view={pview as LightsInst}
            st={current as LightsState}
            {paused}
            {marked}
            {tx}
            {play}
          />
        {:else if puzzle.type === 'sliding'}
          <Sliding
            view={pview as SlidingInst}
            st={current as SlidingState}
            {paused}
            {marked}
            {tx}
            {play}
          />
        {:else if puzzle.type === 'pipes'}
          <Pipes
            view={pview as PipesView}
            st={current as PipesState}
            {paused}
            {marked}
            {tx}
            {play}
          />
        {:else if puzzle.type === 'sudoku'}
          <Sudoku
            view={pview as SudokuView}
            st={current as SudokuState}
            {paused}
            {marked}
            {tx}
            {play}
          />
        {:else if puzzle.type === 'sequence'}
          <Sequence
            view={pview as SequenceInst}
            st={current as SequenceState}
            {paused}
            {marked}
            {tx}
            {play}
            {now}
          />
        {:else if puzzle.type === 'vault'}
          <Vault
            view={pview as VaultView}
            st={current as VaultState}
            {paused}
            {marked}
            {tx}
            {play}
          />
        {:else if puzzle.type === 'words'}
          <Words
            view={pview as WordsView}
            st={current as WordsState}
            {paused}
            {marked}
            {tx}
            {play}
          />
        {/if}
      {/key}
    </div>
  {/if}

  <HintPanel
    {puzzle}
    {now}
    {tx}
    {blink}
    data={hintData}
    canRestart={client}
    onask={askHint}
    onrestart={restartFromHint}
    onswap={() => conn.act({ type: 'swap-puzzle', station: puzzle.station })}
  />
  <p class="note">{tx.t('puzzle.leaveNote')}</p>
</div>

<style>
  .host {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 16px 16px;
  }
  .head {
    display: flex;
    align-items: center;
    margin-bottom: 8px;
  }
  .leave {
    flex: none;
    border-color: var(--border);
  }
  .title {
    flex: 1;
    min-width: 0;
    margin-left: 10px;
  }
  h2 {
    margin: 0 0 4px;
    color: var(--yellow);
    font-size: 1.4rem;
    line-height: 1.15;
  }
  .lvl {
    display: inline-block;
    white-space: nowrap;
    padding: 4px 12px;
    border-radius: 999px;
    color: var(--ink);
    font-weight: 800;
  }
  .lvl.easy {
    background: var(--easy);
  }
  .lvl.medium {
    background: var(--medium);
  }
  .lvl.hard {
    background: var(--hard);
  }
  .rule {
    margin: 4px 0 12px;
    color: var(--text-2);
    font-size: 1.05rem;
  }
  .board {
    margin-bottom: 12px;
  }
  .board.paused {
    opacity: 0.55;
  }
  .swap {
    padding: 24px;
    border: 3px dashed var(--border);
    border-radius: 20px;
    color: var(--text-2);
    font-size: 1.2rem;
    text-align: center;
  }
  .note {
    margin: 10px 0 0;
    color: var(--text-3);
    text-align: center;
  }
</style>
