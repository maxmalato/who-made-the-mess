<script lang="ts">
  // Liga e desliga o som neste aparelho (o som nunca é o único aviso).
  import type { Text } from '../../game/text.ts'
  import { soundSetting } from '../../lib/sound-setting.svelte.ts'
  import Icon from './Icon.svelte'

  interface Props {
    tx: Text
    /** Letra maior (mesa: legível a 3 m). */
    big?: boolean
  }
  let { tx, big = false }: Props = $props()
</script>

<!-- Interruptor: o nome é sempre "Som"; o estado vem de aria-checked (e aparece escrito). -->
<button
  class="sound"
  class:big
  type="button"
  role="switch"
  aria-checked={soundSetting.on}
  onclick={() => soundSetting.toggle()}
>
  <Icon name={soundSetting.on ? 'sound' : 'soundOff'} size={24} />
  <span>{tx.t('sound.label')}</span>
  <span class="state" aria-hidden="true">{tx.t(soundSetting.on ? 'sound.on' : 'sound.off')}</span>
</button>

<style>
  .sound {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 6px 16px;
    border: 3px solid var(--border);
    border-radius: 999px;
    background: var(--panel);
    color: var(--text);
    font-weight: 800;
    cursor: pointer;
    touch-action: manipulation;
  }
  .big {
    font-size: 1.25rem;
  }
  .sound :global(.icon) {
    margin-right: 8px;
  }
  .state {
    margin-left: 8px;
    padding: 0 10px;
    border-radius: 999px;
    background: var(--green);
    color: var(--ink);
  }
  .sound[aria-checked='false'] .state {
    background: var(--panel-2);
    color: var(--text-2);
  }
</style>
