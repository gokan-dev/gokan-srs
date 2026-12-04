<script lang="ts">
  import type { VocabFrequencyPageProps as Props } from '../lib/pageProps';
  import LinkedText from './LinkedText.svelte';
  import { pageLocale } from './pageLocale';
  import PageLayout from './PageLayout.svelte';
  import Pager from './Pager.svelte';
  import VocabEntryList from './VocabEntryList.svelte';

  const { urls, messages } = pageLocale();
  const lists = messages.frequencyLists;

  let { tier, words, total, page, pageCount, firstRow, allTiers }: Props = $props();

  /** The lists before this one: a later list says where the words ranked before it are. */
  const earlier = $derived(allTiers.filter(other => other.top < tier.top).map(other => ({ label: lists.tierLabel(other.top), href: urls.vocabFrequencyPath(other.top) })));
</script>

<PageLayout trail={[{ label: messages.chrome.sections.vocab, href: urls.vocabIndexPath() }, { label: lists.crumb, href: urls.vocabCommonPath() }, { label: lists.tierLabel(tier.top), href: page > 1 ? urls.vocabFrequencyPath(tier.top) : undefined }, ...(page > 1 ? [{ label: messages.chrome.pageCrumb(page) }] : [])]} section="vocab" wide>
  <div class="page-intro">
    <h1>{lists.heading(tier.top, page)}</h1>
    <p>
      {lists.intro(tier.first, tier.top, total)}
      {#if earlier.length > 0}<LinkedText parts={lists.earlier(earlier)} />{/if}
      {#if pageCount > 1}{lists.range(firstRow, firstRow + words.length - 1, total)}{/if}
    </p>
  </div>

  <Pager count={pageCount} current={page} hrefOf={(p: number) => urls.vocabFrequencyPath(tier.top, p)} label={messages.chrome.pages} />

  <VocabEntryList entries={words} levels />

  <Pager count={pageCount} current={page} hrefOf={(p: number) => urls.vocabFrequencyPath(tier.top, p)} label={messages.chrome.pages} />

  <nav class="level-nav" aria-label={lists.otherLists}>
    <span class="meta">{lists.otherListsLead}</span>
    {#each allTiers.filter(other => other.top !== tier.top) as other (other.top)}
      <a href={urls.vocabFrequencyPath(other.top)}>{lists.tierLabel(other.top)}</a>
    {/each}
  </nav>
</PageLayout>
