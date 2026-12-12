/**
 * Where something sticky under the header sticks (a detail page's tab row, the kanji grid's
 * toolbar): under the header from `md`, where it sticks and is `h-16`, at the top below it, where
 * it scrolls away.
 */
export const BELOW_HEADER = 'top-0 md:top-16';

/**
 * The header's frame. From `md`, where it is one row, it stays at the top of the viewport (above
 * the content, under popovers and sheets, which are `z-50`); below `md` it scrolls away, since the
 * bottom tab bar reaches every section from anywhere. A session's header does not stick.
 */
export function headerClass(focusMode: boolean): string {
    return `w-full border-b border-divider bg-background${focusMode ? '' : ' md:sticky md:top-0 md:z-30'}`;
}
