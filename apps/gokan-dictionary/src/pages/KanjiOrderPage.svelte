<script lang="ts">
  import type { KanjiOrderPageProps as Props } from '../lib/pageProps';
  import { pageLocale } from './pageLocale';
  import { appUrl } from '../lib/appLinks';
  import PageLayout from './PageLayout.svelte';
  import StudyWays from './StudyWays.svelte';

  const { urls, messages } = pageLocale();

  let { order, ranges, kanjiCount, wordCount, deckWordCount }: Props = $props();

  /** The first kanji of a range, so a learner finds where they are by sight. */
  const PREVIEW = 10;
</script>

<PageLayout trail={[{ label: messages.chrome.sections.kanji, href: urls.kanjiIndexPath() }, { label: messages.chrome.crumbs.kanjiOrders, href: urls.kanjiOrdersPath() }, { label: order.label }]} section="kanji" wide>
  <div class="page-intro">
    <h1>{messages.kanjiOrderHeading(order)}</h1>
    <p>
      {order.label} ({order.description}) has {kanjiCount.toLocaleString('en')} kanji. Step 1 is its first. A word
      comes in at the step of its last kanji, once you know every kanji in it, so each range below
      lists the words you can read on reaching it: {messages.count(wordCount, 'word')} in all. Words
      usually written in kana, and words with a kanji this order does not teach, are not listed.
    </p>
  </div>

  <StudyWays
    heading={messages.studyWays.orderHeading}
    app={{ link: appUrl({ placement: 'order', order: order.id }), copy: messages.studyWays.appOrder(order) }}
    anki={{
      lead: messages.studyWays.ankiOrder,
      deck: { list: { type: 'kanjiOrderDeck', order: order.id }, wordCount: deckWordCount },
      all: { list: { type: 'kanjiOrder', order: order.id }, wordCount },
      pace: true,
    }}
  />

  <ul class="range-list">
    {#each ranges as range (range.first)}
      <li>
        <a href={urls.kanjiRangePath(order.id, range)}>
          <span class="range-title">Steps {range.first} to {range.last}</span>
          <span class="range-preview" lang="ja">{range.steps.slice(0, PREVIEW).map(step => step.character).join('')}</span>
          <span class="meta">{range.steps.length} kanji · {messages.count(range.wordCount, 'word')}</span>
        </a>
      </li>
    {/each}
  </ul>
</PageLayout>
