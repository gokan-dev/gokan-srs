<script lang="ts">
  import { LOOKALIKES_SHOWN } from '@gokan/dataset-schema';
  import type { Lookalike } from '../lib/lookalikes';
  import type { VocabSummary } from '../lib/types';
  import KanjiReadingList from './KanjiReadingList.svelte';
  import { pageLocale } from './pageLocale';
  import VocabEntryList from './VocabEntryList.svelte';

  const { messages } = pageLocale();

  /**
   * "Do not confuse with" (#352), a kanji's page's and a word's alike: each look-alike a word list
   * row, its reason line as its note in the page's language, the first few shown and the rest behind
   * "Show N more". A linked look-alike goes to `path`; one with no page is the same row, unlinked.
   * Nothing at all when the entry has no look-alikes.
   */
  interface Props {
    lookalikes: Lookalike[];
    /** A linked look-alike's page: a kanji's for a kanji page, a word's for a word page. */
    path: (id: string) => string;
  }

  let { lookalikes, path }: Props = $props();

  // Each row beside where it links, read off `linked` as the row is made, and a kanji's readings:
  // shown each whole, breaking only after a 、 as its page's header does (`reading`, below). A word
  // row's reading is shown as any list's.
  const rows = $derived(new Map(lookalikes.map(({ row, reason, linked, readings }): [VocabSummary, { link: string | undefined; readings: string[] | undefined }] => [
    { ...row, note: messages.lookalikes.reason(reason) },
    { link: linked ? path(row.id) : undefined, readings },
  ])));
  const entries = $derived([...rows.keys()]);
  const href = (entry: VocabSummary) => rows.get(entry)?.link;
</script>

{#snippet reading(entry: VocabSummary)}{@const readings = rows.get(entry)?.readings}{#if readings}<span><KanjiReadingList {readings} /></span>{:else if entry.reading}<span>{entry.reading}</span>{/if}{/snippet}

{#if entries.length > 0}
  <section class="section">
    <h2>{messages.lookalikes.title}</h2>
    <VocabEntryList {entries} visible={LOOKALIKES_SHOWN} more={messages.lookalikes.showMore} {href} {reading} />
  </section>
{/if}
