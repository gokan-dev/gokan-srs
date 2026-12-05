<script module lang="ts">
  /** One tile: a list it links to, its name, a line of figures and, on a hub, a line on what it is for. */
  export interface Tile {
    href: string;
    title: string;
    meta: string;
    blurb?: string;
  }
</script>

<script lang="ts">
  /**
   * A row of tiles, each linking to a list (a JLPT level's words, a most common words list). One
   * component, so the vocabulary index and the lists' hub cannot draw a tile two ways. `--tiles`
   * sets the columns from the count (app.scss, .tiles).
   */
  let { tiles }: { tiles: readonly Tile[] } = $props();
</script>

<ul class="tiles" style={`--tiles: ${tiles.length}`}>
  {#each tiles as tile (tile.href)}
    <li>
      <a class="tile" href={tile.href}>
        <span class="tile-title">{tile.title}</span>
        <span class="tile-meta">{tile.meta}</span>
        {#if tile.blurb !== undefined}<span class="tile-blurb">{tile.blurb}</span>{/if}
      </a>
    </li>
  {/each}
</ul>
