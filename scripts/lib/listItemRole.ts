/**
 * `display: contents` on an <li> drops its listitem role in WebKit (VoiceOver) and older Chromium:
 * a screen reader announces a list with no items, and the links in it lose the group they belong
 * to. A row laid out on its list's grid is a subgrid instead (`grid grid-cols-subgrid col-span-N`).
 * Matches an <li> opening tag on one line whose class (TSX `className` or Svelte `class`) holds
 * `contents`, with or without a breakpoint prefix (`sm:contents`).
 */
const LIST_ITEM_CONTENTS = /<li\b[^>]*\bclass(?:Name)?=[^>]*(?<![\w-])contents(?![\w-])/;

export function listItemDropsRole(line: string): boolean {
    return LIST_ITEM_CONTENTS.test(line);
}
