import { FREQUENCY_TIERS, frequencyTop } from '@gokan/dataset-schema';
import { describe, expect, it } from 'vitest';
import { FREQUENCY_TIER_RANGES, isFrequencyTier, tierOf, wordsByTier } from './frequencyLists';

describe('FREQUENCY_TIERS', () => {
    it("is round sizes of a word page's own top lists, so a list's name is a reference a word page can give", () => {
        for (const top of FREQUENCY_TIERS) expect(frequencyTop(top)).toEqual({ top, beyond: false });
    });

    it('cuts the ranks into consecutive tiers, each starting past the one before', () => {
        expect(FREQUENCY_TIER_RANGES).toEqual([{ first: 1, top: 1_000 }, { first: 1_001, top: 2_000 }, { first: 2_001, top: 5_000 }, { first: 5_001, top: 10_000 }]);
        expect(isFrequencyTier(2_000)).toBe(true);
        expect(isFrequencyTier(3_000)).toBe(false);
    });
});

describe('tierOf', () => {
    it("agrees with a word page's How common: the reference it gives sits within its tier", () => {
        for (let rank = 1; rank <= 10_000; rank++) {
            const tier = tierOf(rank);
            const { top } = frequencyTop(rank);
            expect(tier).not.toBeNull();
            expect(top).toBeGreaterThanOrEqual(tier?.first ?? Infinity);
            expect(top).toBeLessThanOrEqual(tier?.top ?? 0);
        }
    });

    it('puts a rank past the last tier, or no rank, on no list', () => {
        expect(tierOf(10_001)).toBeNull();
        expect(tierOf(999_999)).toBeNull();
        expect(tierOf(0)).toBeNull();
        expect(tierOf(-1)).toBeNull();
    });
});

describe('wordsByTier', () => {
    const words = [
        { id: 'a', rank: 11 }, { id: 'b', rank: 1_000 }, { id: 'c', rank: 1_001 }, { id: 'd', rank: 4_000 },
        { id: 'e', rank: 2_500 }, { id: 'f', rank: 10_001 }, { id: 'g', rank: 999_999 }, { id: 'h', rank: 11 },
    ];
    const tiers = wordsByTier(words);

    it('lists each tier in rank order, most frequent first, words sharing a rank in the index order', () => {
        expect(tiers.map(({ tier, ids }) => [tier.top, ids])).toEqual([[1_000, ['a', 'h', 'b']], [2_000, ['c']], [5_000, ['e', 'd']]]);
    });

    it('puts every word ranked within the last tier on exactly one list, its rank within it', () => {
        const listed = tiers.flatMap(({ ids }) => ids);
        expect(new Set(listed).size).toBe(listed.length);
        expect([...listed].sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'h']);
        for (const { tier, ids } of tiers) {
            for (const id of ids) {
                const rank = words.find(word => word.id === id)?.rank ?? 0;
                expect(rank).toBeGreaterThanOrEqual(tier.first);
                expect(rank).toBeLessThanOrEqual(tier.top);
            }
        }
    });
});
