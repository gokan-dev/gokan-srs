<script lang="ts">
  /**
   * A kanji's On or Kun readings, each whole on its line, as the app's (KanjiReadings): the list
   * breaks only after a 、, between readings (`.kanji-reading`, held by check:layout). A kanji page's
   * header and a JLPT kanji list's rows (#294) both show readings this way.
   */
  interface Props {
    readings: string[];
  }

  let { readings }: Props = $props();
</script>

{#each readings as reading, index (index)}{index > 0 ? '、' : ''}<span class="kanji-reading" data-kanji-reading>{reading}</span>{/each}
