<script lang="ts">
  import { APP_LINK_EVENT, type AppLink } from '../lib/appLinks';
  import type { PanelCopy } from '../lib/messages';
  import { listPagePath, type DownloadList } from '../lib/listDownload';
  import { absoluteUrl } from '../lib/urls';
  import DownloadLine from './DownloadLine.svelte';
  import LinkedText from './LinkedText.svelte';
  import { pageLocale } from './pageLocale';

  /**
   * A kanji order's and range's "Study this order" (#321): two ways to study the same order, as two
   * cards, side by side on a wide screen and stacked on a phone. "In Gokan SRS" says what the app
   * adds over a fixed deck and links into its setup (this page's app panel: the one place it
   * presents the app); "In Anki" links the recommended deck and every word, with one collapsed note
   * on the files and how to import them. Static HTML: Umami counts the clicks from their attributes.
   */
  interface Props {
    heading: string;
    /** The app panel's link and copy for the page (appPanel.order, appPanel.range): its sentence leads the card's lines. */
    app: { link: AppLink; copy: PanelCopy };
    anki: {
      lead: string;
      deck: { list: DownloadList; wordCount: number };
      all: { list: DownloadList; wordCount: number };
      /** The order page's advice to import the range you study (a range page is that range). */
      pace: boolean;
    };
  }

  let { heading, app, anki }: Props = $props();

  const { urls, messages, linkLang } = pageLocale();
  const words = messages.studyWays;

  /** The page's address as a printed page names it: no scheme. */
  const site = $derived(absoluteUrl(listPagePath(urls, anki.all.list)).replace(/^https?:\/\//, ''));
</script>

<section class="study-ways" aria-labelledby="study-ways-heading">
  <h2 id="study-ways-heading">{heading}</h2>
  <ul class="study-ways-list">
    <li class="study-way study-way--app">
      <h3>{words.app}</h3>
      <ul>
        <li><LinkedText parts={app.copy.text} /></li>
        {#each words.appPoints as point (point)}
          <li>{point}</li>
        {/each}
      </ul>
      <a class="app-panel-action" href={app.link.href} hreflang={linkLang(app.link.href)} data-umami-event={APP_LINK_EVENT} data-umami-event-placement={app.link.placement}>{app.copy.action}</a>
    </li>
    <li class="study-way">
      <h3>{words.anki}</h3>
      <p>{anki.lead}</p>
      <DownloadLine list={anki.deck.list} label={words.deckLink} holds={words.deckHolds(anki.deck.wordCount)} />
      <DownloadLine list={anki.all.list} label={words.allLink} holds={words.allHolds(anki.all.wordCount)} />
      <details class="disclosure download-help">
        <summary>{words.help}</summary>
        <p>{#if anki.pace}{`${words.pace} `}{/if}<LinkedText parts={words.kana(urls.vocabIndexPath(), urls.vocabCommonPath())} /></p>
        <ol>
          {#each messages.download.help.steps as step (step)}
            <li>{step}</li>
          {/each}
        </ol>
      </details>
    </li>
  </ul>
</section>
<p class="meta print-only">{messages.download.printCredit(site)}</p>
