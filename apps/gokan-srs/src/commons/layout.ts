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
