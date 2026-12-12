<script lang="ts">
  import type { HomePageProps as Props } from '../lib/pageProps';
  import { pageLocale } from './pageLocale';
  import { appUrl } from '../lib/appLinks';
  import AppPanel from './AppPanel.svelte';
  import LinkedText from './LinkedText.svelte';
  import PageLayout from './PageLayout.svelte';
  import SearchBox from './SearchBox.svelte';
  import ThemeToggle from './ThemeToggle.svelte';
  import Tiles from './Tiles.svelte';
  import VocabEntryList from './VocabEntryList.svelte';

  const { urls, messages, linkLang } = pageLocale();
  const home = messages.home;

  let { vocabCount, kanjiCount, grammarCount, sentenceCount, featured }: Props = $props();

  // The learning orders first: the words each step of a kanji book unlocks are what no other
  // dictionary lists, and what a learner following KKLC or RTK comes for.
  const tiles = $derived([
    { href: urls.kanjiOrdersPath(), ...home.tiles.kanjiOrders },
    { href: urls.vocabIndexPath(), ...home.tiles.vocab },
    { href: urls.kanjiIndexPath(), ...home.tiles.kanji(kanjiCount) },
    { href: urls.grammarIndexPath(), ...home.tiles.grammar(grammarCount) },
  ]);
</script>

<!--
  The hero is the search field, so the header leaves its own out: one search field on screen. The
  theme button is at its right on a phone; from 43rem (`$bp-header-row`) it ends the header's row instead (home.scss).
-->
<PageLayout headerSearch={false}>
  <div class="home-hero">
    <h1>{home.heading}</h1>
    <p class="home-lede">{home.lede}</p>
    <div class="hero-tools"><SearchBox hero /><ThemeToggle /></div>
  </div>

  <section class="section">
    <h2>{home.appHeading}</h2>
    <AppPanel link={appUrl({ placement: 'home' })} copy={messages.appPanel.home} />
  </section>

  <section class="section">
    <h2>{home.browse}</h2>
    <Tiles columns={2} tiles={tiles.map(tile => ({ ...tile, hreflang: linkLang(tile.href) }))} />
  </section>

  {#if featured.length > 0}
    <section class="section">
      <h2>{home.commonWords}</h2>
      <VocabEntryList entries={featured} />
    </section>
  {/if}

  <p class="meta home-counts">{home.counts({ words: vocabCount, kanji: kanjiCount, grammar: grammarCount, sentences: sentenceCount })}</p>

  <section class="section">
    <h2>{home.about}</h2>
    <p><LinkedText parts={home.aboutText({ dataset: 'https://github.com/gokan-dev/gokan-dataset', srs: appUrl({ placement: 'about' }) })} /></p>
  </section>
</PageLayout>
