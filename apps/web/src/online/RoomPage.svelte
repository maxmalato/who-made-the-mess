<script lang="ts">
  // A sala no servidor: lobby e partida. `role`: este aparelho é a mesa (só o público) ou um
  // assento. As telas são as mesmas do sandbox; aqui só se liga a conexão de rede a elas.
  import { onDestroy } from 'svelte'
  import type { Text } from '../game/text.ts'
  import type { LobbyCommand } from '@who-made-the-mess/protocol'
  import { saveLastName } from '../lib/last-name.ts'
  import { joinLink } from '../lib/links.ts'
  import { keepScreenOn, wakeLockSupported, type WakeLockHost } from '../lib/wake-lock.ts'
  import { NetConnection } from '../net/net-connection.svelte.ts'
  import type { LobbyInfo, LobbyOptions } from '../ui/lobby/types.ts'
  import PhoneLobby from '../ui/lobby/PhoneLobby.svelte'
  import TableLobby from '../ui/lobby/TableLobby.svelte'
  import PhoneScreen from '../ui/phone/PhoneScreen.svelte'
  import TableScreen from '../ui/table/TableScreen.svelte'
  import RoomProblem from './RoomProblem.svelte'

  interface Props {
    code: string
    role: 'table' | 'seat'
    tx: Text
    /** Aviso no topo (por exemplo: a tela era pequena para a mesa). */
    notice?: string | null
  }
  let { code, role, tx, notice = null }: Props = $props()
  let showNotice = $state(true)

  // A conexão vive enquanto a página da sala estiver aberta (o código não muda nela).
  // svelte-ignore state_referenced_locally
  const conn = new NetConnection(code, role)
  onDestroy(() => conn.close())

  const lobby = $derived(conn.lobby)
  const info = $derived.by((): LobbyInfo | null => {
    if (!lobby) return null
    return {
      code: lobby.code,
      joinUrl: joinLink(location.origin, lobby.code),
      seats: lobby.seats.map((s) => ({
        nickname: s.nickname,
        badge: s.badge,
        bot: s.bot,
        connected: s.connected,
        host: s.host,
        you: s.seat === lobby.you,
      })),
      options: lobby.options,
      minPlayers: lobby.minSeats,
      maxPlayers: lobby.maxSeats,
      minHumans: lobby.minHumans,
      canStart: lobby.canStart,
    }
  })
  // Tela acesa durante a partida (celular e mesa). Sem a API, a tela do lobby mostra uma dica.
  const device = { navigator, document } as unknown as WakeLockHost
  const screenTip = !wakeLockSupported(device)
  const playing = $derived(lobby?.phase === 'playing')
  $effect(() => {
    if (playing) return keepScreenOn(device)
  })

  const isHost = $derived(lobby !== null && lobby.hostSeat !== null && lobby.hostSeat === lobby.you)

  // Recusas do lobby: as do nome aparecem embaixo do campo; as outras, perto do botão de começar.
  // Só vale a recusa que chegou depois do último comando enviado.
  let sentAt = $state(-1)
  const lastReject = $derived(conn.reject && conn.reject.real >= sentAt ? conn.reject.reason : null)
  const nameError = $derived(lastReject?.startsWith('name-') ? lastReject : null)
  const lobbyError = $derived(
    lastReject && !lastReject.startsWith('name-') ? tx.reject(lastReject) : null,
  )

  function command(cmd: LobbyCommand): void {
    sentAt = performance.now()
    conn.lobbyCommand(cmd)
  }

  function setName(name: string): void {
    saveLastName(name)
    command({ type: 'set-name', name })
  }

  function removeBot(index: number): void {
    const seat = lobby?.seats[index]
    if (seat?.bot) command({ type: 'remove-bot', seat: seat.seat })
  }

  function leave(): void {
    conn.leave()
    location.hash = '#/'
  }
</script>

{#if notice && showNotice}
  <p class="notice" role="status">
    <span>{notice}</span>
    <button class="btn" onclick={() => (showNotice = false)}>{tx.t('room.noticeOk')}</button>
  </p>
{/if}
{#if conn.error}
  <RoomProblem error={conn.error} {tx} onplayhere={() => conn.reconnect()} />
{:else if !lobby || !info}
  <div class="wait" role="status"><p>{tx.t('home.connecting')}</p></div>
{:else if lobby.phase === 'lobby'}
  {#if role === 'table'}
    <div class="table">
      <TableLobby lobby={info} {tx} tip={screenTip ? tx.t('room.screenTipTable') : null} />
    </div>
  {:else}
    <div class="phone-lobby">
      <PhoneLobby
        lobby={info}
        {tx}
        {isHost}
        {nameError}
        error={lobbyError}
        onname={setName}
        onoptions={(o: LobbyOptions) => command({ type: 'set-options', options: { ...o } })}
        onaddbot={() => command({ type: 'add-bot' })}
        onremovebot={removeBot}
        onstart={() => command({ type: 'start' })}
        onleave={leave}
      />
      {#if screenTip}<p class="tip">{tx.t('room.screenTip')}</p>{/if}
    </div>
  {/if}
{:else if role === 'table'}
  <div class="table"><TableScreen {conn} {tx} {code} sound /></div>
{:else}
  <div class="phone">
    <PhoneScreen
      {conn}
      {tx}
      haptics
      sound
      endActions={lobby.phase === 'finished' ? endActions : undefined}
    />
  </div>
{/if}

<!-- Fim da partida: o anfitrião leva todos de volta ao lobby; cada um pode sair. -->
{#snippet endActions()}
  {#if isHost}
    <button class="btn btn-primary btn-block" onclick={() => command({ type: 'play-again' })}>
      {tx.t('end.playAgain')}
    </button>
  {:else}
    <p class="end-wait" aria-live="polite">{tx.t('end.waitHost')}</p>
  {/if}
  <button class="btn btn-ghost btn-block end-leave" onclick={leave}>{tx.t('lobby.leave')}</button>
{/snippet}

<style>
  .notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 520px;
    margin: 12px auto 0;
    padding: 12px 16px;
    border-radius: 16px;
    background: var(--panel-2);
    color: var(--text);
    font-weight: 700;
  }
  .notice span {
    margin-right: 12px;
  }
  .wait {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    min-height: 100dvh;
    color: var(--text-2);
  }
  .phone {
    height: 100vh;
    height: 100dvh;
  }
  /* O palco da mesa escala para caber na altura e na largura: precisa de uma caixa com altura. */
  .table {
    height: 100vh;
    height: 100dvh;
  }
  .phone-lobby {
    max-width: 520px;
    margin: 0 auto;
  }
  .end-wait {
    margin: 0;
    color: var(--accent-2);
    text-align: center;
  }
  .end-leave {
    margin-top: 12px;
  }
  .tip {
    margin: 0 16px 24px;
    color: var(--text-2);
    text-align: center;
  }
</style>
