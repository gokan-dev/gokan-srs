import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Locale } from '../lib/locale';
import type { VocabJlptPageProps } from '../lib/pageProps';
import Localized from '../test/Localized.svelte';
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
