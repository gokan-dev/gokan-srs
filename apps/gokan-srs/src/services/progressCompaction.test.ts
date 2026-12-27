import { describe, expect, it } from 'vitest';
import { compactProgress, expandProgress, isCompactProgress } from './progressCompaction';
import { migrateAndHydrateProgress, toPlainProgressJSON } from './progressSerialization';
import { toStoredProgress, type StoredProgress } from './progressHydration';
import { MIXUP_LIMIT } from '../utils/mixups.utils';
import { grammarMistakeRecord, grammarProgress, mixupRecord, reviewLog, srsEntry, userProgress, userSettings, vocabProgress } from '../test/fixtures';
import { SRSService, type AnswerResult } from './srs.service';
import type { UserProgress } from '../models/user.model';
import type { ReviewLog, SRSEntry, VocabProgress } from '../models/vocabulary.model';

const DAY = 86_400_000;
const T0 = Date.UTC(2025, 9, 1, 8, 30, 12, 345);

/** Logs one to a few days apart, with the long floats real intervals have. */
function logs(count: number, start: number): ReviewLog[] {
    const results: ReviewLog['result'][] = ['correct', 'minor_error', 'wrong', 'pass'];
    return Array.from({ length: count }, (_, i) => reviewLog({
        date: start + i * DAY * 1.7 + i * 1234,
        result: results[i % 4],
        interval: 0.2877 * (i + 1) * 1.0000001234567,
        latency: 1200 + i * 37,
    }));
}

/** A progress shaped like real data: every stage, a reinforcement log, retries, an inert production entry. */
function realisticProgress(vocabCount = 40): UserProgress {
    const learningQueue = Array.from({ length: vocabCount }, (_, i) => {
        const graduated = i % 7 === 0;
        return vocabProgress({
            vocabId: String(1_000_000 + i),
            stage: graduated ? 'graduated' : 'learning',
            introductionAt: new Date(T0 + i * DAY),
            lastReviewedAt: new Date(T0 + i * DAY + 5000),
            nextReviewAt: graduated ? null : new Date(T0 + (i + 3) * DAY),
            totalReviews: i % 5,
            consecutiveFailures: i % 3,
            needsRetry: i % 4 === 0 ? { reading: true } : undefined,
            usuallyKana: i % 6 === 1,
            reading: srsEntry({ memoryStrength: 3.141592653589793 * (i + 1), interval: 0.9038 * (i + 1), difficulty: 0.31, dueDate: new Date(T0 + (i + 2) * DAY), lastReviewedAt: new Date(T0 + i * DAY), history: logs(i % 9, T0) }),
            meaning: srsEntry({ memoryStrength: 1.5 + i, interval: 2.25, dueDate: graduated ? null : new Date(T0 + (i + 4) * DAY), history: logs(i % 4, T0 + DAY) }),
            production: i % 2 === 0
                ? srsEntry()
                : srsEntry({ memoryStrength: 2.2, history: [...logs(2, T0 + 2 * DAY), reviewLog({ date: T0 + 9 * DAY, source: 'reinforcement' })] }),
        });
    });
    return userProgress({
        kanjiKnowledge: { method: 'kklc', step: 312, kanjiSet: new Set(['日', '本', '語', '𠮷']) },
        learningQueue,
        grammarQueue: [
            grammarProgress({ grammarId: 'n5-001', introductionAt: new Date(T0), entry: srsEntry({ memoryStrength: 7.5, dueDate: new Date(T0 + DAY), history: logs(3, T0) }) }),
            grammarProgress({ grammarId: 'n4-020', stage: 'graduated', introductionAt: new Date(T0 + DAY), needsRetry: true }),
        ],
        completedChapters: ['n5-c01'],
        retiredVocabIds: ['999'],
        watchedEpisodes: { '16685:1': { watched: true, updatedAt: T0, coverageAtWatch: 0.71234 }, '16685:2': { watched: false, updatedAt: T0 + 1 } },
        mixups: [
            mixupRecord({ date: T0 }),
            mixupRecord({ typed: undefined, answer: 'てらす', outcome: 'wrong', cue: 'The sun shines on the sea.', date: T0 + 1 }),
            mixupRecord({ outcome: 'neutral', meaning: 'shine', cue: 'Her eyes shone.', date: T0 + 2 }),
        ],
        grammarMistakes: [
            grammarMistakeRecord({ date: T0 }),
            grammarMistakeRecord({ cause: 'sound:つ:た:ない', answer: 'まったない', expected: '待たない', date: T0 + 3 }),
        ],
        stats: { newLearnedToday: 3, totalLearned: 0, totalReviews: 120 },
        dailyOverride: true,
        calibration: {
            reading: { level: 1.15, history: [true, false, true, true] },
            meaning: { level: 1, history: [] },
            production: { level: 0.95, history: [false] },
            grammar: { level: 1, history: [true] },
        },
        _sync: { lastModified: T0, version: 42 },
        _formatVersion: 12,
    });
}

/** A word answered `reviews` times in each direction through the real formula, each answer on its due date. */
function matureWord(reviews: number): VocabProgress {
    const results: AnswerResult[] = ['correct', 'correct', 'minor_error', 'correct', 'correct', 'correct', 'wrong', 'correct'];
    const answer = (start: number, expectedLatency: number) => {
        let entry = srsEntry({ memoryStrength: 1 });
        let now = start;
        for (let i = 0; i < reviews; i++) {
            const { newEntry, interval } = SRSService.calculateNextState(entry, results[i % results.length], 2345 + i * 733, new Date(now), expectedLatency);
            entry = newEntry;
            now += interval * DAY;
        }
        return entry;
    };
    const last = (entry: SRSEntry) => new Date(entry.history[entry.history.length - 1].date);
    const reading = answer(T0, 10_000);
    const meaning = answer(T0 + 5 * 60_000, 10_000);
    const production = answer(T0 + DAY, 15_000);
    return vocabProgress({
        vocabId: '1234567',
        stage: 'graduated',
        introductionAt: new Date(T0),
        lastReviewedAt: last(production),
        nextReviewAt: null,
        totalReviews: 3 * reviews,
        reading,
        meaning,
        production,
    });
}

const settings = userSettings();

/** Through localStorage and back: compact, stringify, parse, expand. */
function storageRoundTrip(stored: StoredProgress): StoredProgress {
    const parsed: unknown = JSON.parse(JSON.stringify(compactProgress(stored)));
    return toStoredProgress(expandProgress(parsed));
}

describe('progress compaction', () => {
    it('hydrates to exactly the progress the readable form hydrates to', () => {
        const stored = toPlainProgressJSON(realisticProgress());
        const viaCompact = migrateAndHydrateProgress(storageRoundTrip(stored), settings);
        const viaReadable = migrateAndHydrateProgress(stored, settings);
        expect(viaCompact).toEqual(viaReadable);
    });

    it('stores the usuallyKana flag only when set, and restores it either way', () => {
        const stored = toPlainProgressJSON(userProgress({ learningQueue: [vocabProgress({ vocabId: 'here', usuallyKana: true }), vocabProgress({ vocabId: 'mountain' })] }));
        const compactQueue = JSON.stringify(compactProgress(stored));
        expect(compactQueue.match(/"uk"/g)).toHaveLength(1);
        const hydrated = migrateAndHydrateProgress(storageRoundTrip(stored), settings);
        expect(hydrated.learningQueue.map(v => v.usuallyKana)).toEqual([true, false]);
    });

    it('is stable: compacting an expanded payload gives the same compact payload', () => {
        const stored = toPlainProgressJSON(realisticProgress());
        const once = compactProgress(stored);
        expect(compactProgress(storageRoundTrip(stored))).toEqual(once);
    });

    it('keeps review logs, including their order, source and full float precision', () => {
        const progress = realisticProgress();
        const restored = migrateAndHydrateProgress(storageRoundTrip(toPlainProgressJSON(progress)), settings);
        for (const [i, item] of progress.learningQueue.entries()) {
            expect(restored.learningQueue[i].reading.history).toEqual(item.reading.history);
            expect(restored.learningQueue[i].production?.history).toEqual(item.production?.history);
            expect(restored.learningQueue[i].reading.memoryStrength).toBe(item.reading.memoryStrength);
        }
    });

    it('marks a compact payload and leaves a readable one (saved before compaction) untouched', () => {
        const stored = toPlainProgressJSON(realisticProgress(3));
        expect(isCompactProgress(compactProgress(stored))).toBe(true);
        expect(isCompactProgress(stored)).toBe(false);
        expect(expandProgress(stored)).toBe(stored);
    });

    it('keeps fields it does not know, even one named like a code', () => {
        const stored: StoredProgress = { ...toPlainProgressJSON(realisticProgress(2)), ...{ i: 'unknown field', '!x': 1, futureField: { nested: [1, 2] } } };
        const restored = storageRoundTrip(stored);
        expect(restored).toMatchObject({ i: 'unknown field', '!x': 1, futureField: { nested: [1, 2] } });
    });

    it('keeps a review log it cannot turn into a tuple', () => {
        const stored = toPlainProgressJSON(userProgress({
            learningQueue: [vocabProgress({ reading: srsEntry({ history: [reviewLog({ date: T0 })] }) })],
        }));
        const item = stored.learningQueue?.[0];
        const withExtraField = { ...stored, learningQueue: [{ ...item, reading: { ...item?.reading, history: [{ date: T0, result: 'correct', interval: 1, latency: 900, note: 'from a newer build' }] } }] };
        // Through JSON, as stored data always is: a field this build does not know has no static type.
        const restored = storageRoundTrip(toStoredProgress(JSON.parse(JSON.stringify(withExtraField))));
        expect(restored.learningQueue?.[0]?.reading?.history).toEqual([{ date: T0, result: 'correct', interval: 1, latency: 900, note: 'from a newer build' }]);
    });

    it('stores mix-ups under short codes, and restores them', () => {
        const progress = realisticProgress();
        const compact = JSON.stringify(compactProgress(toPlainProgressJSON(progress)));
        expect(compact).toContain('"mx":');
        expect(compact).not.toContain('"asked"');
        expect(compact).not.toContain('"accepted"');
        expect(migrateAndHydrateProgress(storageRoundTrip(toPlainProgressJSON(progress)), settings).mixups).toEqual(progress.mixups);
    });

    it('stores grammar mistakes under short codes, and restores them (issue #359)', () => {
        const progress = realisticProgress();
        const compact = JSON.stringify(compactProgress(toPlainProgressJSON(progress)));
        expect(compact).toContain('"gm":');
        expect(compact).not.toContain('"cause"');
        expect(compact).not.toContain('"expected"');
        expect(migrateAndHydrateProgress(storageRoundTrip(toPlainProgressJSON(progress)), settings).grammarMistakes).toEqual(progress.grammarMistakes);
    });

    it('keeps a full history of mix-ups small: MIXUP_LIMIT records, each with a sentence', () => {
        const mixups = Array.from({ length: MIXUP_LIMIT }, (_, i) => mixupRecord({
            asked: String(1_200_000 + i), typed: String(1_300_000 + i), answer: 'ひかります',
            meaning: 'shine', cue: 'The stars were shining brightly in the clear winter sky that night.', date: T0 + i * DAY,
        }));
        const compact = JSON.stringify(compactProgress(toPlainProgressJSON(userProgress({ mixups }))));
        const empty = JSON.stringify(compactProgress(toPlainProgressJSON(userProgress())));
        expect(new TextEncoder().encode(compact).length - new TextEncoder().encode(empty).length).toBeLessThan(100_000);
    });

    // The localStorage ceiling is set by a mature word's size (docs/ARCHITECTURE.md,
    // Storage Service). A new field that grows every word fails here instead of
    // quietly lowering how many words fit.
    it('stores a mature word, 20 reviews per direction, in at most 1,800 chars', () => {
        const compactSize = (progress: UserProgress) => JSON.stringify(compactProgress(toPlainProgressJSON(progress))).length;
        const word = matureWord(20);
        expect(word.reading.history).toHaveLength(20);
        expect(compactSize(userProgress({ learningQueue: [word] })) - compactSize(userProgress())).toBeLessThanOrEqual(1800);
    });

    it('takes well under half the space of the readable form', () => {
        const stored = toPlainProgressJSON(realisticProgress(400));
        const readable = JSON.stringify(stored).length;
        const compact = JSON.stringify(compactProgress(stored)).length;
        expect(compact / readable).toBeLessThan(0.45);
    });
});
