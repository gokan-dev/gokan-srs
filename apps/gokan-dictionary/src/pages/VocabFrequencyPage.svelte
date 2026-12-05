<script lang="ts">
  import type { VocabFrequencyPageProps as Props } from '../lib/pageProps';
  import LinkedText from './LinkedText.svelte';
  import { tierLink } from './frequencyTiers';
  import { pageLocale } from './pageLocale';
  import WordListPage from './WordListPage.svelte';

  const locale = pageLocale();
  const { urls, messages } = locale;
  const lists = messages.frequencyLists;

  let { tier, words, total, page, pageCount, firstRow, allTiers }: Props = $props();

  /** The lists before this one: a later list says where the words ranked before it are. */
  const earlier = $derived(allTiers.filter(other => other.top < tier.top).map(other => tierLink(locale, other)));
</script>

<WordListPage
  trail={[{ label: messages.chrome.sections.vocab, href: urls.vocabIndexPath() }, { label: lists.crumb, href: urls.vocabCommonPath() }, { label: lists.tierLabel(tier.top), href: page > 1 ? urls.vocabFrequencyPath(tier.top) : undefined }, ...(page > 1 ? [{ label: messages.chrome.pageCrumb(page) }] : [])]}
  heading={lists.heading(tier.top, page)}
  {words}
  {total}
  download={{ type: 'vocabFrequency', top: tier.top }}
  {page}
  {pageCount}
  hrefOf={(p: number) => urls.vocabFrequencyPath(tier.top, p)}
  levels
  others={allTiers.filter(other => other.top !== tier.top).map(other => tierLink(locale, other))}
  othersLabel={lists.otherLists}
  othersLead={lists.otherListsLead}
>
  {#snippet intro()}
    {lists.intro(tier.first, tier.top, total)}{#if earlier.length > 0}<LinkedText parts={lists.earlier(earlier)} />{/if}{#if pageCount > 1}{lists.range(firstRow, firstRow + words.length - 1)}{/if}
  {/snippet}
</WordListPage>
