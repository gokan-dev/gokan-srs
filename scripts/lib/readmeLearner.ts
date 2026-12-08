/**
 * The learner the README's screenshots show (scripts/readme-screenshots.ts): six weeks of study,
 * simulated through the app's own SRS services, so the hub's due counts, the statistics' charts and
 * every word's rings are what that much study really leaves, under today's formula.
 *
 * Deterministic: the same dataset and the same `until` give the same progress, byte for byte (a
 * seeded generator stands in for the learner's answers, and the services' clock is set to each
 * simulated moment). So a new image means the product changed, never the learner.
 */
import { setSystemTime } from 'bun:test';
import type { FrequencyIndex, GrammarChapter } from '@gokan/dataset-schema';
import { SRSService } from '../../apps/gokan-srs/src/services/srs.service';
import { GrammarSRSService } from '../../apps/gokan-srs/src/services/grammarSrs.service';
import { isEntryDue } from '../../apps/gokan-srs/src/services/scheduling';
import { CURRENT_FORMAT_VERSION } from '../../apps/gokan-srs/src/services/migration.service';
import { selectNewlyCompletedChapterIds } from '../../apps/gokan-srs/src/context/quiz/grammarSelectors';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS, type UserProgress, type UserSettings } from '../../apps/gokan-srs/src/models/user.model';
import type { VocabProgress } from '../../apps/gokan-srs/src/models/vocabulary.model';
import type { GrammarProgress } from '../../apps/gokan-srs/src/models/grammar.model';
import type { AnswerResult } from '../../apps/gokan-srs/src/utils/answerMatching';
import type { QuizType } from '../../apps/gokan-srs/src/utils/srs.utils';
import { seededRandom } from '../../apps/gokan-srs/src/utils/workloadForecast.utils';

/** What the learner is built from: the published dataset's word order, KKLC's kanji and the grammar order. */
export interface LearnerInputs {
    frequency: FrequencyIndex;
    /** KKLC's kanji, step 1 first. */
    kklcKanji: string[];
    /** The grammar points in teaching order. */
    grammarOrder: string[];
    /** The grammar chapters, each with its points: a chapter the learner finished has had its review step. */
    grammarChapters: GrammarChapter[];
}

/** Progress as the app stores it before compaction: dates as ISO strings, the kanji set as an array. */
export type StoredLearner = Omit<UserProgress, 'kanjiKnowledge'> & {
    kanjiKnowledge: { method: 'kklc'; step: number; kanjiSet: string[] };
};

const DAY_MS = 24 * 60 * 60 * 1000;
const STUDY_DAYS = 42;
/** How far into KKLC the learner is: the words they meet use only these kanji. */
const KANJI_STEP = 300;
const NEW_WORDS_A_DAY = 6;
/** New grammar points a day, over the first GRAMMAR_DAYS: grammar starts once some words are in. */
const NEW_POINTS_A_DAY = 2;
const GRAMMAR_DAYS = 30;
/** A share of new words the learner already knows and skips (marked mastered). */
const SKIP_SHARE = 0.08;
const QUIZ_TYPES: readonly QuizType[] = ['reading', 'meaning', 'production'];

function answer(random: () => number, accuracy: number): AnswerResult {
    const roll = random();
    return roll < accuracy ? 'correct' : roll < accuracy + 0.06 ? 'minor_error' : 'wrong';
}

/**
 * The learner's progress at `until` (their study runs over the STUDY_DAYS before it, evenings, a
 * day off now and then), and the settings it was studied under.
 */
export function buildLearner(inputs: LearnerInputs, until: Date): { progress: StoredLearner; settings: UserSettings } {
    const random = seededRandom(20260916);
    const settings: UserSettings = { ...DEFAULT_SETTINGS };
    const kanjiSet = new Set(inputs.kklcKanji.slice(0, KANJI_STEP));
    const words = inputs.frequency.filter(entry => entry.containedKanji.every(kanji => kanjiSet.has(kanji)));
    const vocab: VocabProgress[] = [];
    const grammar: GrammarProgress[] = [];
    let nextWord = 0;
    let nextPoint = 0;
    let reviews = 0;

    const start = until.getTime() - STUDY_DAYS * DAY_MS;
    try {
        for (let day = 0; day < STUDY_DAYS; day++) {
            const restDay = day > 0 && random() < 0.12;
            if (restDay) continue;
            let now = new Date(Math.floor((start + day * DAY_MS) / DAY_MS) * DAY_MS + (18 + Math.floor(random() * 3)) * 60 * 60 * 1000);
            const tick = (): Date => {
                now = new Date(now.getTime() + Math.floor(4000 + random() * 8000));
                setSystemTime(now);
                return now;
            };
            setSystemTime(now);

            // Reviews first, as the hub offers them; a wrong answer is retried at once, as the session does.
            for (let i = 0; i < vocab.length; i++) {
                for (const type of QUIZ_TYPES) {
                    const entry = type === 'production' ? vocab[i].production : vocab[i][type];
                    if (!isEntryDue(entry, settings, now)) continue;
                    let { updated } = SRSService.applyAnswer(vocab[i], type, undefined, answer(random, 0.88), 2500 + random() * 5000, tick());
                    if (updated.needsRetry?.[type]) ({ updated } = SRSService.applyAnswer(updated, type, undefined, 'correct', 3000, tick()));
                    vocab[i] = updated;
                    reviews++;
                }
            }
            for (let i = 0; i < grammar.length; i++) {
                if (!isEntryDue(grammar[i].entry, settings, now)) continue;
                let { updated } = GrammarSRSService.applyAnswer(grammar[i], answer(random, 0.78), 6000 + random() * 8000, tick());
                if (updated.needsRetry) ({ updated } = GrammarSRSService.applyAnswer(updated, 'correct', 6000, tick()));
                grammar[i] = updated;
                reviews++;
            }

            // Then new words, each reviewed once as it is introduced (its first direction is due at once).
            for (let n = 0; n < NEW_WORDS_A_DAY && nextWord < words.length; n++) {
                const word = words[nextWord++];
                tick();
                const choice = random() < SKIP_SHARE ? 'skip' : 'learn';
                let progress = SRSService.applyVocabIntroChoice(SRSService.createVocabProgress(word), choice, settings);
                for (const type of QUIZ_TYPES) {
                    const entry = type === 'production' ? progress.production : progress[type];
                    if (choice === 'skip' || !isEntryDue(entry, settings, now)) continue;
                    ({ updated: progress } = SRSService.applyAnswer(progress, type, undefined, answer(random, 0.85), 3000 + random() * 4000, tick()));
                    if (progress.needsRetry?.[type]) ({ updated: progress } = SRSService.applyAnswer(progress, type, undefined, 'correct', 3000, tick()));
                    reviews++;
                }
                vocab.push(progress);
            }
            if (day < GRAMMAR_DAYS) {
                for (let n = 0; n < NEW_POINTS_A_DAY && nextPoint < inputs.grammarOrder.length; n++) {
                    tick();
                    let point = GrammarSRSService.applyGrammarIntroChoice(GrammarSRSService.createGrammarProgress(inputs.grammarOrder[nextPoint++]), 'learn');
                    ({ updated: point } = GrammarSRSService.applyAnswer(point, answer(random, 0.85), 8000, tick()));
                    if (point.needsRetry) ({ updated: point } = GrammarSRSService.applyAnswer(point, 'correct', 8000, tick()));
                    grammar.push(point);
                    reviews++;
                }
            }
        }
    } finally {
        setSystemTime();
    }

    const progress: StoredLearner = {
        ...DEFAULT_PROGRESS,
        kanjiKnowledge: { method: 'kklc', step: KANJI_STEP, kanjiSet: [...kanjiSet] },
        learningQueue: vocab,
        grammarQueue: grammar,
        // As the app records them once their last point is introduced (selectNewlyCompletedChapterIds).
        completedChapters: selectNewlyCompletedChapterIds(inputs.grammarChapters, grammar, [], () => true),
        stats: { newLearnedToday: 0, totalLearned: vocab.filter(word => word.stage === 'graduated').length, totalReviews: reviews },
        _formatVersion: CURRENT_FORMAT_VERSION,
    };
    return { progress, settings };
}

/** When the morning session of afterMorningReadings starts, before the shots' moment. */
const MORNING_BEFORE_MS = 30 * 60 * 1000;

/**
 * The learner after a morning session that answered, correctly, every reading due at `until` but
 * the first `left` of them. A session asks every due reading before any meaning
 * (getNextVocabToStudy), so a GIF reaches a meaning card only once few readings are left.
 * The learner itself is not changed.
 */
export function afterMorningReadings(learner: { progress: StoredLearner; settings: UserSettings }, until: Date, left: number): { progress: StoredLearner; settings: UserSettings } {
    const queue = [...learner.progress.learningQueue];
    const due = queue.flatMap((word, index) => (isEntryDue(word.reading, learner.settings, until) ? [index] : []));
    const answered = due.slice(left);
    try {
        answered.forEach((index, n) => {
            const now = new Date(until.getTime() - MORNING_BEFORE_MS + n * 6000);
            setSystemTime(now);
            queue[index] = SRSService.applyAnswer(queue[index], 'reading', undefined, 'correct', 4000, now).updated;
        });
    } finally {
        setSystemTime();
    }
    const { stats } = learner.progress;
    return {
        settings: learner.settings,
        progress: { ...learner.progress, learningQueue: queue, stats: { ...stats, totalReviews: stats.totalReviews + answered.length } },
    };
}
