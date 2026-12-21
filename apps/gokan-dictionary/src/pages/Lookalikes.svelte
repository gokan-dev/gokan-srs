<script lang="ts">
  import { LOOKALIKES_SHOWN } from '@gokan/dataset-schema';
  import type { Lookalike } from '../lib/lookalikes';
  import type { VocabSummary } from '../lib/types';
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

  // Each row beside where it links, read off `linked` as the row is made.
  const rows = $derived(new Map(lookalikes.map(({ row, reason, linked }): [VocabSummary, string | undefined] => [
    { ...row, note: messages.lookalikes.reason(reason) },
    linked ? path(row.id) : undefined,
  ])));
  const entries = $derived([...rows.keys()]);
  const href = (entry: VocabSummary) => rows.get(entry);
</script>

{#if entries.length > 0}
  <section class="section">
    <h2>{messages.lookalikes.title}</h2>
    <VocabEntryList {entries} visible={LOOKALIKES_SHOWN} more={messages.lookalikes.showMore} {href} />
  </section>
{/if}
