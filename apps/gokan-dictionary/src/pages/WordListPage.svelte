<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { DownloadList } from '../lib/listDownload';
  import type { VocabSummary } from '../lib/types';
  import ListDownload from './ListDownload.svelte';
  import { pageLocale } from './pageLocale';
  import PageLayout, { type Crumb } from './PageLayout.svelte';
  import Pager from './Pager.svelte';
  import VocabEntryList from './VocabEntryList.svelte';

  const { messages } = pageLocale();

  /**
   * The frame of a list of words split over pages (a JLPT level's words, a most common words
   * list): heading and intro, a pager above and below the rows, and the other lists of its kind.
   * What differs between the lists is these props, never a copy of the frame.
   */
  interface Props {
    trail: Crumb[];
    heading: string;
    /** The intro paragraph's content. */
    intro: Snippet;
    words: VocabSummary[];
    /** The list's word count across every page: what its download holds. */
    total: number;
    /** The list as its download names it (lib/listDownload.ts). */
    download: DownloadList;
    page: number;
    pageCount: number;
    /** A page's address, for the pager. */
    hrefOf: (page: number) => string;
    /** Each row's JLPT level as a chip (VocabEntryList's `levels`). */
    levels?: boolean;
    /** The other lists of its kind, linked at the end, with the nav's name and the words before them. */
    others: readonly { label: string; href: string }[];
    othersLabel: string;
    othersLead: string;
  }

  let { trail, heading, intro, words, total, download, page, pageCount, hrefOf, levels = false, others, othersLabel, othersLead }: Props = $props();
</script>

<PageLayout {trail} section="vocab" wide>
  <div class="page-intro">
    <h1>{heading}</h1>
    <p>{@render intro()}</p>
    <ListDownload list={download} holds={messages.download.holds(total, 'word')} />
  </div>

  <Pager count={pageCount} current={page} {hrefOf} label={messages.chrome.pages} />

  <VocabEntryList entries={words} {levels} />

  <Pager count={pageCount} current={page} {hrefOf} label={messages.chrome.pages} />

  <nav class="level-nav" aria-label={othersLabel}>
    <span class="meta">{othersLead}</span>
    {#each others as other (other.href)}
      <a href={other.href}>{other.label}</a>
    {/each}
  </nav>
</PageLayout>
