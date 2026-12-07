<script lang="ts">
  import { downloadPath, LIST_DOWNLOAD_EVENT, listPagePath, type DownloadList } from '../lib/listDownload';
  import { absoluteUrl } from '../lib/urls';
  import { pageLocale } from './pageLocale';

  const { urls, messages } = pageLocale();

  /**
   * The end of a list page's intro (#295): the line linking the list's download, with what the
   * file holds (the whole list, whatever page this is), and the credit a printed page carries in
   * its place (app.scss, Print). One component, so every list page says it the same way.
   */
  interface Props {
    list: DownloadList;
    /** What the file holds, from the catalog's `download` (holds, holdsBySteps). */
    holds: string;
  }

  let { list, holds }: Props = $props();

  /** The list's address as a printed page names it: no scheme. */
  const site = $derived(absoluteUrl(listPagePath(urls, list)).replace(/^https?:\/\//, ''));
</script>

<p class="list-download"><a href={downloadPath(urls, list)} download data-umami-event={LIST_DOWNLOAD_EVENT} data-umami-event-list={list.type}>{messages.download.link}</a> <span class="meta">{holds}</span></p>
<!-- How to import the file, collapsed: a reader who has never imported a deck learns it here, and the rest pass by. -->
<details class="disclosure download-help">
  <summary>{messages.download.help.summary}</summary>
  <ol>
    {#each messages.download.help.steps as step (step)}
      <li>{step}</li>
    {/each}
  </ol>
  <p>{messages.download.help.spreadsheet}</p>
</details>
<p class="meta print-only">{messages.download.printCredit(site)}</p>
