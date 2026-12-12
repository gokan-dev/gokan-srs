import { render } from 'svelte/server';
import { kanjiOrder } from '@gokan/dataset-schema';
import { describe, expect, it } from 'vitest';
import type { KanjiOrderPageProps, KanjiRangePageProps } from '../lib/pageProps';
import { localeUrls } from '../lib/urls';
import { appLinkPlacements } from '../test/fixtures';
import Localized from '../test/Localized.svelte';
import KanjiOrderPage from './KanjiOrderPage.svelte';
import KanjiRangePage from './KanjiRangePage.svelte';

const urls = localeUrls('en');
const kklc = kanjiOrder('kklc');
const steps = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, index) => ({ step: first + index, character: '日', wordIds: [] }));

const orderProps: KanjiOrderPageProps = {
    order: kklc,
    ranges: [{ first: 1, last: 100, steps: steps(1, 100), wordCount: 1990 }, { first: 101, last: 200, steps: steps(101, 200), wordCount: 2400 }],
    kanjiCount: 200,
    wordCount: 4390,
    deckWordCount: 600,
};
const rangeProps = (first: number, last: number): KanjiRangePageProps => ({
    order: kklc,
    range: { first, last },
    steps: [],
    wordCount: 1990,
    deckWordCount: 300,
    ranges: [{ first: 1, last: 100 }, { first: 101, last: 200 }],
});

/** The page's markup, without Svelte's hydration comments, and its text. */
const orderHtml = () => render(Localized<KanjiOrderPageProps>, { props: { locale: 'en', page: KanjiOrderPage, props: orderProps } }).body.replace(/<!--.*?-->/g, '');
const rangeHtml = (page: KanjiRangePageProps) => render(Localized<KanjiRangePageProps>, { props: { locale: 'en', page: KanjiRangePage, props: page } }).body.replace(/<!--.*?-->/g, '');
const text = (markup: string) => markup.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const downloads = (markup: string) => Array.from(markup.matchAll(/<p class="list-download"><a href="([^"]+)"/g), match => match[1]);

describe('Study this order (#321)', () => {
    it("offers the app and Anki as two cards on an order's page, the recommended deck first", () => {
        const body = orderHtml();
        expect(body.match(/class="study-way[ "]/g)).toHaveLength(2);
        expect(appLinkPlacements(body)).toEqual(['order', 'footer']);
        expect(downloads(body)).toEqual([`${urls.kanjiOrderPath('kklc')}gokan-kklc-recommended-vocabulary.txt`, `${urls.kanjiOrderPath('kklc')}gokan-kklc-vocabulary.txt`]);
        const words = text(body);
        expect(words).toContain('Recommended deck 600 words, in the order Gokan teaches them');
        expect(words).toContain('Every word 4,390 words, step by step, also for a spreadsheet');
        expect(words).toContain("the deck assumes you learn the kanji at the book's pace. Words usually written in kana (この, ここ) are not in the deck");
        expect(words).toContain('Start with this order');
    });

    it("gives a range its steps of the deck, says the next range's file continues it, and leaves the pace advice to the order's page", () => {
        const body = rangeHtml(rangeProps(1, 100));
        expect(downloads(body)).toEqual([`${urls.kanjiRangePath('kklc', { first: 1, last: 100 })}gokan-kklc-1-100-recommended-vocabulary.txt`, `${urls.kanjiRangePath('kklc', { first: 1, last: 100 })}gokan-kklc-1-100-vocabulary.txt`]);
        const words = text(body);
        expect(words).toContain('Steps 1 to 100 as a fixed deck. The file for steps 101 to 200 continues it, with no word twice.');
        expect(words).toContain('Recommended deck 300 words');
        expect(words).not.toContain("book's pace");
        expect(words).toContain('Start after step 100');
        expect(text(rangeHtml(rangeProps(101, 200)))).toContain('Steps 101 to 200 as a fixed deck. Recommended deck');
    });
});
