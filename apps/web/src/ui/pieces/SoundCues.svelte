<script lang="ts">
  // Toca o som dos eventos públicos que acabaram de chegar (lib/sound.ts). Não desenha nada.
  // `quiet`: celular no modo mesa com a mesa ligada (só a mesa toca).
  import type { Connection } from '../../game/connection.svelte.ts'
  import { pickCue, playCue } from '../../lib/sound.ts'
  import { soundSetting } from '../../lib/sound-setting.svelte.ts'

  interface Props {
    conn: Connection
    quiet?: boolean
  }
  let { conn, quiet = false }: Props = $props()

  // Último evento já ouvido. Começa no que já estava no registro: ao abrir a tela (ou voltar
  // de uma queda) não toca o que já passou.
  let heard = -1
  $effect(() => {
    const log = conn.log
    const newest = log[0]?.id ?? 0
    if (heard < 0) {
      heard = newest
      return
    }
    const fresh = log.filter((e) => e.id > heard).map((e) => e.event)
    heard = Math.max(heard, newest)
    if (quiet || !soundSetting.on || fresh.length === 0) return
    const cue = pickCue(fresh)
    if (cue) playCue(cue)
  })
</script>
