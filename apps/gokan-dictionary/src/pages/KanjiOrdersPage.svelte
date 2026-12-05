<script lang="ts">
  import type { KanjiOrdersPageProps as Props } from '../lib/pageProps';
  import { pageLocale } from './pageLocale';
  import PageLayout from './PageLayout.svelte';
  import Tiles from './Tiles.svelte';

  const { urls, messages } = pageLocale();

  let { orders }: Props = $props();
</script>

<PageLayout trail={[{ label: messages.chrome.sections.kanji, href: urls.kanjiIndexPath() }, { label: messages.chrome.crumbs.kanjiOrders }]} section="kanji" wide>
  <div class="page-intro">
    <h1>Vocabulary by kanji learning order</h1>
    <p>
      Every kanji book teaches the characters in its own order, and the JLPT and frequency orders are
      here too. Pick yours to see the words you can read at each step: a word comes in at the step of its last kanji, once you know every kanji in it.
    </p>
  </div>

  <Tiles columns={3} tiles={orders.map(({ order, kanjiCount, wordCount }) => ({ href: urls.kanjiOrderPath(order.id), title: order.label, meta: `${kanjiCount.toLocaleString('en')} kanji · ${messages.count(wordCount, 'word')}`, blurb: order.description }))} />
</PageLayout>
