<script lang="ts">
  import type { VocabJlptPageProps as Props } from '../lib/pageProps';
  import { pageLocale } from './pageLocale';
  import WordListPage from './WordListPage.svelte';

  const { urls, messages } = pageLocale();
  const jlpt = messages.vocabJlpt;

  let { level, words, total, page, pageCount, firstRank, allLevels }: Props = $props();
</script>

<WordListPage
  trail={[{ label: messages.chrome.sections.vocab, href: urls.vocabIndexPath() }, { label: messages.jlptLabel(level), href: page > 1 ? urls.vocabJlptPath(level) : undefined }, ...(page > 1 ? [{ label: messages.chrome.pageCrumb(page) }] : [])]}
  heading={jlpt.heading(level, page)}
  {words}
  {total}
  download={{ type: 'vocabJlpt', level }}
  {page}
  {pageCount}
  hrefOf={(p: number) => urls.vocabJlptPath(level, p)}
  others={allLevels.filter(other => other !== level).map(other => ({ label: messages.jlptLevel(other), href: urls.vocabJlptPath(other) }))}
  othersLabel={jlpt.otherLevels}
  othersLead={jlpt.otherLevelsLead}
>
  {#snippet intro()}
    {jlpt.intro(total)}{#if pageCount > 1}{jlpt.range(firstRank, firstRank + words.length - 1)}{/if}
  {/snippet}
</WordListPage>
