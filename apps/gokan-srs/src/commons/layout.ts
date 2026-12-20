/**
 * The frames and heading classes the public pages render with, apart from their components so
 * the build's static copy of each page's <h1> (`publicPageHtml`, utils/seo.utils.ts, loaded by
 * vite.config.ts without React) draws it where and as the page then does.
 */

/**
 * The page's inline padding, set once as `--page-inset` so a child that bleeds to the page's
 * edges (a word page's sticky tab row, its scrolling tablist) undoes exactly this padding: change
 * it here and they follow, with no gutter and no sideways scroll.
 */
export const PAGE_INSET = '[--page-inset:1rem] md:[--page-inset:1.5rem] px-(--page-inset)';

/** Pulls an element out over the page's padding (`PAGE_INSET`) to its edges. */
export const PAGE_BLEED = '-mx-(--page-inset)';

/** Puts the page's padding back inside a bled element (and its scroll padding), so its content lines up with the page's. */
export const PAGE_BLEED_INSET = 'px-(--page-inset) scroll-px-(--page-inset)';

/** The one page frame's width, inline padding and top padding (`components/Page.tsx`). */
export function pageFrame(width: 'narrow' | 'wide'): string {
    const maxWidth = width === 'wide' ? 'max-w-5xl' : 'max-w-3xl';
    return `w-full ${maxWidth} mx-auto ${PAGE_INSET} pt-6 md:pt-8`;
}

/** A page's title (`components/PageHeader.tsx`). */
export const PAGE_TITLE = 'type-page-title';

/** The welcome page's content column: 1120px, a 20px gutter on phones and 40px from `sm`. */
export const WELCOME_COLUMN = 'mx-auto w-full max-w-[1120px] px-5 sm:px-10';

/** The space above the welcome hero, under the welcome header. */
export const HERO_TOP = 'pt-6 sm:pt-10 lg:pt-16';

/** The welcome hero's <h1>. */
export const HERO_HEADING = 'type-hero max-w-[13em] mb-6';

/**
 * The welcome header's height: its brand's 33px line (22px type, the body's 1.5 line height) with
 * 20px above and below on phones, 28px from `sm`. Written once, as `--welcome-header`, and read
 * two ways: the header renders at it as a minimum (`WELCOME_HEADER_MIN_HEIGHT`), so it still grows
 * with text-only scaling, and the static copy of the hero's heading reserves it exactly
 * (`WELCOME_HEADER_HEIGHT`, `publicPageHtml`) to start where the rendered page draws it.
 */
const WELCOME_HEADER_SIZE = '[--welcome-header:73px] sm:[--welcome-header:89px]';
export const WELCOME_HEADER_HEIGHT = `${WELCOME_HEADER_SIZE} h-(--welcome-header)`;
export const WELCOME_HEADER_MIN_HEIGHT = `${WELCOME_HEADER_SIZE} min-h-(--welcome-header)`;

/** The app header's row (`components/nav/AppHeader.tsx`), above its 1px bottom border. */
export const APP_HEADER_ROW = 'h-14 md:h-16';

/**
 * The app header's whole height, its row and its 1px border (what `--app-header-height` in
 * index.css is from `md`), as an empty box: what the static About heading reserves above itself.
 */
export const APP_HEADER_SPACE = `${APP_HEADER_ROW} box-content border-b border-transparent`;

/**
 * Back's row (`components/BackLink.tsx`): one 20px line of `text-sm` and the 8px under it, written
 * once as `--back-row`. Back renders at it as a minimum (`BACK_ROW_MIN`), so a scaled-up line
 * grows its row instead of running into the heading under it; the static About heading reserves
 * it exactly (`BACK_ROW`).
 */
const BACK_ROW_SIZE = '[--back-row:1.25rem] mb-2';
export const BACK_ROW = `${BACK_ROW_SIZE} h-(--back-row)`;
export const BACK_ROW_MIN = `${BACK_ROW_SIZE} min-h-(--back-row)`;
