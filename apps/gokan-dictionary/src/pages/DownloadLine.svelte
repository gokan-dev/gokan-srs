<script lang="ts">
  import { downloadPath, LIST_DOWNLOAD_EVENT, type DownloadList } from '../lib/listDownload';
  import { pageLocale } from './pageLocale';

  /**
   * One list download's line (#295): its link, a full tap target tall, and what the file holds
   * beside it. A list page's intro (ListDownload.svelte) and a kanji order's Anki card
   * (StudyWays.svelte) both draw it, so the build finds every download the same way (linkedDownloadsOf).
   */
  interface Props {
    list: DownloadList;
    label: string;
    holds: string;
  }

  let { list, label, holds }: Props = $props();

  const { urls } = pageLocale();
</script>

<p class="list-download"><a href={downloadPath(urls, list)} download data-umami-event={LIST_DOWNLOAD_EVENT} data-umami-event-list={list.type}>{label}</a> <span class="meta">{holds}</span></p>
