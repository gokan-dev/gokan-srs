/**
 * Where something sticky under the header sticks (a detail page's tab row, the kanji grid's
 * toolbar): under the header from `md`, where it sticks and is 65px tall (its `h-16` row and its
 * 1px `border-b`), at the top below it, where it scrolls away. `index.css`'s `scroll-padding-top`
 * is the same height.
 */
export const BELOW_HEADER = 'top-0 md:top-[calc(4rem+1px)]';

/**
 * The header's frame. From `md`, where it is one row, it stays at the top of the viewport (above
 * the content, under popovers and sheets, which are `z-50`); below `md` it scrolls away, since the
 * bottom tab bar reaches every section from anywhere. A session's header does not stick.
 */
export function headerClass(focusMode: boolean): string {
    return `w-full border-b border-divider bg-background${focusMode ? '' : ' md:sticky md:top-0 md:z-30'}`;
}
