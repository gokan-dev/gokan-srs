// Pure helpers behind the most common words lists (#297, /vocab/common/top-1000/): which words are
// on which list, in which order. A list is a tier of ranks, the words ranked past the tier before
// it up to its own round number, so no word is on two lists. The ranks are the ones a word page's
// How common reads (`wordFrequencyRank`, `frequencyBand`), so a word listed in Top 2,000 says "Top
// 2,000 words" on its page. No import of its own: params.ts reads FREQUENCY_TIERS under Node.

/**
 * Each list's last rank, in order: round sizes of `frequencyTop`'s (lib/frequencyLists.test.ts holds
 * them so), as the approved mockups drew them. They stop at 10,000: past it a list would hold words
 * a learner meets rarely, and a learner who wants them is better served by a book's order.
 */
export const FREQUENCY_TIERS = [1_000, 2_000, 5_000, 10_000] as const;

/** A tier's last rank: what names a list (its URL, its blurb in each catalog). */
export type FrequencyTierTop = (typeof FREQUENCY_TIERS)[number];

/** A list of the most common words: the ranks it holds, `first` to `top`. */
export interface FrequencyTier {
    top: FrequencyTierTop;
    first: number;
}

/** Every tier, with its first rank: the one past the tier before it. */
export const FREQUENCY_TIER_RANGES: readonly FrequencyTier[] = FREQUENCY_TIERS.map((top, index) => ({ top, first: (FREQUENCY_TIERS[index - 1] ?? 0) + 1 }));

/** Whether `top` names a tier: 1000 does, 3000 does not. */
export function isFrequencyTier(top: number): boolean {
    return FREQUENCY_TIERS.some(tier => tier === top);
}

/** The tier a rank is on, or null for a rank past the last tier or none at all (0, negative). */
export function tierOf(rank: number): FrequencyTier | null {
    if (!(rank > 0)) return null;
    return FREQUENCY_TIER_RANGES.find(tier => rank <= tier.top) ?? null;
}

/** A word in the frequency index, with the rank its page shows (`wordFrequencyRank`). */
export interface RankedWord {
    id: string;
    rank: number;
}

/**
 * Each tier's words, most frequent first (by rank; words sharing a rank keep the index's order), in
 * tier order; a tier with no word is left out. A word past the last tier is on no list.
 */
export function wordsByTier(words: readonly RankedWord[]): { tier: FrequencyTier; ids: string[] }[] {
    const sorted = [...words].sort((a, b) => a.rank - b.rank);
    return FREQUENCY_TIER_RANGES
        .map(tier => ({ tier, ids: sorted.filter(word => tierOf(word.rank)?.top === tier.top).map(word => word.id) }))
        .filter(group => group.ids.length > 0);
}
