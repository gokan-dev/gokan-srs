import { describe, it, expect } from 'vitest';
import { computeUncoveredKanji, coverageCandidates, pickKanjiCoverage, type FrequencyIndex } from '@gokan/dataset-schema';
import { deckRange, deckSize, recommendedDeck, RECOMMENDED_DECK, type DeckStep } from './recommendedDeck';

// A book of five kanji and its words, in frequency order ([id, kanji, learned in kana]).
const BOOK = ['日', '本', '人', '月', '海'];
const WORDS: [string, string, boolean?][] = [
    ['kono', '', true],
    ['hito', '人'],
    ['nihon', '日本'],
    ['nihonjin', '日本人'],
    ['hi', '日'],
    ['tsuki', '月'],
    ['getsuyoubi', '月曜日'],
    ['hon', '本'],
    ['honjitsu', '本日'],
    ['mainichi', '毎日'],
    ['tsukihi', '月日'],
    ['nichi', '日'],
    ['kotoshi', '今年'],
    ['hitobito', '人人'],
    ['amari', '余', true],
];
const FREQUENCY: FrequencyIndex = WORDS.map(([id, kanji, usuallyKana]) => ({ id, containedKanji: [...kanji], ...(usuallyKana ? { usuallyKana } : {}) }));
const kanjiOf = new Map(FREQUENCY.map(entry => [entry.id, entry.containedKanji]));
const ids = (deck: readonly DeckStep[]) => deck.flatMap(step => step.wordIds);

describe('recommendedDeck', () => {
    const deck = recommendedDeck(FREQUENCY, BOOK);

    it('takes one batch per step, each the pick of the app\'s order against the deck so far', () => {
        expect(deck.map(step => step.step)).toEqual([1, 2, 3, 4, 5]);
        const inDeck = new Set<string>();
        for (const { step, wordIds } of deck) {
            const known = new Set(BOOK.slice(0, step));
            const ranked = FREQUENCY.map((entry, rank) => [entry.id, rank] as const);
            const learnable = (id: string) => !FREQUENCY.find(entry => entry.id === id)?.usuallyKana && (kanjiOf.get(id) ?? []).every(kanji => known.has(kanji));
            const expected = pickKanjiCoverage(
                coverageCandidates(ranked, kanjiOf, inDeck, learnable),
                computeUncoveredKanji(inDeck, known, kanjiOf, RECOMMENDED_DECK.coverageTarget),
                RECOMMENDED_DECK.batchSize,
            );
            expect(wordIds).toEqual(expected);
            for (const id of wordIds) inDeck.add(id);
        }
    });

    it('fills a whole batch whenever enough words can be read, and stops at the words there are', () => {
        // 日 makes two words readable, 月 two, 海 none: the book has nothing left to give.
        expect(deck.map(step => step.wordIds.length)).toEqual([2, 3, 3, 2, 0]);
    });

    it("brings in each new kanji's most common readable word at its step", () => {
        expect(deck[0].wordIds).toContain('hi');
        expect(deck[1].wordIds).toContain('nihon');
        expect(deck[2].wordIds).toContain('hito');
        expect(deck[3].wordIds).toContain('tsuki');
    });

    it('gives each word once, never one learned in kana, nor one with a kanji the book does not teach', () => {
        const all = ids(deck);
        expect(new Set(all).size).toBe(all.length);
        expect(all).not.toContain('kono');
        expect(all).not.toContain('amari');
        expect(all).not.toContain('mainichi');
        expect(all).not.toContain('getsuyoubi');
    });

    it('takes its batch size and coverage target as parameters', () => {
        const small = recommendedDeck(FREQUENCY, BOOK, { coverageTarget: 1, batchSize: 1 });
        // One word a step: each new kanji's own, then, with 海 bringing none, the most common word left.
        expect(ids(small)).toEqual(['hi', 'nihon', 'hito', 'tsuki', 'nihonjin']);
    });
});

describe('deckRange', () => {
    it("is a range's steps of the whole deck, so consecutive ranges never give a word twice", () => {
        const deck = recommendedDeck(FREQUENCY, BOOK);
        const first = deckRange(deck, { first: 1, last: 2 });
        const second = deckRange(deck, { first: 3, last: 5 });
        expect(first).toEqual(deck.slice(0, 2));
        expect([...ids(first), ...ids(second)]).toEqual(ids(deck));
        expect(deckSize(first) + deckSize(second)).toBe(deckSize(deck));
    });
});
