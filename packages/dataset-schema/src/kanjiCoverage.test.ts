import { describe, it, expect } from 'vitest';
import { computeUncoveredKanji, coverageCandidates, coverageReadable, kanjiCoverageScore, kanjiCoverageScores, pickKanjiCoverage } from './kanjiCoverage';
import type { CoverageCandidate } from './kanjiCoverage';

/** Candidates in frequency order, ranked by position: [id, kanji]. */
function candidates(...words: [string, string][]): CoverageCandidate[] {
    return words.map(([id, kanji], rank) => ({ id, rank, kanji: [...kanji] }));
}

const uncovered = (kanji: string, needed = 1) => new Map([...kanji].map(k => [k, needed]));

/** A kana word, a word with no kanji, one with every kanji known, one with a kanji not known. */
const READABLE_FIXTURES = {
    known: ['日', '本'],
    words: [
        { id: 'kono', containedKanji: [], usuallyKana: true, readable: false },
        { id: 'sore', containedKanji: [], readable: true },
        { id: 'nihon', containedKanji: ['日', '本'], readable: true },
        { id: 'umi', containedKanji: ['海'], readable: false },
    ],
} as const;

describe('coverageReadable', () => {
    it('reads a word with every kanji known or none, never one learned in kana or with a kanji not known', () => {
        const known = new Set<string>(READABLE_FIXTURES.known);
        for (const { readable, ...word } of READABLE_FIXTURES.words) expect(coverageReadable(word, kanji => known.has(kanji)), word.id).toBe(readable);
    });
});

describe('coverageCandidates', () => {
    it('keeps the learnable words not in the queue, in frequency order with their ranks', () => {
        const kanjiOf = new Map([['nichi', ['日']], ['tsuki', ['月']], ['kono', []], ['nihon', ['日', '本']]]);
        const ranked = [...kanjiOf.keys()].map((id, rank) => [id, rank] as const);
        const result = coverageCandidates(ranked, kanjiOf, new Set(['tsuki']), id => id !== 'kono');
        expect(result).toEqual([
            { id: 'nichi', rank: 0, kanji: ['日'] },
            { id: 'nihon', rank: 3, kanji: ['日', '本'] },
        ]);
    });
});

describe('kanjiCoverageScore', () => {
    it('is pure frequency with no kanji credited', () => {
        expect(kanjiCoverageScore(0, 0)).toBeGreaterThan(kanjiCoverageScore(1, 0));
    });

    it('values a credited kanji as a fixed ratio of ranks, at most two of them', () => {
        // ×4 per credited kanji, +200 before the log: rank 1000 credited once ties rank 100 uncredited.
        expect(kanjiCoverageScore(1000, 1)).toBeCloseTo(kanjiCoverageScore(100, 0));
        expect(kanjiCoverageScore(500, 3)).toBe(kanjiCoverageScore(500, 2));
    });
});

describe('kanjiCoverageScores', () => {
    it("gives no bonus for a kanji to a word outside that kanji's top 3 remaining words", () => {
        const words = candidates(['gakusei', '学生'], ['sensei', '先生'], ['jinsei', '人生'], ['seinengappi', '生年月日']);
        const scores = kanjiCoverageScores(words, uncovered('生'));
        expect(scores.get('jinsei')).toBe(kanjiCoverageScore(2, 1));
        expect(scores.get('seinengappi')).toBe(kanjiCoverageScore(3, 0));
    });

    it('counts a kanji written twice in a word once', () => {
        const scores = kanjiCoverageScores(candidates(['jibunjishin', '自分自身']), uncovered('自'));
        expect(scores.get('jibunjishin')).toBe(kanjiCoverageScore(0, 1));
    });
});

describe('pickKanjiCoverage', () => {
    it('offers 自分 before 自分自身, though the compound covers more', () => {
        const words = candidates(['jibun', '自分'], ['jishin', '自身'], ['jibunjishin', '自分自身']);
        expect(pickKanjiCoverage(words, uncovered('自分身'), 2)).toEqual(['jibun', 'jishin']);
    });

    it('prefers a rarer word that covers a kanji over a more frequent one that covers nothing', () => {
        const words = candidates(['nichi', '日'], ['tsuki', '月']);
        expect(pickKanjiCoverage(words, uncovered('月'), 1)).toEqual(['tsuki']);
    });

    it('re-scores after each pick, so a batch does not cover the same kanji twice', () => {
        const words = candidates(['nichi', '日'], ['nihon', '日本'], ['tsuki', '月']);
        // Scored once, 日本 would come second: it is the more frequent word still credited for 日.
        expect(pickKanjiCoverage(words, uncovered('日月'), 2)).toEqual(['nichi', 'tsuki']);
    });

    it('keeps a kanji uncovered until it appears in as many words as it still needs', () => {
        const words = candidates(['nichi', '日'], ['tsuki', '月'], ['nihon', '日本']);
        expect(pickKanjiCoverage(words, uncovered('日', 2), 2)).toEqual(['nichi', 'nihon']);
    });

    it('comes in frequency order with nothing left uncovered', () => {
        const words = candidates(['nichi', '日'], ['nihon', '日本'], ['tsuki', '月']);
        expect(pickKanjiCoverage(words, new Map(), 3)).toEqual(['nichi', 'nihon', 'tsuki']);
    });

    it('still finds a credited word far down the list, and never one too rare to win', () => {
        const common = Array.from({ length: 700 }, (_, index): [string, string] => [`w${index}`, '日']);
        // One credited kanji ranks a word as if 4 times more frequent, +200: rank 500 beats rank 0, rank 700 does not.
        expect(pickKanjiCoverage(candidates(...common.slice(0, 500), ['umi', '海']), uncovered('海'), 1)).toEqual(['umi']);
        expect(pickKanjiCoverage(candidates(...common, ['umi', '海']), uncovered('海'), 1)).toEqual(['w0']);
    });

    it('stops at the candidates it has', () => {
        expect(pickKanjiCoverage(candidates(['nichi', '日']), uncovered('日'), 3)).toEqual(['nichi']);
    });
});

describe('computeUncoveredKanji', () => {
    it('lists known kanji used by fewer of the learner\'s words than the target', () => {
        const uncovered = computeUncoveredKanji(['a', 'c'], new Set(['日', '本', '月']), new Map([['a', ['日']], ['c', ['日', '本']]]), 2);
        expect(uncovered).toEqual(new Map([['本', 1], ['月', 2]]));
    });

    it('counts a kanji written twice in one word once', () => {
        const uncovered = computeUncoveredKanji(['jibunjishin'], new Set(['自']), new Map([['jibunjishin', ['自', '分', '自', '身']]]), 2);
        expect(uncovered).toEqual(new Map([['自', 1]]));
    });
});
