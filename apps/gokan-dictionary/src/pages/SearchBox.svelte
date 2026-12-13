<script lang="ts">
  import { pageLocale } from './pageLocale';

  const { urls, messages } = pageLocale();

  /**
   * The search field, in the header or as the home page's hero. A plain form to /search/, so
   * Enter opens the results page even before (or without) the script; client/search.ts turns
   * it into a combobox over one ranked list of results, drawn a page at a time as it is
   * scrolled (the sentinel after the list). The combobox's roles, its live region and its panel
   * are the script's to add: without it they would describe a widget that is not there, and every
   * page would carry their bytes (the heaviest kanji page is at its budget). One per page, hence
   * the fixed ids.
   */
  interface Props {
    hero?: boolean;
  }

  let { hero = false }: Props = $props();
</script>

<form class="search" class:search--hero={hero} role="search" action={urls.searchPath()} data-search>
  <label class="visually-hidden" for="search-input">{messages.chrome.search.label}</label>
  <input
    id="search-input"
    class="search-input"
    type="search"
    name="q"
    placeholder={messages.chrome.search.placeholder}
    autocomplete="off"
    autocapitalize="off"
    spellcheck="false"
    enterkeyhint="search"
    data-search-input
  />
</form>
