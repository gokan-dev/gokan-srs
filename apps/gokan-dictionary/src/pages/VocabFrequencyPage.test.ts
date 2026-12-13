import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { FREQUENCY_TIER_RANGES } from '../lib/frequencyLists';
import type { Locale } from '../lib/locale';
import type { VocabCommonPageProps, VocabFrequencyPageProps, VocabIndexPageProps } from '../lib/pageProps';
import { localeUrls } from '../lib/urls';
import Localized from '../test/Localized.svelte';
import VocabCommonPage from './VocabCommonPage.svelte';
import VocabFrequencyPage from './VocabFrequencyPage.svelte';
import VocabIndexPage from './VocabIndexPage.svelte';

const urls = localeUrls('en');
const [first, second, third] = FREQUENCY_TIER_RANGES;

function props(overrides: Partial<VocabFrequencyPageProps> = {}): VocabFrequencyPageProps {
    return {
        tier: first,
        words: [{ id: '1157170', word: 'する', gloss: 'to do', jlpt: 5 }, { id: '1', word: '俺', reading: 'おれ', gloss: 'I, me' }],
        total: 771,
        page: 1,
        pageCount: 2,
        firstRow: 1,
        allTiers: [...FREQUENCY_TIER_RANGES],
        ...overrides,
    };
}

/** A page's markup, without Svelte's hydration comments. */
const html = <P extends object>(page: Component<P>, pageProps: P, locale: Locale = 'en') =>
    render(Localized<P>, { props: { locale, page, props: pageProps } }).body.replace(/<!--.*?-->/g, '');
const text = (markup: string) => markup.replace(/<[^>]+>/g, '');
/** The text of a page's intro paragraph. */
const intro = (markup: string) => text(/<div class="page-intro">.*?<p>(.*?)<\/p>/s.exec(markup)?.[1] ?? '');
const hrefsIn = (markup: string) => Array.from(markup.matchAll(/href="([^"]*)"/g), match => match[1]);

describe('VocabFrequencyPage', () => {
    it("ends a row's gloss with its JLPT level as a neutral chip, and gives a word with no level none", () => {
        const body = html(VocabFrequencyPage, props());
        expect(body).toContain(`<li><a href="${urls.vocabPath('1157170')}" lang="ja">する<span lang="en">to do <span class="chip">N5</span></span></a></li>`);
        expect(body).toContain(`<li><a href="${urls.vocabPath('1')}" lang="ja">俺<span>おれ</span><span lang="en">I, me</span></a></li>`);
    });

    it('says the ranks it holds and which words a page of a split list shows', () => {
        const body = text(html(VocabFrequencyPage, props({ page: 2, firstRow: 501 })));
        expect(body).toContain('1,000 most common Japanese words, page 2');
        expect(body).toContain('The words ranked 1 to 1,000 in how often they are met, most frequent first: 771 words.');
        expect(body).toContain('This page: words 501 to 502 of the list.');
        expect(text(html(VocabFrequencyPage, props({ page: 2, firstRow: 501 }), 'zh-hans'))).toContain('本页：表中第 501 至 502 个词。');
    });

    it("keeps one space between an English intro's sentences, and none after a Chinese one's 。", () => {
        const split = props({ tier: third, total: 2_265, page: 2, firstRow: 501 });
        expect(intro(html(VocabFrequencyPage, split))).toBe('The words ranked 2,001 to 5,000 in how often they are met, most frequent first: 2,265 words. The ones ranked before them are on Top 1,000 and Top 2,000. This page: words 501 to 502 of the list.');
        const zh = intro(html(VocabFrequencyPage, split, 'zh-hans'));
        expect(zh).toContain('。排在它们之前的词在');
        expect(zh).toContain('。本页：');
        expect(zh).not.toMatch(/。\s/);
    });

    it('names the lists before a later one, and links every other list at its foot', () => {
        const body = html(VocabFrequencyPage, props({ tier: third, total: 2_265, pageCount: 1 }));
        expect(text(body)).toContain('The ones ranked before them are on Top 1,000 and Top 2,000.');
        expect(body).toContain(`<a href="${urls.vocabFrequencyPath(first.top)}">Top 1,000</a> and <a href="${urls.vocabFrequencyPath(second.top)}">Top 2,000</a>`);
        const others = /<nav class="level-nav" aria-label="Other lists">(.*?)<\/nav>/.exec(body)?.[1] ?? '';
        expect(hrefsIn(others)).toEqual([1_000, 2_000, 10_000].map(top => urls.vocabFrequencyPath(top)));
    });

    it('links its hub from its breadcrumb', () => {
        expect(html(VocabFrequencyPage, props())).toContain(`<a href="${urls.vocabCommonPath()}">Most common words</a>`);
    });

    it("writes a Chinese page's words and links in Chinese", () => {
        const zh = localeUrls('zh-hans');
        const body = html(VocabFrequencyPage, props({ tier: second, pageCount: 1 }), 'zh-hans');
        expect(text(body)).toContain('最常用的 2,000 个日语单词');
        expect(body).toContain(`<a href="${zh.vocabFrequencyPath(first.top)}">前 1,000 词</a>`);
    });
});

describe('VocabCommonPage', () => {
    const hub: VocabCommonPageProps = { tiers: FREQUENCY_TIER_RANGES.map((tier, index) => ({ ...tier, count: 700 + index })) };

    it('links each list as a tile, with its words and ranks, and says where the ranking comes from', () => {
        const body = html(VocabCommonPage, hub);
        expect(hrefsIn(/<ul class="tiles[^"]*"[^>]*>(.*?)<\/ul>/.exec(body)?.[1] ?? '')).toEqual(FREQUENCY_TIER_RANGES.map(tier => urls.vocabFrequencyPath(tier.top)));
        expect(text(body)).toContain('701 words, ranked 1,001\u00a0to\u00a02,000');
        expect(body).toContain('<a href="https://jpdb.io">JPDB</a>');
    });
});

describe('VocabIndexPage', () => {
    const index: VocabIndexPageProps = { levels: [{ level: 5, count: 684 }], tiers: [{ ...first, count: 771 }], totalCount: 36_000 };

    it('heads the JLPT tiles and the frequency tiles, the latter linking the hub', () => {
        const body = html(VocabIndexPage, index);
        expect(body).toContain(`<div class="section-head"><h2>By frequency</h2><a href="${urls.vocabCommonPath()}">All lists of most common words</a></div>`);
        expect(body).toContain(`<a class="tile" href="${urls.vocabFrequencyPath(1_000)}"><span class="tile-title">Top 1,000</span>`);
        expect(text(body)).toContain('By JLPT level');
    });

    it('names the JLPT lists and the most common words lists in its intro, in every locale', () => {
        expect(text(html(VocabIndexPage, index))).toContain('Browse the JLPT lists or the most common words, or search for any word.');
        expect(text(html(VocabIndexPage, index, 'zh-hans'))).toContain('可以浏览 JLPT 词汇表或最常用词表，或直接搜索。');
    });
});
