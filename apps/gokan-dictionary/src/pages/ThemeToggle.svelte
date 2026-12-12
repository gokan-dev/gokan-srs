<script lang="ts">
  import { pageLocale } from './pageLocale';

  const { messages } = pageLocale();
</script>

<!--
  Switches the page between light and dark (issue 331), at the right of wherever the search field is
  (SiteHeader.svelte, HomePage.svelte). Both names are here, each drawn as its icon (a moon to go
  dark, a sun to go light: app.scss, .theme-toggle), and the stylesheet shows the one for the theme
  shown, so the button is right before any script runs and follows the system as it changes.
  client/search.ts wires the click. The button shows only where scripts run, as without them it
  could do nothing. Kept to a few bytes: it is on every page, the heaviest kanji page at its budget.
-->
<button class="theme-toggle" type="button"><span class="to-dark">{messages.chrome.theme.dark}</span><span class="to-light">{messages.chrome.theme.light}</span></button>
