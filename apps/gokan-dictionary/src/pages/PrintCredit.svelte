<script lang="ts">
  import { listPagePath, type DownloadList } from '../lib/listDownload';
  import { absoluteUrl } from '../lib/urls';
  import { pageLocale } from './pageLocale';

  /**
   * The credit a printed list page carries in place of its download (#295, app.scss, Print): the
   * list's address, no scheme. A list page's intro (ListDownload.svelte) and a kanji order's Study
   * this order (StudyWays.svelte) both end with it.
   */
  interface Props {
    list: DownloadList;
  }

  let { list }: Props = $props();

  const { urls, messages } = pageLocale();

  const site = $derived(absoluteUrl(listPagePath(urls, list)).replace(/^https?:\/\//, ''));
</script>

<p class="meta print-only">{messages.download.printCredit(site)}</p>
