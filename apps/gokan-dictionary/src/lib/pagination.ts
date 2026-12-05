// Splitting a long list into numbered pages: the JLPT word, kanji and grammar lists, the most common words lists, so no list
// page is too heavy to load on a phone.

/** Words on one JLPT list page. */
export const JLPT_PAGE_SIZE = 500;

/** Words on one most common words list page (#297): as many as a JLPT list's, as the approved mockups drew them. */
export const FREQUENCY_PAGE_SIZE = 500;

/**
 * Kanji on one JLPT kanji list page (#294): as many as a word list's, as the approved mockups drew
 * them, so only N1's 1,232 kanji run past one page.
 */
export const KANJI_JLPT_PAGE_SIZE = 500;

/**
 * Grammar points on one JLPT grammar list page (#293): each row carries an example sentence, so
 * far fewer than a word list's. Three pages for N3's points, as the approved mockups drew them.
 */
export const GRAMMAR_JLPT_PAGE_SIZE = 60;

/** `items` in consecutive pages of `size`; one empty page for an empty list. */
export function paginate<T>(items: T[], size: number): T[][] {
    if (items.length === 0) return [[]];
    const pages: T[][] = [];
    for (let start = 0; start < items.length; start += size) pages.push(items.slice(start, start + size));
    return pages;
}
