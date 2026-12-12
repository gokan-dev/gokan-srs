<script lang="ts">
  import { pageLocale } from './pageLocale';

  const { messages } = pageLocale();
</script>

<!--
  Switches the page between light and dark (issue 331), at the right of wherever the search field is
  (SiteHeader.svelte, HomePage.svelte). Both icons are here, each with its name, and the stylesheet
  shows the pair for the theme shown (app.scss, .theme-toggle), so the button is right before any
  script runs and follows the system as it changes. client/search.ts wires the click, and the head's
  line (lib/theme.ts) shows the button: without scripts it could do nothing, so it stays hidden.
-->
<button class="theme-toggle" type="button" data-theme-toggle>
  <span class="to-dark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg><span class="visually-hidden">{messages.chrome.theme.dark}</span></span>
  <span class="to-light"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg><span class="visually-hidden">{messages.chrome.theme.light}</span></span>
</button>
