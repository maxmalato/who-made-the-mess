<script lang="ts">
  // Entrar com o código digitado (quando não veio pelo QR).
  import { isRoomCode } from '@who-made-the-mess/protocol'
  import type { Text } from '../game/text.ts'
  import JoinScreen from '../ui/lobby/JoinScreen.svelte'

  let { tx }: { tx: Text } = $props()
  let error = $state<string | null>(null)

  function join(code: string): void {
    // Só o alfabeto do código (sem 0, O, 1, I e L): um código assim nunca existe.
    if (isRoomCode(code)) location.hash = `#/join/${code}`
    else error = tx.t('room.notFoundText')
  }
</script>

<div class="page">
  <JoinScreen {tx} onjoin={join} {error} />
  <a class="btn btn-ghost back" href="#/">{tx.t('home.back')}</a>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-height: 100vh;
    min-height: 100dvh;
    padding-bottom: 24px;
  }
  .back {
    text-decoration: none;
  }
</style>
