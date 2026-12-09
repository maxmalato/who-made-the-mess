<script lang="ts">
  // Controles do sandbox (ferramenta de desenvolvimento, só em PT-BR; não é tela do jogo).
  // Mudar um valor aqui vale só para o teste; o valor oficial muda nos JSON do `content`.
  import { gameData } from '@who-made-the-mess/content'
  import type { ClockState, SandboxOptions } from '../host.ts'

  interface Props {
    options: SandboxOptions
    clock: ClockState | null
    started: boolean
    onstart: (options: SandboxOptions) => void
    onspeed: (speed: number) => void
    onpause: (paused: boolean) => void
  }
  let { options = $bindable(), clock, started, onstart, onspeed, onpause }: Props = $props()

  const SPEEDS = [0.5, 1, 2, 4, 8]
  const { min, max } = gameData.rules.players
  const seconds = (ms: number): number => Math.round(ms / 1000)
</script>

<section class="controls sb-ui" aria-label="Controles do sandbox">
  <div class="row">
    <label>Assentos <input type="number" {min} {max} bind:value={options.seats} /></label>
    <label>Semente <input type="number" min="1" bind:value={options.seed} /></label>
    <label>
      Festa
      <select bind:value={options.partyMs}>
        {#each gameData.rules.partyDurationsMs.options as ms (ms)}
          <option value={ms}>{ms / 60000} min</option>
        {/each}
      </select>
    </label>
    <label>
      Chat
      <select bind:value={options.chatMode}>
        <option value="free">livre</option>
        <option value="phrasesOnly">só frases prontas</option>
        <option value="off">desligado</option>
      </select>
    </label>
    <label><input type="checkbox" bind:checked={options.revealRole} /> revelar papel</label>
    <label><input type="checkbox" bind:checked={options.specialsOn} /> papéis especiais</label>
  </div>
  <div class="row">
    <span>Tempo dos bots no puzzle (s):</span>
    <label>
      fácil <input
        type="number"
        min="1"
        value={seconds(options.solveMs.easy)}
        onchange={(e) => (options.solveMs.easy = Number(e.currentTarget.value) * 1000)}
      />
    </label>
    <label>
      médio <input
        type="number"
        min="1"
        value={seconds(options.solveMs.medium)}
        onchange={(e) => (options.solveMs.medium = Number(e.currentTarget.value) * 1000)}
      />
    </label>
    <label>
      difícil <input
        type="number"
        min="1"
        value={seconds(options.solveMs.hard)}
        onchange={(e) => (options.solveMs.hard = Number(e.currentTarget.value) * 1000)}
      />
    </label>
    <label>
      bot decide a cada (s) <input
        type="number"
        min="0.5"
        step="0.5"
        value={options.botThinkMs / 1000}
        onchange={(e) => (options.botThinkMs = Number(e.currentTarget.value) * 1000)}
      />
    </label>
  </div>
  <div class="row">
    <button class="primary" onclick={() => onstart($state.snapshot(options))}>
      {started ? 'Recomeçar partida' : 'Começar partida'}
    </button>
    {#if clock}
      <button onclick={() => onpause(!clock.paused)}>
        {clock.paused ? '▶ Continuar' : '⏸ Pausar'}
      </button>
      <label>
        Velocidade
        <select value={clock.speed} onchange={(e) => onspeed(Number(e.currentTarget.value))}>
          {#each SPEEDS as s (s)}<option value={s}>{s}×</option>{/each}
        </select>
      </label>
      <span class="clock">tempo de jogo: {Math.floor(clock.now / 1000)} s</span>
    {/if}
  </div>
</section>

<style>
  .controls {
    background: #2a2f55;
    border-radius: 8px;
    padding: 8px;
    margin-bottom: 12px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
  }
  .row > * {
    margin: 0 12px 6px 0;
  }
  input[type='number'] {
    width: 5em;
  }
</style>
