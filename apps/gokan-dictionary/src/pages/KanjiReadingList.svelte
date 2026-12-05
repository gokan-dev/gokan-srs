<script lang="ts">
  /**
   * A kanji's On or Kun readings, each whole on its line, as the app's (KanjiReadings): the list
   * breaks only after a 、, between readings (`.kanji-reading`, held by check:layout). A kanji page's
   * header and a JLPT kanji list's rows (#294) both show readings this way. Each 、 sits inside its
   * reading's nowrap span with a <wbr> after it: Unicode forbids a break before a hyphen (UAX #14
   * LB21), so without one a run of readings starting with "-" (行's -ゆ(き)、-ゆき) is one
   * unbreakable piece that runs off a phone's screen.
   */
  interface Props {
    readings: string[];
  }

  let { readings }: Props = $props();
</script>

{#each readings as reading, index (index)}{#if index < readings.length - 1}<span class="kanji-reading" data-kanji-reading>{reading}、</span><wbr>{:else}<span class="kanji-reading" data-kanji-reading>{reading}</span>{/if}{/each}
