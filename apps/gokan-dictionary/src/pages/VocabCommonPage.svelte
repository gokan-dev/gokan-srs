<script lang="ts">
  import type { VocabCommonPageProps as Props } from '../lib/pageProps';
  import LinkedText from './LinkedText.svelte';
  import { tierTile } from './frequencyTiers';
  import { pageLocale } from './pageLocale';
  import PageLayout from './PageLayout.svelte';
  import Tiles from './Tiles.svelte';

  const locale = pageLocale();
  const { urls, messages } = locale;
  const lists = messages.frequencyLists;

  let { tiers }: Props = $props();
</script>

<PageLayout trail={[{ label: messages.chrome.sections.vocab, href: urls.vocabIndexPath() }, { label: lists.crumb }]} section="vocab" wide>
  <div class="page-intro">
    <h1>{lists.hubHeading}</h1>
    <p>{lists.hubIntro}</p>
    <p class="meta"><LinkedText parts={lists.source('JPDB')} /></p>
  </div>

  <Tiles tiles={tiers.map(tier => ({ ...tierTile(locale, tier), blurb: lists.tierBlurbs[tier.top] }))} />
</PageLayout>
