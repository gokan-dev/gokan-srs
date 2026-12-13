/**
 * Where something sticky under the header sticks (a detail page's tab row, the kanji grid's
 * toolbar): under the header from `md`, where it sticks and is `--app-header-height` tall
 * (`index.css`: its `h-16` row and its 1px `border-b`, the height `scroll-padding-top` takes too),
 * at the top below it, where it scrolls away.
 */
export const BELOW_HEADER = 'top-0 md:top-(--app-header-height)';

/**
 * The header's frame. From `md`, where it is one row, it stays at the top of the viewport (above
 * the content, under popovers and sheets, which are `z-50`); below `md` it scrolls away, since the
 * bottom tab bar reaches every section from anywhere. A session's header does not stick.
 */
export function headerClass(focusMode: boolean): string {
    return `w-full border-b border-divider bg-background${focusMode ? '' : ' md:sticky md:top-0 md:z-30'}`;
}

/** The id of the app's `<main>` (`MAIN_CONTENT_PROPS`). */
export const MAIN_CONTENT_ID = 'main-content';

/**
 * The app's `<main>` (App.tsx), focusable from script only (`tabIndex={-1}`): where "Back to top"
 * (Pagination) moves focus, so the next Tab starts at the top of the page, not after the pager.
 * The tests that stand in for it build theirs from these, so they hold what App.tsx draws.
 */
export const MAIN_CONTENT_PROPS = { id: MAIN_CONTENT_ID, tabIndex: -1 } as const;
