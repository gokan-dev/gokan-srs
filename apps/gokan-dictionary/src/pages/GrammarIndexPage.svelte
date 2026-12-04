<script lang="ts">
  import type { GrammarIndexPageProps as Props } from '../lib/pageProps';
  import { pageLocale } from './pageLocale';
  import PageLayout from './PageLayout.svelte';
  import GrammarList from './GrammarList.svelte';
  import GrammarTabs from './GrammarTabs.svelte';

  const { urls, messages } = pageLocale();

  let { groups, total }: Props = $props();
</script>

<PageLayout trail={[{ label: messages.chrome.sections.grammar }]} section="grammar">
  <div class="page-intro">
    <h1>Japanese grammar</h1>
    <p>{total.toLocaleString('en')} grammar points from JLPT N5 to N1, in the order they are taught.</p>
  </div>

  <!-- Each level's own list first (issue 293): what a learner searching "N3 grammar list" came for. -->
  <ul class="tiles" style={`--tiles: ${groups.length}`}>
    {#each groups as group (group.level)}
      <li><a class="tile" href={urls.grammarJlptPath(group.level)}><span class="tile-title">{messages.jlptLabel(group.level)}</span><span class="tile-meta">{messages.grammarJlpt.tileMeta(group.items.length)}</span></a></li>
    {/each}
  </ul>

  <GrammarTabs current="level" />

  <!--
    The filter (client/grammarFilter.ts) works over these static rows: no data download. Hidden
    until the script shows it, so a reader without JavaScript never sees controls that do nothing.
  -->
  <div class="grammar-filter" data-grammar-filter hidden>
    <label class="visually-hidden" for="grammar-filter-input">Filter grammar points</label>
    <input id="grammar-filter-input" class="grammar-filter-input" type="search" placeholder="Filter by pattern, romaji or meaning" autocomplete="off" />
    <div class="grammar-filter-levels" role="group" aria-label="Levels">
      {#each groups as group (group.level)}
        <button type="button" class="button" aria-pressed="true" data-level={group.level}>N{group.level}</button>
      {/each}
    </div>
    <p class="meta" role="status" data-grammar-filter-count></p>
  </div>

  {#each groups as group (group.level)}
    <section class="section" id={`n${group.level}`} data-level-section={group.level}>
      <h2>JLPT N{group.level} <span class="meta">{group.items.length}</span></h2>
      <GrammarList points={group.items} />
    </section>
  {/each}
</PageLayout>
