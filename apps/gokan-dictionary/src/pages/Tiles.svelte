<script module lang="ts">
  /** One tile: a list it links to, its name, a line of figures and, on a hub, a line on what it is for. */
  export interface Tile {
    href: string;
    title: string;
    meta: string;
    blurb?: string;
    /** The linked page's language when it is not the page's own (`pageLocale().linkLang`: an English page from another locale). */
    hreflang?: string;
  }
</script>

<script lang="ts">
  /**
   * A row of tiles, each linking to a list or a section (the home page's sections, a JLPT level's
   * words, kanji or grammar, a most common words list, a kanji book). The one tile: no page writes
   * one by hand (enforced: `one-tile`). `--tiles` sets the columns, from the count unless `columns`
   * says otherwise (app.scss, .tiles). `levels` is a row of the five JLPT levels above an N5 to N1
   * row of its page's own (a filter, a jump): two to a row on a phone, so the two rows of levels do
   * not fill the first screen.
   */
  let { tiles, columns = tiles.length, levels = false }: { tiles: readonly Tile[]; columns?: number; levels?: boolean } = $props();
</script>

<ul class={levels ? 'tiles tiles--levels' : 'tiles'} style={`--tiles: ${columns}`}>
  {#each tiles as tile (tile.href)}
    <li>
      <a class="tile" href={tile.href} hreflang={tile.hreflang}>
        <span class="tile-title">{tile.title}</span>
        <span class="tile-meta">{tile.meta}</span>
        {#if tile.blurb !== undefined}<span class="tile-blurb">{tile.blurb}</span>{/if}
      </a>
    </li>
  {/each}
</ul>
