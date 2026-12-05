<script lang="ts">
  import { grammarExampleToSentence, patternHighlightRanges } from '@gokan/dataset-schema';
  import { sentenceRuns } from '../lib/furigana';
  import type { GrammarExampleRow } from '../lib/grammarLevels';
  import { pageLocale } from './pageLocale';
  import SentenceText from './SentenceText.svelte';

  const { urls } = pageLocale();

  /**
   * Grammar points as compact rows: title, romaji, and the short explanation under them. The
   * grammar index, the families index, a chapter and a family page all list points this way; a
   * JLPT grammar list (#293) adds one example under a row, outside its link, since the sentence's
   * words link to their own entries, the pattern in accent as on the point's page.
   */
  interface Props {
    points: GrammarExampleRow[];
    /** Add each point's level, where the list mixes levels. */
    showLevel?: boolean;
  }

  let { points, showLevel = false }: Props = $props();
</script>

<ul class="grammar-list">
  {#each points as point (point.id)}
    <li><a href={urls.grammarPath(point.id)}><span lang="ja">{point.title}</span>{#if point.romaji}<small>{point.romaji}</small>{/if}{#if showLevel}<small>N{point.jlptLevel}</small>{/if}{#if point.shortExplanation}<span>{point.shortExplanation}</span>{/if}</a>{#if point.example}<SentenceText runs={sentenceRuns(grammarExampleToSentence(point.example, point.id), { highlightRanges: patternHighlightRanges(point.example) })} /><p class="sentence-en">{point.example.en}</p>{/if}</li>
  {/each}
</ul>
