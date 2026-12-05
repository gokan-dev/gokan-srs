<script lang="ts">
  import { appUrl } from '../lib/appLinks';
  import { langOf } from '../lib/documentShell';
  import type { GrammarJlptPageProps as Props } from '../lib/pageProps';
  import AppPanel from './AppPanel.svelte';
  import GrammarList from './GrammarList.svelte';
  import LevelLinks from './LevelLinks.svelte';
  import LinkedText from './LinkedText.svelte';
  import ListDownload from './ListDownload.svelte';
  import { pageLocale } from './pageLocale';
  import PageLayout from './PageLayout.svelte';
  import Pager from './Pager.svelte';

  const { urls, messages } = pageLocale();
  const copy = messages.grammarJlpt;

  let { level, groups, panelAfter, total, page, pageCount, first, last, allLevels }: Props = $props();
</script>

<PageLayout trail={[{ label: messages.chrome.sections.grammar, href: urls.grammarIndexPath() }, { label: messages.jlptLabel(level), href: page > 1 ? urls.grammarJlptPath(level) : undefined }, ...(page > 1 ? [{ label: messages.chrome.pageCrumb(page) }] : [])]} section="grammar">
  <div class="page-intro">
    <h1>{copy.heading(level, page)}</h1>
    {#if page === 1}
      <p>{copy.intro(total)}</p>
      <p><LinkedText parts={copy.order(urls.grammarChaptersIndexPath())} /></p>
    {:else}
      <p>{copy.intro(total)} <LinkedText parts={copy.range(first, last, urls.grammarChaptersIndexPath())} /></p>
    {/if}
    <ListDownload list={{ type: 'grammarJlpt', level }} holds={messages.download.holds(total, 'grammar point')} />
  </div>

  <Pager count={pageCount} current={page} hrefOf={(p: number) => urls.grammarJlptPath(level, p)} label={messages.chrome.pages} />

  {#each groups as group, index (`${group.chapter?.id ?? 'variants'}`)}
    <section class="section">
      <div class="section-head">
        {#if group.chapter}
          <!-- The space before "continued" as an expression: Svelte trims one at the start of a block. -->
          <!-- The lang on the title alone: "continued" beside a Japanese title is English. -->
          <h2><span lang={langOf(group.chapter.title)}>{group.chapter.title}</span>{group.continued ? ' ' : ''}{#if group.continued}<span class="meta">{copy.continued}</span>{/if}</h2>
          <a href={urls.grammarChapterPath(group.chapter.id)}>{copy.chapter(group.chapter.number)}</a>
        {:else}
          <h2>{copy.variants}</h2>
        {/if}
      </div>
      {#if !group.chapter}<p class="meta">{copy.variantsNote}</p>{/if}
      <GrammarList points={group.items} />
    </section>
    {#if index === panelAfter}
      <AppPanel link={appUrl({ placement: 'level' })} copy={messages.appPanel.grammarLevel} />
    {/if}
  {/each}

  <Pager count={pageCount} current={page} hrefOf={(p: number) => urls.grammarJlptPath(level, p)} label={messages.chrome.pages} />

  <LevelLinks label={copy.otherLevels} lead={copy.otherLevelsLead} links={allLevels.filter(other => other !== level).map(other => ({ label: messages.jlptLevel(other), href: urls.grammarJlptPath(other) }))} />
  <LevelLinks label={copy.sameLevel(level)} lead={copy.sameLevelLead(level)} links={[{ label: messages.chrome.sections.vocab, href: urls.vocabJlptPath(level) }, { label: messages.chrome.sections.kanji, href: urls.kanjiJlptPath(level) }]} />
</PageLayout>
