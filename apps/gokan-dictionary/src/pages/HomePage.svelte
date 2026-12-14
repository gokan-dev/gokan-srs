<script lang="ts">
  import type { HomePageProps as Props } from '../lib/pageProps';
  import { pageLocale } from './pageLocale';
  import { APP_LINK_EVENT, appUrl } from '../lib/appLinks';
  import { APP_SHOT_NAMES, APP_SHOT_SIZES, appShotFile, type AppShotTheme } from '../lib/appShots';
  import { appShotPath } from '../lib/urls';
  import LinkedText from './LinkedText.svelte';
  import PageLayout from './PageLayout.svelte';
  import SearchBox from './SearchBox.svelte';
  import ThemeToggle from './ThemeToggle.svelte';
  import Tiles from './Tiles.svelte';
  import VocabEntryList from './VocabEntryList.svelte';

  const { urls, messages, linkLang } = pageLocale();
  const home = messages.home;

  let { vocabCount, kanjiCount, grammarCount, sentenceCount, featured }: Props = $props();

  /** The first JLPT level a learner meets: a study list tile opens on it, and its page links the others. */
  const FIRST_LEVEL = 5;

  // The learning orders first: the words each step of a kanji book unlocks are what no other
  // dictionary lists, and what a learner following KKLC or RTK comes for.
  const tiles = $derived([
    { href: urls.kanjiOrdersPath(), ...home.tiles.kanjiOrders },
    { href: urls.vocabIndexPath(), ...home.tiles.vocab },
    { href: urls.kanjiIndexPath(), ...home.tiles.kanji(kanjiCount) },
    { href: urls.grammarIndexPath(), ...home.tiles.grammar(grammarCount) },
  ]);
  // The lists a learner studies from, each with its download (#295) or, for a word list, its Anki deck.
  const listTiles = $derived([
    { href: urls.vocabJlptPath(FIRST_LEVEL), ...home.listTiles.vocabJlpt },
    { href: urls.kanjiJlptPath(FIRST_LEVEL), ...home.listTiles.kanjiJlpt },
    { href: urls.grammarJlptPath(FIRST_LEVEL), ...home.listTiles.grammarJlpt },
    { href: urls.vocabCommonPath(), ...home.listTiles.frequency },
  ]);
  const withLang = (list: { href: string; title: string; meta: string; blurb: string }[]) => list.map(tile => ({ ...tile, hreflang: linkLang(tile.href) }));
  const appLink = appUrl({ placement: 'home' });
  /** A still's two versions, light first: the stylesheet shows the theme's. */
  const SHOT_THEMES: readonly AppShotTheme[] = ['light', 'dark'];
</script>

<!--
  The hero is the search field, so the header leaves its own out: one search field on screen. The
  theme button is at its right on a phone; from 43rem (`$bp-header-row`) it ends the header's row instead (home.scss).
  On the wide measure, as its header and footer and the other indexes; its running text keeps a reading width (home.scss).
-->
<PageLayout headerSearch={false} wide>
  <div class="home-hero">
    <h1>{home.heading}</h1>
    <p class="home-lede">{home.lede}</p>
    <div class="hero-tools"><SearchBox hero /><ThemeToggle /></div>
  </div>

  <section class="section">
    <h2>{home.browse}</h2>
    <Tiles tiles={withLang(tiles)} />
  </section>

  <section class="section">
    <h2>{home.studyLists}</h2>
    <Tiles tiles={withLang(listTiles)} />
  </section>

  {#if featured.length > 0}
    <section class="section">
      <h2>{home.commonWords}</h2>
      <VocabEntryList entries={featured} />
    </section>
  {/if}

  <!--
    The one place the dictionary presents the app (issue 327): a plain section, below what a visitor
    came for. Both stills of each screenshot are in the markup, lazy, and the theme shows one
    (theme-image-light, theme-image-dark, app.scss). The app is English only, so are its stills.
    On a phone the stills are a row scrolled sideways (home.scss): the row takes the keyboard's
    focus so it scrolls with the arrow keys too, there being nothing focusable inside it, and is
    named by the section's heading. From 40rem up it does not scroll but is still a tab stop: with
    no client runtime, whether it takes focus cannot depend on the screen's width.
  -->
  <section class="section" aria-labelledby="home-app-heading">
    <h2 id="home-app-heading">{home.app.heading}</h2>
    <p class="home-app-lead">{home.app.lead}</p>
    <ul class="home-app-points">
      {#each messages.appPoints as point (point)}
        <li>{point}</li>
      {/each}
    </ul>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <ul class="home-app-shots" tabindex="0" aria-labelledby="home-app-heading">
      {#each APP_SHOT_NAMES as name (name)}
        <li>
          <figure>
            {#each SHOT_THEMES as theme (theme)}
              <img class={`theme-image-${theme}`} src={appShotPath(appShotFile(name, theme))} width={APP_SHOT_SIZES[name].width} height={APP_SHOT_SIZES[name].height} alt={home.app.shots[name].alt} loading="lazy" />
            {/each}
            <figcaption>{home.app.shots[name].caption}</figcaption>
          </figure>
        </li>
      {/each}
    </ul>
    <a class="app-action" href={appLink.href} hreflang={linkLang(appLink.href)} data-umami-event={APP_LINK_EVENT} data-umami-event-placement={appLink.placement}>{home.app.action}</a>
  </section>

  <p class="meta home-counts">{home.counts({ words: vocabCount, kanji: kanjiCount, grammar: grammarCount, sentences: sentenceCount })}</p>

  <section class="section home-about">
    <h2>{home.about}</h2>
    <p><LinkedText parts={home.aboutText({ dataset: 'https://github.com/gokan-dev/gokan-dataset', srs: appUrl({ placement: 'about' }) })} /></p>
  </section>
</PageLayout>
