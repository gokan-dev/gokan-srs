<script lang="ts">
  /**
   * A row of links to sibling lists or sections, led by a word of what they are ("Other levels:",
   * "Also at N3:", "Jump to:"): every such row, so they cannot drift apart (enforced: `one-level-nav`).
   * Each link 44px tall (app.scss, .level-nav); hidden in print.
   */
  interface Props {
    /** The nav's accessible name. */
    label: string;
    /** The words shown before the links. */
    lead: string;
    links: readonly { label: string; href: string }[];
  }

  let { label, lead, links }: Props = $props();
</script>

<nav class="level-nav" aria-label={label}>
  <span class="meta">{lead}</span>
  {#each links as link (link.href)}
    <a href={link.href}>{link.label}</a>
  {/each}
</nav>
