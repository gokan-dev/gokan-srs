<script lang="ts">
  import { headwordOf, type KeigoCell, type KeigoTable, type KeigoTableWord } from '@gokan/dataset-schema';
  import { pageLocale } from './pageLocale';

  /**
   * The keigo set a word belongs to (@gokan/dataset-schema's keigoTableOf), the same on every word
   * of it: one column per plain word, its Plain row, then a row per kind saying when it is used
   * ("Humble, what you do"); or a family word's two rows, your own and someone else's. The page's
   * word is bold and not a link; a word with no page here is shown unlinked. It is the Forms table
   * (`.forms`, vocab.scss): on a phone it stacks by kind, each plain word's forms indented under
   * the kind and named over them (`.keigo-column`), the column heads kept for screen readers.
   */
  interface Props {
    table: KeigoTable;
    /** The words with no page in the page's locale. */
    unlinked: ReadonlySet<string>;
  }

  let { table, unlinked }: Props = $props();

  const { urls, messages, linkLang } = pageLocale();
  const words = messages.vocab.inKeigo;
  // A one-column table names no column under each kind on a phone: the Plain row already does.
  const labelled = $derived(table.type === 'set' && table.columns.length > 1);
</script>

{#snippet word(entry: KeigoTableWord)}{#if entry.current}<strong>{headwordOf(entry.forms)}</strong>{:else if unlinked.has(entry.id)}<span>{headwordOf(entry.forms)}</span>{:else}<a href={urls.vocabPath(entry.id)} hreflang={linkLang(urls.vocabPath(entry.id))}>{headwordOf(entry.forms)}</a>{/if}{/snippet}

{#snippet cellWords(cell: KeigoCell, plainId: string | null)}
  <span lang="ja">{#each cell.words as entry, at (entry.id)}{at > 0 ? ', ' : ''}{@render word(entry)}{/each}</span>{#if cell.more > 0 && plainId && !unlinked.has(plainId)}<small><a href={urls.vocabPath(plainId)} hreflang={linkLang(urls.vocabPath(plainId))}>{words.more(cell.more)}</a></small>{/if}
{/snippet}

<!-- The roles are explicit, as the Forms table's: a stacked row is display: block on a phone, which drops a table's implicit roles. -->
<!-- svelte-ignore a11y_no_redundant_roles -->
<table class="forms keigo-table" class:keigo-pair={table.type === 'pair'} role="table">
  {#if table.type === 'set'}
    <thead role="rowgroup">
      <tr role="row"><td role="cell"></td>{#each table.columns as column (column.plain.id)}<th scope="col" role="columnheader" lang="ja">{headwordOf(column.plain.forms)}</th>{/each}</tr>
    </thead>
    <tbody role="rowgroup">
      <tr class="keigo-plain" role="row">
        <th scope="row" role="rowheader">{words.plain}</th>
        {#each table.columns as column (column.plain.id)}<td role="cell"><span lang="ja">{@render word(column.plain)}</span></td>{/each}
      </tr>
      {#each table.kinds as kind (kind)}
        <tr role="row">
          <th scope="row" role="rowheader">{words.kinds[kind].name}<small>{words.kinds[kind].use}</small></th>
          {#each table.columns as column (column.plain.id)}
            {@const cell = column.cells[kind]}
            <!-- Its plain word named over it on a phone, in Japanese: hidden from screen readers, which have the column head. -->
            <td role="cell">{#if labelled}<span class="keigo-column" lang="ja" aria-hidden="true">{headwordOf(column.plain.forms)}</span>{/if}{#if cell}{@render cellWords(cell, column.plain.current ? null : column.plain.id)}{:else}<span aria-hidden="true">-</span><span class="visually-hidden">{words.none}</span>{/if}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  {:else}
    <tbody role="rowgroup">
      <tr role="row"><th scope="row" role="rowheader">{words.own}</th><td role="cell">{@render cellWords(table.own, null)}</td></tr>
      <tr role="row"><th scope="row" role="rowheader">{words.others}</th><td role="cell">{@render cellWords(table.others, null)}</td></tr>
    </tbody>
  {/if}
</table>
