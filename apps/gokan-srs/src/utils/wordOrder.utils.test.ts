import { describe, it, expect } from 'vitest';
import { buildWordOrderContext, isLearnableNow, kanjiCoverageScoresFor, sortWords } from './wordOrder.utils';
import type { LearnerOrder } from './wordOrder.utils';
import { coverageReadable, type MediaWordCount, type VocabIndexEntry } from '@gokan/dataset-schema';

// Frequency order: a (most frequent), b, c, d.
const context = buildWordOrderContext(
    [
        { id: 'a', containedKanji: ['日'] },
        { id: 'b', containedKanji: ['月'] },
        { id: 'c', containedKanji: ['日', '本'] },
        { id: 'd', containedKanji: ['火'] },
    ],
    { 5: [{ id: 'c', containedKanji: [] }], 3: [{ id: 'a', containedKanji: [] }] },
    { 1: ['d'], 2: ['b'], 3: ['a', 'c'] }
);

function learner(overrides: Partial<LearnerOrder> = {}): LearnerOrder {
    return {
        order: 'frequency',
        knownKanji: new Set(['日', '月', '本', '火']),
        kanjiStep: 100,
        ignoreKnownKanji: false,
        coverageScores: new Map(),
        ...overrides,
    };
}

// Most used here: d (9), c (5), b (2), a (1).
const words: MediaWordCount[] = [['a', 1], ['b', 2], ['c', 5], ['d', 9]];
const ids = (list: MediaWordCount[]) => list.map(([id]) => id);

describe('sortWords', () => {
    it('orders by use in the episode', () => {
        expect(ids(sortWords(words, 'occurrences', context, learner()))).toEqual(['d', 'c', 'b', 'a']);
    });

    it('orders by general frequency', () => {
        expect(ids(sortWords(words, 'frequency', context, learner()))).toEqual(['a', 'b', 'c', 'd']);
    });

    it('orders by JLPT level, N5 first, words without a level last', () => {
        expect(ids(sortWords(words, 'jlpt', context, learner()))).toEqual(['c', 'a', 'b', 'd']);
    });

    it('orders by KKLC step, frequency within a step', () => {
        expect(ids(sortWords(words, 'kklc', context, learner()))).toEqual(['d', 'b', 'a', 'c']);
    });

    it('falls back to use in the episode while the indexes are loading', () => {
        expect(ids(sortWords(words, 'frequency', null, null))).toEqual(['d', 'c', 'b', 'a']);
    });

    describe("the learner's own order", () => {
        it('follows their learning order', () => {
            expect(ids(sortWords(words, 'yours', context, learner({ order: 'jlpt' })))).toEqual(['c', 'a', 'b', 'd']);
            expect(ids(sortWords(words, 'yours', context, learner({ order: 'kklc' })))).toEqual(['d', 'b', 'a', 'c']);
        });

        it('puts words whose kanji they know first', () => {
            const sorted = sortWords(words, 'yours', context, learner({ knownKanji: new Set(['月', '火']) }));
            expect(ids(sorted)).toEqual(['b', 'd', 'a', 'c']);
        });

        it('does not hold back unknown kanji when they turned that requirement off', () => {
            const sorted = sortWords(words, 'yours', context, learner({ knownKanji: new Set(), ignoreKnownKanji: true }));
            expect(ids(sorted)).toEqual(['a', 'b', 'c', 'd']);
        });

        it('favours words covering under-covered kanji under the kanji coverage order', () => {
            // a, b and c are in the queue: only 火 is left uncovered.
            const order = learner({ order: 'kanji_coverage' });
            const coverageScores = kanjiCoverageScoresFor(new Set(['a', 'b', 'c']), context, order, 1);
            expect(ids(sortWords(words, 'yours', context, { ...order, coverageScores }))[0]).toBe('d');
        });

        it('is frequency under the kanji coverage order with every kanji covered', () => {
            const order = learner({ order: 'kanji_coverage' });
            const coverageScores = kanjiCoverageScoresFor(new Set(['a', 'b', 'c', 'd']), context, order, 1);
            expect(ids(sortWords(words, 'yours', context, { ...order, coverageScores }))).toEqual(['a', 'b', 'c', 'd']);
        });
    });
});

describe('isLearnableNow', () => {
    it('is gated by step under the KKLC order', () => {
        expect(isLearnableNow('a', context, learner({ order: 'kklc', kanjiStep: 2 }))).toBe(false);
        expect(isLearnableNow('b', context, learner({ order: 'kklc', kanjiStep: 2 }))).toBe(true);
    });

    it('needs every kanji known otherwise, and an unindexed word is not learnable', () => {
        expect(isLearnableNow('c', context, learner({ knownKanji: new Set(['日']) }))).toBe(false);
        expect(isLearnableNow('a', context, learner({ knownKanji: new Set(['日']) }))).toBe(true);
        expect(isLearnableNow('zzz', context, learner())).toBe(false);
    });

    it('lets a word learned in kana through without kanji, except in the kanji-driven orders', () => {
        const withKana = buildWordOrderContext([{ id: 'kono', containedKanji: [], usuallyKana: true }], {}, {});
        expect(isLearnableNow('kono', withKana, learner({ order: 'frequency' }))).toBe(true);
        expect(isLearnableNow('kono', withKana, learner({ order: 'jlpt' }))).toBe(true);
        expect(isLearnableNow('kono', withKana, learner({ order: 'kanji_coverage' }))).toBe(false);
        expect(isLearnableNow('kono', withKana, learner({ order: 'kklc', kanjiStep: 9999 }))).toBe(false);
    });

    it("agrees with the kanji coverage order's one rule (coverageReadable), which the dictionary's deck follows", () => {
        const entries: VocabIndexEntry[] = [
            { id: 'kono', containedKanji: [], usuallyKana: true },
            { id: 'sore', containedKanji: [] },
            { id: 'nihon', containedKanji: ['日', '本'] },
            { id: 'umi', containedKanji: ['海'] },
        ];
        const knownKanji = new Set(['日', '本']);
        const order = learner({ order: 'kanji_coverage', knownKanji });
        const indexed = buildWordOrderContext(entries, {}, {});
        expect(entries.map(entry => isLearnableNow(entry.id, indexed, order))).toEqual([false, true, true, false]);
        expect(entries.map(entry => coverageReadable(entry, kanji => knownKanji.has(kanji)))).toEqual([false, true, true, false]);
    });
});
