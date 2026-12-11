// A kanji order's recommended deck (#321): the app's recommended order (kanji_coverage) played out
// for a learner who learns one kanji of the book, then takes one refill of new words. A file has no
// learner, so the deck assumes the simplest one; it adds no rule of its own: the candidates, the
// uncovered kanji and the picks are the app's own functions (@gokan/dataset-schema's kanjiCoverage).

import {
    computeUncoveredKanji,
    coverageCandidates,
    DEFAULT_KANJI_COVERAGE_TARGET,
    NEW_VOCAB_BATCH_SIZE,
    orderPositions,
    pickKanjiCoverage,
} from '@gokan/dataset-schema';
import type { FrequencyIndex, KanjiOrderList } from '@gokan/dataset-schema';

/** What a deck is built with: another preset (two words per kanji, a smaller deck) is the same builder with other values. */
export interface DeckPreset {
    /** How many deck words each known kanji should appear in (UserSettings.kanjiCoverageTarget). */
    coverageTarget: number;
    /** Words added after each kanji: one refill of the app's queue. */
    batchSize: number;
}

/** The one preset shipped: the app's defaults. */
export const RECOMMENDED_DECK: DeckPreset = { coverageTarget: DEFAULT_KANJI_COVERAGE_TARGET, batchSize: NEW_VOCAB_BATCH_SIZE };

/** One step of the deck: the words it added, in the order they were picked. */
export interface DeckStep {
    step: number;
    wordIds: string[];
}

/**
 * The deck, step by step through the whole order. At each step its kanji becomes known; the
 * candidates are every word not yet in the deck whose kanji are all known, never a word learned in
 * kana, in frequency order (the refill's rule, isLearnableNow); `pickKanjiCoverage` takes the next
 * batch against the kanji still below the coverage target. A range's file is its steps of this one
 * deck, so consecutive ranges never give a word twice.
 */
export function recommendedDeck(frequency: FrequencyIndex, order: KanjiOrderList, preset: DeckPreset = RECOMMENDED_DECK): DeckStep[] {
    const positions = orderPositions(order);
    const kanjiOf = new Map<string, readonly string[]>();
    // The words each step makes readable: those whose last kanji it is (none with a kanji the
    // order does not teach, nor learned in kana), with their frequency rank, in frequency order.
    const readableAt = new Map<number, [string, number][]>();
    frequency.forEach((entry, rank) => {
        kanjiOf.set(entry.id, entry.containedKanji);
        if (entry.usuallyKana) return;
        let from = 1;
        for (const kanji of entry.containedKanji) from = Math.max(from, positions.get(kanji) ?? Infinity);
        if (from === Infinity) return;
        let words = readableAt.get(from);
        if (words === undefined) readableAt.set(from, words = []);
        words.push([entry.id, rank]);
    });

    const known = new Set<string>();
    // Every word readable so far, in frequency order: the refill's candidates are these, minus the deck.
    let readable: [string, number][] = [];
    const inDeck = new Set<string>();
    const deck: DeckStep[] = [];
    order.forEach((character, index) => {
        const step = index + 1;
        known.add(character);
        readable = mergeByRank(readable, readableAt.get(step) ?? []);
        const candidates = coverageCandidates(readable, kanjiOf, inDeck, () => true);
        const uncovered = computeUncoveredKanji(inDeck, known, kanjiOf, preset.coverageTarget);
        const wordIds = pickKanjiCoverage(candidates, uncovered, preset.batchSize);
        for (const id of wordIds) inDeck.add(id);
        deck.push({ step, wordIds });
    });
    return deck;
}

/** A range's part of the deck: its steps, `first` to `last` included. */
export function deckRange(deck: readonly DeckStep[], range: { first: number; last: number }): DeckStep[] {
    return deck.filter(({ step }) => step >= range.first && step <= range.last);
}

/** How many words a deck, or a range's part of it, holds. */
export function deckSize(steps: readonly DeckStep[]): number {
    return steps.reduce((sum, { wordIds }) => sum + wordIds.length, 0);
}

/** Two lists of [id, rank] in rank order, as one. */
function mergeByRank(a: readonly [string, number][], b: readonly [string, number][]): [string, number][] {
    if (b.length === 0) return a.slice();
    const merged: [string, number][] = [];
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
        if (j >= b.length || (i < a.length && a[i][1] < b[j][1])) merged.push(a[i++]);
        else merged.push(b[j++]);
    }
    return merged;
}
