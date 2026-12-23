<script lang="ts">
  /**
   * Text that mixes English and Japanese (a step's label "い-adjectives", a nuance line, a pattern),
   * each Japanese run its own lang="ja" span: the counterpart of gokan-srs's components/MixedText.tsx,
   * and the only place a page splits the runs (check-conventions: one-mixed-text). Written on one
   * line: it sits inside running text, where a line break would render as a space.
   */
  import { japaneseRuns } from '@gokan/dataset-schema';

  let { text }: { text: string } = $props();
</script>

{#each japaneseRuns(text) as run, index (index)}{#if run.japanese}<span lang="ja">{run.text}</span>{:else}{run.text}{/if}{/each}
