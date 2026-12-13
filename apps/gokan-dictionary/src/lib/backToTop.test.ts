import { describe, expect, it } from 'vitest';
import { BACK_TO_TOP_MARK, backToTopHtml, isLongPage, withBackToTop } from './backToTop';
import { FIRST_SCREEN_ROWS } from './budgets';
import { messagesFor } from './messages';

const rows = (count: number) => `<ul>${'<li><a href="/vocab/1/">日</a></li>'.repeat(count)}</ul>`;
const pager = '<nav class="pager" aria-label="Pages"><a href="/vocab/jlpt-n5/">1</a><a href="/vocab/jlpt-n5/2/">2</a></nav>';
const page = (main: string) => `<header class="site-header"><ul><li>header</li></ul></header><main id="content"><div class="container">${main}${BACK_TO_TOP_MARK}</div></main><footer><ul><li>footer</li></ul></footer>`;

describe('isLongPage', () => {
    it('a list page whose list is paged is long, however few rows this page has', () => {
        expect(isLongPage(page(rows(2) + pager), '/vocab/jlpt-n5/2/')).toBe(true);
    });

    it('a list page is long once its rows run past its first screen (FIRST_SCREEN_ROWS), not before', () => {
        const screen = FIRST_SCREEN_ROWS.kanjiOrderPage;
        expect(isLongPage(page(rows(screen)), '/kanji/orders/kklc/1-100/')).toBe(false);
        expect(isLongPage(page(rows(screen + 1)), '/kanji/orders/kklc/1-100/')).toBe(true);
    });

    it('counts the rows in <main> only: the header and footer are not the list', () => {
        const screen = FIRST_SCREEN_ROWS.grammarJlptPage;
        expect(isLongPage(page(rows(screen)), '/grammar/jlpt-n3/')).toBe(false);
    });

    it('holds a page in another locale to its English counterpart\'s rule', () => {
        expect(isLongPage(page(rows(2) + pager), '/zh-hans/kanji/jlpt-n1/')).toBe(true);
    });

    it('a page with no list budget (a word, a kanji, the home page) is never long by this rule', () => {
        expect(isLongPage(page(rows(500) + pager), '/vocab/1/')).toBe(false);
        expect(isLongPage(page(rows(500)), '/')).toBe(false);
    });
});

describe('backToTopHtml', () => {
    it('is a link alone on its line, so not in a <p>: running text\'s `p a` underline is not for it (DESIGN_SYSTEM section 2)', () => {
        const html = backToTopHtml('Back to top');
        expect(html).toMatch(/<a href="#top">Back to top<\/a>/);
        expect(html).not.toMatch(/<p[\s>]/);
    });
});

describe('withBackToTop', () => {
    it('ends a long page with the link in its locale\'s words, where PageLayout marked', () => {
        const html = withBackToTop(page(rows(1) + pager), '/vocab/jlpt-n5/', messagesFor('en').chrome.backToTop);
        expect(html).not.toContain(BACK_TO_TOP_MARK);
        expect(html).toContain(`${pager}<div class="back-to-top"><a href="#top">Back to top</a></div></div></main>`);
        const chinese = withBackToTop(page(rows(1) + pager), '/zh-hans/vocab/jlpt-n5/', messagesFor('zh-hans').chrome.backToTop);
        expect(chinese).toContain(backToTopHtml(messagesFor('zh-hans').chrome.backToTop));
    });

    it('drops the mark from every other page, which grows by nothing', () => {
        const short = page(rows(1));
        expect(withBackToTop(short, '/vocab/jlpt-n5/', 'Back to top')).toBe(short.replace(BACK_TO_TOP_MARK, ''));
        expect(withBackToTop(page(rows(50)), '/vocab/1/', 'Back to top')).not.toContain('back-to-top');
    });

    it('leaves a page without the mark (not drawn by PageLayout) as it is', () => {
        expect(withBackToTop('<main>x</main>', '/vocab/jlpt-n5/', 'Back to top')).toBe('<main>x</main>');
    });
});
