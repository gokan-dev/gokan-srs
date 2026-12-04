<script lang="ts">
  import type { VocabCommonPageProps as Props } from '../lib/pageProps';
  import LinkedText from './LinkedText.svelte';
  import { pageLocale } from './pageLocale';
  import PageLayout from './PageLayout.svelte';

  const { urls, messages } = pageLocale();
  const lists = messages.frequencyLists;

  let { tiers }: Props = $props();
</script>

<PageLayout trail={[{ label: messages.chrome.sections.vocab, href: urls.vocabIndexPath() }, { label: lists.crumb }]} section="vocab" wide>
  <div class="page-intro">
    <h1>{lists.hubHeading}</h1>
    <p>{lists.hubIntro}</p>
    <p class="meta"><LinkedText parts={lists.source('JPDB')} /></p>
  </div>

  <ul class="tiles" style={`--tiles: ${tiers.length}`}>
    {#each tiers as tier (tier.top)}
      <li>
        <a class="tile" href={urls.vocabFrequencyPath(tier.top)}>
          <span class="tile-title">{lists.tierLabel(tier.top)}</span>
          <span class="tile-meta">{lists.tierMeta(tier.first, tier.top, tier.count)}</span>
          <span class="tile-blurb">{lists.tierBlurbs[tier.top]}</span>
        </a>
      </li>
    {/each}
  </ul>
</PageLayout>
