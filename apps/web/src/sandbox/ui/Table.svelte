<script lang="ts">
  // Mesa (TV opcional): SÓ a TableView pública. Nunca mostra posições.
  import type { TableView } from '@who-made-the-mess/engine'
  import type { Connection } from '../connection.svelte.ts'
  import { noticeText, type Text } from '../text.ts'
  import Badge from './Badge.svelte'
  import Meeting from './Meeting.svelte'
  import Result from './Result.svelte'
  import Status from './Status.svelte'

  interface Props {
    conn: Connection
    tx: Text
  }
  let { conn, tx }: Props = $props()

  const update = $derived(conn.update)
  const view = $derived(update && update.view.kind === 'table' ? (update.view as TableView) : null)
  const now = $derived(conn.now())
</script>

<div class="table">
  {#if !view || !update}
    <p>{tx.t('ui.waiting')}</p>
  {:else}
    <Status {view} {now} {tx} />
    <p>
      {tx.tf('ui.tricksterCount', { n: view.tricksterCount })}
      {#if view.tricksterRemaining !== null}· {tx.tf('ui.tricksterRemaining', {
          n: view.tricksterRemaining,
        })}{/if}
    </p>
    {#if view.result}
      <Result {view} {tx} />
    {:else if view.meeting}
      <Meeting {view} {now} {tx} chatMode={update.options.chatMode} />
    {/if}
    <div class="cols">
      <section>
        <h3>{tx.t('ui.roster')}</h3>
        <ul>
          {#each view.roster as r (r.seat)}
            <li class:out={r.status === 'eliminated'}>
              <Badge badge={r.badge} name={r.nickname} size={26} />
              {r.nickname}
              {#if r.status === 'eliminated'}<small>({tx.t('ui.eliminated')})</small>{/if}
            </li>
          {/each}
        </ul>
      </section>
      <section>
        <h3>{tx.t('ui.notices')}</h3>
        {#if view.notices.length === 0}
          <p>{tx.t('ui.noNotices')}</p>
        {:else}
          <ul aria-live="polite">
            {#each [...view.notices].reverse().slice(0, 8) as n (n.id)}<li>
                {noticeText(tx, view, n)}
              </li>{/each}
          </ul>
        {/if}
      </section>
    </div>
  {/if}
</div>

<style>
  .table {
    background: #12162d;
    border: 3px solid #ffc857;
    border-radius: 12px;
    padding: 12px;
    font-size: 1.1em;
  }
  .cols {
    display: flex;
    flex-wrap: wrap;
  }
  .cols section {
    flex: 1 1 220px;
    margin-right: 12px;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  li {
    margin-bottom: 4px;
  }
  .out {
    text-decoration: line-through;
    opacity: 0.7;
  }
  h3 {
    margin: 10px 0 4px;
    color: #b9c0ee;
  }
</style>
