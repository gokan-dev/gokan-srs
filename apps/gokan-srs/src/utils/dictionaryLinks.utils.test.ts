import { describe, expect, it } from 'vitest';
import { FREQUENCY_TIERS, KANJI_ORDERS } from '@gokan/dataset-schema';
import { commonWordsSummary, DICTIONARY_LINK_EVENT, dictionaryLinkEvent, dictionaryPaths, jlptListLinks, kanjiOrderLinks, welcomeListLinks } from './dictionaryLinks.utils';

describe('dictionaryLinks', () => {
    it('builds paths under the dictionary, an order in kebab case', () => {
        expect(dictionaryPaths.home()).toBe('/dictionary/');
        expect(dictionaryPaths.kanjiOrder('kanjiInContext')).toBe('/dictionary/kanji/orders/kanji-in-context/');
        expect(dictionaryPaths.vocabJlpt(5)).toBe('/dictionary/vocab/jlpt-n5/');
        expect(dictionaryPaths.kanjiJlpt(1)).toBe('/dictionary/kanji/jlpt-n1/');
        expect(dictionaryPaths.grammarJlpt(3)).toBe('/dictionary/grammar/jlpt-n3/');
        expect(dictionaryPaths.vocabCommon()).toBe('/dictionary/vocab/common/');
    });

    it('links every kanji order, in the picker order, by its search name', () => {
        const links = kanjiOrderLinks();
        expect(links.map(link => link.href)).toEqual(KANJI_ORDERS.map(order => dictionaryPaths.kanjiOrder(order.id)));
        expect(links.find(link => link.href.endsWith('/rtk-legacy/'))?.label).toBe('RTK 1st to 5th editions');
    });

    it('links each JLPT level, N5 first, to its words, kanji and grammar', () => {
        const levels = jlptListLinks();
        expect(levels.map(level => level.level)).toEqual([5, 4, 3, 2, 1]);
        expect(levels[0].links.map(link => link.label)).toEqual(['Words', 'Kanji', 'Grammar']);
        expect(levels[0].links.map(link => link.accessibleName)).toEqual(['JLPT N5 words', 'JLPT N5 kanji', 'JLPT N5 grammar']);
    });

    it('links each page once', () => {
        const hrefs = welcomeListLinks().map(link => link.href);
        expect(new Set(hrefs).size).toBe(hrefs.length);
    });

    it('names the most common words lists by the sizes the dictionary builds', () => {
        const summary = commonWordsSummary();
        expect(summary).toContain(`from the top ${FREQUENCY_TIERS[0].toLocaleString('en-US')} `);
        expect(summary).toContain(`to the top ${FREQUENCY_TIERS[FREQUENCY_TIERS.length - 1].toLocaleString('en-US')}.`);
        expect(summary).toBe('The words met most often, in lists from the top 1,000 to the top 10,000.');
    });

    it('counts a click under its placement', () => {
        expect(dictionaryLinkEvent('welcome-common')).toEqual({ 'data-umami-event': DICTIONARY_LINK_EVENT, 'data-umami-event-placement': 'welcome-common' });
    });
});
