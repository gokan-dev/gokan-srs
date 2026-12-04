<script lang="ts">
  import type { KanjiIndexPageProps as Props } from '../lib/pageProps';
  import { kanjiLevelAnchor } from '../lib/urls';
  import { pageLocale } from './pageLocale';
  import PageLayout from './PageLayout.svelte';

  const { urls, messages } = pageLocale();

  let { groups }: Props = $props();

  const total = $derived(groups.reduce((sum, group) => sum + group.kanji.length, 0));
  /** The levels with a list page of their own: every group but the kanji outside the JLPT lists. */
  const levels = $derived(groups.flatMap(group => (group.level === null ? [] : [{ level: group.level, kanji: group.kanji }])));
  const idOf = (level: number | null) => (level === null ? 'outside-jlpt' : kanjiLevelAnchor(level));
  const labelOf = (level: number | null) => (level === null ? 'Outside JLPT' : `JLPT N${level}`);
</script>

<PageLayout trail={[{ label: messages.chrome.sections.kanji }]} section="kanji" wide>
  <div class="page-intro">
    <h1>Kanji</h1>
    <p>All {total.toLocaleString('en')} kanji in the dictionary, grouped by JLPT level.</p>
    <p>Following a kanji book? <a href={urls.kanjiOrdersPath()}>See the words each step of its order unlocks</a>.</p>
  </div>

  <!-- Each level's own list first (issue 294): what a learner searching "N5 kanji list" came for. -->
  <section class="section">
    <h2>{messages.kanjiJlpt.tilesHeading}</h2>
    <p class="support">{messages.kanjiJlpt.tilesSupport}</p>
    <ul class="tiles" style={`--tiles: ${levels.length}`}>
      {#each levels as group (group.level)}
        <li><a class="tile" href={urls.kanjiJlptPath(group.level)}><span class="tile-title">{messages.jlptLabel(group.level)}</span><span class="tile-meta">{messages.kanjiJlpt.tileMeta(group.kanji.length)}</span></a></li>
      {/each}
    </ul>
  </section>

  <!-- A jump within the page, led as such: its N5 to N1 lead to this page's glyphs, the tiles' to the lists. -->
  <nav class="level-nav" aria-label="Levels">
    <span class="meta">{messages.kanjiJlpt.jumpLead}</span>
    {#each groups as group (group.level)}
      <a href={`#${idOf(group.level)}`}>{group.level === null ? 'Outside JLPT' : `N${group.level}`}</a>
    {/each}
  </nav>

  <!--
    This page is why kanji pages are reachable at all: before it they were linked only from the
    words that contain them, which left the rarer ones orphaned. Each tile's accessible name
    is "学, JLPT N5": the level is visually hidden, the character read in Japanese.
  -->
  {#each groups as group (group.level)}
    <section class="section kanji-level" id={idOf(group.level)} style={`--tiles: ${group.kanji.length}`}>
      <h2>{labelOf(group.level)} <span class="meta">{group.kanji.length}</span></h2>
      <ul class="glyph-grid">
        {#each group.kanji as kanji (kanji.character)}
          <li><a href={urls.kanjiPath(kanji.character)}><span lang="ja">{kanji.character}</span><span class="visually-hidden">, {labelOf(group.level)}</span></a></li>
        {/each}
      </ul>
    </section>
  {/each}
</PageLayout>
