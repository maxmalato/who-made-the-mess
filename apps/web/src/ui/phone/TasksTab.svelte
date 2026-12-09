<script lang="ts">
  // Aba Tarefas: as 6 tarefas, onde ficam, nível, pontos e se já foram feitas.
  // Traquinas veem as tarefas de fachada (não valem pontos).
  import type { SeatView } from '@who-made-the-mess/engine'
  import type { Text } from '../../game/text.ts'
  import Icon from '../pieces/Icon.svelte'

  interface Props {
    view: SeatView
    tx: Text
  }
  let { view, tx }: Props = $props()
  const decoy = $derived(view.me.side === 'trickster')
  const done = $derived(view.tasks.filter((t) => t.done).length)
  const here = (room: string): boolean => room === view.me.room && !view.me.movingTo
</script>

<h2 class="label title">
  {tx.t(decoy ? 'decoy.title' : 'ui.myTasks')}: {tx.tf('ui.nOfM', {
    n: done,
    m: view.tasks.length,
  })}
</h2>
{#if decoy}<p class="muted">{tx.t('ui.decoyNote')}</p>{/if}
<ul class="plain">
  {#each view.tasks as task (task.station)}
    <li class="task" class:done={task.done} class:here={here(task.room) && !task.done}>
      <span class="main">
        <strong>{tx.station(task.station)} · {tx.puzzle(task.puzzleType)}</strong>
        <span class="where">
          {tx.room(task.room)}{#if here(task.room)}
            · {tx.t('ui.hereNow')}{/if}
        </span>
      </span>
      <span class="side">
        {#if task.done}
          <span class="ok">
            <Icon name="check" />
            {tx.t('ui.done')}{#if !task.decoy}
              +{task.points}{/if}
          </span>
        {:else if task.decoy}
          <span class="muted">{tx.t('decoy.short')}</span>
        {:else}
          <span class="lvl {task.level}">{tx.levelPoints(task.level, task.points)}</span>
        {/if}
      </span>
    </li>
  {/each}
</ul>

<style>
  .title {
    margin: 12px 0 10px;
    font-size: 1.4rem;
  }
  .task {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 64px;
    margin-bottom: 10px;
    padding: 10px 16px;
    border: 3px solid var(--border);
    border-radius: 20px;
    background: var(--panel);
  }
  .task.here {
    border-color: var(--yellow);
  }
  .task.done {
    border-style: dashed;
    background: transparent;
  }
  .main {
    display: flex;
    flex-direction: column;
  }
  .where {
    color: var(--text-3);
  }
  .side {
    margin-left: 10px;
    text-align: right;
    font-weight: 800;
  }
  .ok {
    color: var(--green);
  }
  .lvl {
    white-space: nowrap;
    display: inline-block;
    padding: 2px 10px;
    border-radius: 999px;
    color: var(--ink);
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
</style>
