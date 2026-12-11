/**
 * The kanji_coverage learning order (the app's recommended order): each new kanji in its most
 * useful word, and otherwise the most common words the learner can read. One copy for both apps:
 * gokan-srs's queue refill (SRSService.findCandidatesKanjiCoverage) and its listening library's
 * "Your learning order" sort, and the dictionary's recommended deck of each kanji order (#321),
 * so the app and the deck cannot drift.
 */

/**
 * The order's score. Swept on the compiled dataset (docs/MODIFICATION_LOG.md, issue #156): a
 * larger boost or cap covers more kanji with rarer words, a smaller one drifts back to pure
 * frequency.
 */
export const KANJI_COVERAGE = {
    /** A kanji credits only one of its this many most frequent remaining words. */
    wordsPerKanji: 3,
    /** At most this many credited kanji count towards one word's score. */
    maxCreditedKanji: 2,
    /** Each credited kanji ranks a word as if this many times more frequent. */
    rankBoost: 4,
    /** Added to the rank before its log, so the very top ranks do not dominate. */
    rankOffset: 200,
} as const;

/** How many words each kanji should appear in before it counts as covered: the app's default (UserSettings.kanjiCoverageTarget). */
export const DEFAULT_KANJI_COVERAGE_TARGET = 1;

/** New words one refill of the app's queue introduces (CONSTANTS.srs.newVocabBatchSize). */
export const NEW_VOCAB_BATCH_SIZE = 3;

const { wordsPerKanji, maxCreditedKanji, rankBoost, rankOffset } = KANJI_COVERAGE;

/** A word the order could offer: learnable and not in the learner's queue (or the deck). */
export interface CoverageCandidate {
    id: string;
    /** Frequency rank, 0 = most frequent. */
    rank: number;
    kanji: readonly string[];
}

/**
 * The words the order could offer, in frequency order: the one place the
 * refill, the listening sort and the dictionary's deck build the scorer's
 * input. `ranked` is every word in frequency order with its rank;
 * `isLearnable` is the learner's rule (gokan-srs's isLearnableNow), passed in
 * by each caller.
 */
export function coverageCandidates(
    ranked: Iterable<readonly [string, number]>,
    kanjiOf: ReadonlyMap<string, readonly string[]>,
    activeIds: ReadonlySet<string>,
    isLearnable: (id: string) => boolean
): CoverageCandidate[] {
    const candidates: CoverageCandidate[] = [];
    for (const [id, rank] of ranked) {
        if (activeIds.has(id) || !isLearnable(id)) continue;
        candidates.push({ id, rank, kanji: kanjiOf.get(id) ?? [] });
    }
    return candidates;
}

/**
 * Known kanji that appear in fewer than `target` of the learner's words, each
 * with how many more words it needs: the order favours words that cover them.
 * The one place this is computed.
 */
export function computeUncoveredKanji(
    activeIds: Iterable<string>,
    knownKanji: ReadonlySet<string>,
    kanjiOf: ReadonlyMap<string, readonly string[]>,
    target: number
): Map<string, number> {
    const counts = new Map<string, number>();
    for (const kanji of knownKanji) counts.set(kanji, 0);
    for (const id of activeIds) {
        for (const kanji of new Set(kanjiOf.get(id))) {
            const count = counts.get(kanji);
            if (count !== undefined) counts.set(kanji, count + 1);
        }
    }
    const uncovered = new Map<string, number>();
    for (const [kanji, count] of counts) if (count < target) uncovered.set(kanji, target - count);
    return uncovered;
}

/**
 * Log-scale usefulness plus a fixed discount per credited kanji: a frequency
 * penalty that flattens with rank, so a credited kanji lifts a word by a ratio
 * of ranks, never by a fixed number of places. With no kanji credited it is
 * pure frequency.
 */
export function kanjiCoverageScore(rank: number, creditedKanji: number): number {
    return Math.min(maxCreditedKanji, creditedKanji) * Math.log(rankBoost) - Math.log(rank + rankOffset);
}

/**
 * Each word's score against the kanji still uncovered. A kanji credits only
 * its few most frequent remaining words, so a long compound (自分自身) does not
 * take the bonus that the kanji's everyday words (自分) should get.
 * `candidates` must be in frequency order.
 */
export function kanjiCoverageScores(
    candidates: readonly CoverageCandidate[],
    uncovered: ReadonlyMap<string, number>
): Map<string, number> {
    const nominated = new Map<string, number>();
    const scores = new Map<string, number>();
    for (const word of candidates) {
        let credited = 0;
        for (const kanji of new Set(word.kanji)) {
            if (!uncovered.has(kanji)) continue;
            const seen = nominated.get(kanji) ?? 0;
            if (seen >= wordsPerKanji) continue;
            nominated.set(kanji, seen + 1);
            credited++;
        }
        scores.set(word.id, kanjiCoverageScore(word.rank, credited));
    }
    return scores;
}

/**
 * The next `count` words of the order, best score first, re-scored after each
 * pick so a batch does not cover the same kanji twice. `uncovered` maps each
 * known kanji below the coverage target to how many more words it needs
 * (computeUncoveredKanji). `candidates` must be in frequency order.
 */
export function pickKanjiCoverage(
    candidates: readonly CoverageCandidate[],
    uncovered: ReadonlyMap<string, number>,
    count: number
): string[] {
    const missing = new Map(uncovered);
    const remaining = [...candidates];
    const picked: string[] = [];
    while (picked.length < count && remaining.length > 0) {
        // Nothing left to cover: the score is pure frequency, which is the order remaining is already in.
        if (missing.size === 0) {
            picked.push(...remaining.slice(0, count - picked.length).map(word => word.id));
            break;
        }
        const scores = kanjiCoverageScores(remaining, missing);
        let best = 0;
        for (let i = 1; i < remaining.length; i++) {
            if (scores.get(remaining[i].id)! > scores.get(remaining[best].id)!) best = i;
        }
        const [word] = remaining.splice(best, 1);
        picked.push(word.id);
        for (const kanji of new Set(word.kanji)) {
            const needed = missing.get(kanji);
            if (needed === undefined) continue;
            if (needed <= 1) missing.delete(kanji);
            else missing.set(kanji, needed - 1);
        }
    }
    return picked;
}
