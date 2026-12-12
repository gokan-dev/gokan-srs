import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Locale } from '../lib/locale';
import type { VocabJlptPageProps } from '../lib/pageProps';
import Localized from '../test/Localized.svelte';
import { BACK_TO_TOP_MARK, backToTopHtml, withBackToTop } from '../lib/backToTop';
import { withoutBasePath } from '../lib/basePath';
import { stripHydrationMarkers } from '../lib/documentShell';
import { messagesFor } from '../lib/messages';
import { localeUrls } from '../lib/urls';
import VocabJlptPage from './VocabJlptPage.svelte';

const props: VocabJlptPageProps = {
    level: 3,
    words: [{ id: '1', word: '俺', reading: 'おれ', gloss: 'I, me' }],
    total: 1_200,
    page: 2,
    pageCount: 3,
    firstRank: 501,
    allLevels: [5, 4, 3, 2, 1],
};

/** The text of the page's intro paragraph. */
const intro = (locale: Locale) => {
    const body = render(Localized<VocabJlptPageProps>, { props: { locale, page: VocabJlptPage, props } }).body.replace(/<!--.*?-->/g, '');
    return (/<div class="page-intro">.*?<p>(.*?)<\/p>/s.exec(body)?.[1] ?? '').replace(/<[^>]+>/g, '');
};

describe('VocabJlptPage', () => {
    it("keeps one space between an English intro's sentences, and none after a Chinese one's 。", () => {
        expect(intro('en')).toBe('1,200 words, most frequent first. Words 501 to 501.');
        expect(intro('zh-hans')).toBe('1,200 个词，按使用频率排列。第 501 至 501 个词。');
    });
});

describe('VocabJlptPage, its end', () => {
    // The page as the server hook gets it: rendered through PageLayout, then the rule applied.
    const rendered = (locale: Locale, pageProps: VocabJlptPageProps) => stripHydrationMarkers(render(Localized<VocabJlptPageProps>, { props: { locale, page: VocabJlptPage, props: pageProps } }).body);
    // The path the hook reads, without the base path (localeUrls adds the locale's segment).
    const path = (locale: Locale, page: number) => withoutBasePath(localeUrls(locale).vocabJlptPath(3, page));

    it('PageLayout marks where the content ends, the link\'s place', () => {
        expect(rendered('en', props)).toContain(BACK_TO_TOP_MARK);
    });

    it('a paged list ends with "Back to top" after everything it lists, in its locale\'s words', () => {
        for (const locale of ['en', 'zh-hans'] as const) {
            const html = withBackToTop(rendered(locale, props), path(locale, 2), messagesFor(locale).chrome.backToTop);
            const link = backToTopHtml(messagesFor(locale).chrome.backToTop);
            expect(html).toContain(`${link}</div></main>`);
            expect(html.indexOf(link)).toBeGreaterThan(html.indexOf('class="pager"'));
        }
    });

    it('a one-page list of a few words has no link', () => {
        const short = { ...props, total: 1, page: 1, pageCount: 1 };
        expect(path('en', 1)).toBe('/vocab/jlpt-n3/');
        expect(withBackToTop(rendered('en', short), path('en', 1), 'Back to top')).not.toContain('back-to-top');
    });
});
