// "Back to top" at the end of a long page (#328). From 43rem ($bp-header-row) the header stays in
// view, but on a phone it scrolls away, so a long page ends with a plain link back up: no script,
// the same on every width. Which pages are long is a rule over the rendered page, not a list of page types: a list
// page (one the budgets count to its first screen, FIRST_SCREEN_ROWS) whose list is paged or runs
// past its first screen's rows. PageLayout marks where the link goes; the server hook (documentOf)
// puts the link there on a long page and drops the mark on every other.

import { FIRST_SCREEN_ROWS, firstScreenBudgetOf } from './budgets';
import { escapeHtml } from './documentShell';

/** Where PageLayout ends a page's content, as it renders: the link's place, on a long page. */
export const BACK_TO_TOP_MARK = '<div data-back-to-top=""></div>';

/** The page's `<main>`, where its list is. */
function mainOf(bodyHtml: string): string {
    const start = bodyHtml.indexOf('<main');
    if (start < 0) return '';
    const end = bodyHtml.indexOf('</main>', start);
    return bodyHtml.slice(start, end < 0 ? undefined : end);
}

/**
 * Whether a page, at `pagePath` (without the base path, with its locale), is long: a list page whose
 * list is paged (its pager) or has more rows (`<li>` in `<main>`, what the budgets count) than its
 * first screen holds.
 */
export function isLongPage(bodyHtml: string, pagePath: string): boolean {
    const budget = firstScreenBudgetOf(pagePath);
    if (budget === null) return false;
    const main = mainOf(bodyHtml);
    if (/<nav class="pager"/.test(main)) return true;
    return (main.match(/<li[\s>]/g)?.length ?? 0) > FIRST_SCREEN_ROWS[budget];
}

/**
 * The link, in the page's words. `#top` scrolls to the document's top with no element named so. In
 * a `<div>`: a link alone on its line is underlined on hover only, not as running text's `p a`.
 */
export function backToTopHtml(label: string): string {
    return `<div class="back-to-top"><a href="#top">${escapeHtml(label)}</a></div>`;
}

/** The page with its mark replaced: by the link on a long page, by nothing on any other. */
export function withBackToTop(bodyHtml: string, pagePath: string, label: string): string {
    if (!bodyHtml.includes(BACK_TO_TOP_MARK)) return bodyHtml;
    return bodyHtml.replace(BACK_TO_TOP_MARK, isLongPage(bodyHtml, pagePath) ? backToTopHtml(label) : '');
}
