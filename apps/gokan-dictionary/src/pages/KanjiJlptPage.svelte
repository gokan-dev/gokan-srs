<script lang="ts">
  import type { KanjiJlptPageProps as Props } from '../lib/pageProps';
  import KanjiReadingList from './KanjiReadingList.svelte';
  import LevelLinks from './LevelLinks.svelte';
  import LinkedText from './LinkedText.svelte';
  import ListDownload from './ListDownload.svelte';
  import { pageLocale } from './pageLocale';
  import PageLayout from './PageLayout.svelte';
  import Pager from './Pager.svelte';
  import VocabEntryList from './VocabEntryList.svelte';

  const { urls, messages } = pageLocale();
  const copy = messages.kanjiJlpt;

  let { level, rows, total, page, pageCount, first, last, allLevels }: Props = $props();
</script>

<PageLayout trail={[{ label: messages.chrome.sections.kanji, href: urls.kanjiIndexPath() }, { label: messages.jlptLabel(level), href: page > 1 ? urls.kanjiJlptPath(level) : undefined }, ...(page > 1 ? [{ label: messages.chrome.pageCrumb(page) }] : [])]} section="kanji" wide>
  <div class="page-intro">
    <h1>{copy.heading(level, page)}</h1>
    <p>
      {copy.intro(total)}
      {#if pageCount > 1}{copy.range(first, last)}{/if}
    </p>
    <p><LinkedText parts={copy.books(urls.kanjiOrdersPath())} /></p>
    <ListDownload list={{ type: 'kanjiJlpt', level }} holds={messages.download.holds(total, 'kanji')} />
  </div>

  <Pager count={pageCount} current={page} hrefOf={(p: number) => urls.kanjiJlptPath(level, p)} label={messages.chrome.pages} />

  <!-- The column names only where the row is columns; hidden from screen readers, which read each row's own labels. -->
  <div class="kanji-rows-head" aria-hidden="true"><span></span><span>{copy.columns.meanings}</span><span>{copy.columns.words}</span><span>{copy.columns.books}</span></div>
  <ul class="kanji-rows">
    {#each rows as row (row.character)}
      <li>
        <a class="kanji-row-glyph" href={urls.kanjiPath(row.character)} lang="ja">{row.character}</a>
        <div class="kanji-row-body">
          {#if row.meanings.length > 0}<p class="kanji-row-meaning">{row.meanings.join(', ')}</p>{/if}
          {#if row.on.length > 0 || row.kun.length > 0}
            <dl class="kanji-row-readings">
              {#if row.on.length > 0}<div><dt>{copy.on}</dt><dd lang="ja"><KanjiReadingList readings={row.on} /></dd></div>{/if}
              {#if row.kun.length > 0}<div><dt>{copy.kun}</dt><dd lang="ja"><KanjiReadingList readings={row.kun} /></dd></div>{/if}
            </dl>
          {/if}
        </div>
        {#if row.words.length > 0}
          <div class="kanji-row-words"><VocabEntryList entries={row.words} stacked /></div>
        {/if}
        {#if row.books.length > 0}
          <p class="kanji-row-books">
            {#each row.books as book (book.order)}
              <a href={urls.kanjiStepPath(book.order, book.range, book.position)}>{book.label} {book.position}<span class="visually-hidden">{copy.stepLink}</span></a>
            {/each}
          </p>
        {/if}
      </li>
    {/each}
  </ul>

  <Pager count={pageCount} current={page} hrefOf={(p: number) => urls.kanjiJlptPath(level, p)} label={messages.chrome.pages} />

  <div class="kanji-level-links">
    <LevelLinks label={copy.otherLevels} lead={copy.otherLevelsLead} links={allLevels.filter(other => other !== level).map(other => ({ label: messages.jlptLevel(other), href: urls.kanjiJlptPath(other) }))} />
    <LevelLinks label={copy.sameLevel(level)} lead={copy.sameLevelLead(level)} links={[{ label: messages.chrome.sections.vocab, href: urls.vocabJlptPath(level) }, { label: messages.chrome.sections.grammar, href: urls.grammarJlptPath(level) }]} />
  </div>
</PageLayout>
