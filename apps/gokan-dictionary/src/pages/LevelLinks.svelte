<script lang="ts">
  /**
   * A row of links to sibling lists or sections, led by a word of what they are ("Other levels:",
   * "Also at N3:", "Jump to:"): every such row, so they cannot drift apart (enforced: `one-level-nav`).
   * Each link 44px tall (app.scss, .level-nav); hidden in print. `grid` lays the links out three to a
   * line on a phone, in columns, for a row too long for one line whose last link would wrap alone (the
   * kanji index's jump row: N5 N4 N3, then N2 N1 Outside JLPT).
   */
  interface Props {
    /** The nav's accessible name. */
    label: string;
    /** The words shown before the links. */
    lead: string;
    links: readonly { label: string; href: string }[];
    /** Three links to a line below 40rem, in columns (app.scss, .level-nav--grid). */
    grid?: boolean;
  }

  let { label, lead, links, grid = false }: Props = $props();
</script>

<nav class={["level-nav", grid && "level-nav--grid"]} aria-label={label}>
  <span class="meta">{lead}</span>
  {#each links as link (link.href)}
    <a href={link.href}>{link.label}</a>
  {/each}
</nav>
