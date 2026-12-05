import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { KanjiLevelRow } from '../lib/kanjiLevels';
import type { KanjiJlptPageProps } from '../lib/pageProps';
import { localeUrls } from '../lib/urls';
import Localized from '../test/Localized.svelte';
import KanjiJlptPage from './KanjiJlptPage.svelte';

const urls = localeUrls('en');

const row = (character: string, overrides: Partial<KanjiLevelRow> = {}): KanjiLevelRow => ({
    character,
    meanings: ['day', 'sun'],
    on: ['ニチ', 'ジツ'],
    kun: ['ひ', 'か'],
    words: [{ id: '1', word: '日本', reading: 'にほん', gloss: 'Japan' }, { id: '2', word: '今日', reading: 'きょう', gloss: 'today' }],
    books: [{ order: 'kklc', label: 'KKLC', position: 13, range: { first: 1, last: 100 } }, { order: 'rtk', label: 'RTK', position: 112, range: { first: 101, last: 200 } }],
    ...overrides,
});

function props(overrides: Partial<KanjiJlptPageProps> = {}): KanjiJlptPageProps {
    return { level: 5, rows: [row('日'), row('一', { words: [], books: [], kun: [] })], total: 79, page: 1, pageCount: 1, first: 1, last: 79, allLevels: [5, 4, 3, 2, 1], ...overrides };
}

/** The page's markup, without Svelte's hydration comments. */
const html = (page: KanjiJlptPageProps) => render(Localized<KanjiJlptPageProps>, { props: { locale: 'en', page: KanjiJlptPage, props: page } }).body.replace(/<!--.*?-->/g, '');
const text = (markup: string) => markup.replace(/<[^>]+>/g, '');

describe('KanjiJlptPage', () => {
    it("links each glyph to its kanji's page, marked Japanese", () => {
        expect(html(props())).toContain(`<a class="kanji-row-glyph" href="${urls.kanjiPath('日')}" lang="ja">日</a>`);
    });

    it('shows each reading whole, the readings marked Japanese', () => {
        const body = html(props());
        expect(body).toContain('<dt>On</dt><dd lang="ja"><span class="kanji-reading" data-kanji-reading="">ニチ、</span><wbr/><span class="kanji-reading" data-kanji-reading="">ジツ</span></dd>');
    });

    it("lists a row's words as every word list, the gloss marked English, and its book steps to their range page, saying where a step leads", () => {
        const body = html(props());
        expect(body).toContain(`<ul class="entry-list entry-list--stacked"><li><a href="${urls.vocabPath('1')}" lang="ja">日本<span>にほん</span><span lang="en">Japan</span></a></li>`);
        expect(body).toContain(`<a href="${urls.kanjiStepPath('kklc', { first: 1, last: 100 }, 13)}">KKLC 13<span class="visually-hidden">: the words you can read at this step</span></a>`);
    });

    it('draws no empty words list, books line or Kun reading for a row with none', () => {
        const second = /<li><a class="kanji-row-glyph"[^>]*>一<\/a>.*?<\/li><\/ul>/.exec(html(props()))?.[0] ?? '';
        expect(second).toContain('kanji-row-meaning');
        expect(second).not.toContain('kanji-row-words');
        expect(second).not.toContain('kanji-row-books');
        expect(html(props()).match(/<dt>Kun<\/dt>/g)).toHaveLength(1);
    });

    it('says which kanji a later page holds, and links the other levels and the same level\'s vocabulary and grammar', () => {
        const body = html(props({ level: 1, page: 2, pageCount: 3, first: 501, last: 1000, total: 1232 }));
        expect(text(body)).toContain('1,232 kanji, most common first');
        expect(text(body)).toContain('Kanji 501 to 1,000.');
        const otherLevels = /<nav class="level-nav" aria-label="Other kanji levels">(.*?)<\/nav>/.exec(body)?.[1] ?? '';
        expect(Array.from(otherLevels.matchAll(/href="([^"]*)"/g), match => match[1])).toEqual([5, 4, 3, 2].map(level => urls.kanjiJlptPath(level)));
        expect(body).toContain(`href="${urls.vocabJlptPath(1)}"`);
        expect(body).toContain(`href="${urls.grammarJlptPath(1)}"`);
        expect(body).toContain(`href="${urls.kanjiJlptPath(1, 3)}"`);
    });
});
