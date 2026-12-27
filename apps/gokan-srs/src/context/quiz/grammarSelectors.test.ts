import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import {
    selectNextGrammarView,
    computeBlankPlan,
    cueFormLabel,
    selectCurrentGrammarProgress,
    selectNextGrammarSessionPreview,
    computeConjugationPlan,
    selectGrammarSessionStats,
    selectChapterEndFocusIds,
    selectNewlyCompletedChapterIds,
    computeGrammarChapterProgress,
    describeHubChapter,
    choiceDistractors,
} from './grammarSelectors';
import { collectActionableGrammarIds } from './grammarStageSelectors';
import type { QuizState } from './quizReducer';
import type { UserProgress } from '../../models/user.model';
import type { GrammarChapter, GrammarContrastIndex, GrammarExample, GrammarPoint, GrammarVariantGroupIndex, Vocabulary } from '@gokan/dataset-schema';
import type { GrammarProgress } from '../../models/grammar.model';
import { DEFAULT_GRAMMAR_PROGRESS } from '../../models/grammar.model';
import type { VocabProgress } from '../../models/vocabulary.model';
import { VocabularyService } from '../../services/vocabulary.service';
import { GrammarService } from '../../services/grammar.service';
import { CONSTANTS } from '../../commons/constants';
import { answerSlot, grammarProgress, userProgress, vocabProgress } from '../../test/fixtures';
import { gradeExercise } from '../../services/exercise/grading';
import { grammarExercise } from '../../services/exercise/builders';
import type { AnswerSlot } from '../../services/exercise/types';
import { endingSpellings, formSpellings } from '../../services/exercise/slots';
import type { InflectableWord } from '../../utils/inflection.utils';
import type { GrammarBlankPlan } from './grammarReducer';
import { englishFiles, publishedFiles } from '../../test/datasetFiles';

/** Grades answers against a plan exactly as the grammar card does (a sentence plan carries its own example). */
const gradePlan = (plan: GrammarBlankPlan, answers: string[], hintLevels: number[] = []) =>
    gradeExercise(grammarExercise({ id: 'test-point', title: 'test point', examples: [] }, plan), answers, hintLevels);
/** Grades answers against hand-built slots. */
const gradeSlots = (slots: AnswerSlot[], answers: string[], hintLevels: number[] = []) =>
    gradeExercise({ kind: 'grammar-cloze', label: 'test point', slots, cue: {} }, answers, hintLevels);

const now = new Date('2026-06-10T00:00:00Z');
/** Enough learned words for grammar to open (firstStepOf), or fewer. */
const learnedWords = (count: number = CONSTANTS.srs.grammar.wordsBeforeGrammar): VocabProgress[] =>
    Array.from({ length: count }, (_, i) => vocabProgress({ vocabId: `learned-${i}`, introductionAt: new Date('2026-06-01T00:00:00Z') }));
const past = new Date('2026-06-01T00:00:00Z');
const future = new Date('2026-07-01T00:00:00Z');

const makeProgress = (overrides: Partial<UserProgress> = {}): UserProgress =>
    userProgress({ kanjiKnowledge: { method: 'kklc', step: 10, kanjiSet: new Set() }, ...overrides });

/**
 * Default fixture has `patternWordIndices: []` (pattern NOT located) so every
 * existing vocab-fallback test below keeps exercising Passes 2-4 unchanged -
 * Pass 1 is only reached with a fixture that actually populates it (see the
 * dedicated "PRIMARY: pattern-word blanking" describe block).
 */
function makeGrammarPoint(overrides: Partial<GrammarPoint> = {}): GrammarPoint {
    return {
        id: 'n5-001',
        title: 'A が いちばん～',
        jlptLevel: 5,
        shortExplanation: 'superlative',
        longExplanation: 'superlative, in detail',
        formation: 'Noun + が + いちばん',
        examples: [{
            jp: 'この中で、寿司が一番好きです。',
            romaji: 'kono naka de sushi ga ichiban suki desu',
            en: 'Of all these, I like sushi the most.',
            patternWordIndices: [],
            words: [
                { surface: 'この', vocabId: null },
                { surface: '中', vocabId: 'v-naka', reading: 'なか' },
                { surface: 'で', vocabId: null },
                { surface: '、', vocabId: null },
                { surface: '寿司', vocabId: 'v-sushi', reading: 'すし' },
                { surface: 'が', vocabId: null },
                { surface: '一番', vocabId: 'v-ichiban', reading: 'いちばん' },
                { surface: '好き', vocabId: 'v-suki', reading: 'すき' },
                { surface: 'です', vocabId: null },
                { surface: '。', vocabId: null },
            ],
        }],
        ...overrides,
    };
}

const makeVocabProgress = (overrides: Partial<VocabProgress> = {}): VocabProgress => vocabProgress({ vocabId: '', ...overrides });

function makeVocab(overrides: Partial<Vocabulary> = {}): Vocabulary {
    return {
        id: 'v-x',
        writtenForm: { kanji: '', alternatives: [], containedKanji: [] },
        reading: { primary: '', alternatives: [] },
        frequency: { kanjiRank: 500 },
        progression: { kklcStep: 0 },
        senses: [],
        ...overrides,
    };
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('selectNextGrammarView', () => {
    it('prioritizes grammarIntroCandidates for queueItem over the due pool', () => {
        const point = makeGrammarPoint();
        const state: Pick<QuizState, 'progress' | 'settings' | 'grammarIntroCandidates' | 'currentGrammarPoint'> = {
            settings: null,
            progress: makeProgress({ grammarQueue: [grammarProgress({ entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } })] }),
            grammarIntroCandidates: [point],
            currentGrammarPoint: null,
        };

        const result = selectNextGrammarView(state, false, now);
        expect(result.queueItem).toEqual({ grammarId: point.id });
    });

    it('sessionState is "review" when a queued grammar point is due', () => {
        const state: Pick<QuizState, 'progress' | 'settings' | 'grammarIntroCandidates' | 'currentGrammarPoint'> = {
            settings: null,
            progress: makeProgress({ grammarQueue: [grammarProgress({ entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } })] }),
            grammarIntroCandidates: [],
            currentGrammarPoint: null,
        };

        expect(selectNextGrammarView(state, false, now).sessionState).toBe('review');
    });

    it('sessionState is "learn" when nothing is due but more grammar can be learned', () => {
        const state: Pick<QuizState, 'progress' | 'settings' | 'grammarIntroCandidates' | 'currentGrammarPoint'> = {
            settings: null,
            progress: makeProgress({ grammarQueue: [], learningQueue: learnedWords() }),
            grammarIntroCandidates: [],
            currentGrammarPoint: null,
        };

        expect(selectNextGrammarView(state, true, now).sessionState).toBe('learn');
    });

    it('sessionState is "waiting" when learning items exist but none are due and nothing more to learn', () => {
        const state: Pick<QuizState, 'progress' | 'settings' | 'grammarIntroCandidates' | 'currentGrammarPoint'> = {
            settings: null,
            progress: makeProgress({ grammarQueue: [grammarProgress({ entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: future } })] }),
            grammarIntroCandidates: [],
            currentGrammarPoint: null,
        };

        const result = selectNextGrammarView(state, false, now);
        expect(result.sessionState).toBe('waiting');
        expect(result.nextReviewAt).toEqual(future);
    });

    it('sessionState is "exhausted" with an empty queue and nothing learnable', () => {
        const state: Pick<QuizState, 'progress' | 'settings' | 'grammarIntroCandidates' | 'currentGrammarPoint'> = {
            settings: null,
            progress: makeProgress({ grammarQueue: [] }),
            grammarIntroCandidates: [],
            currentGrammarPoint: null,
        };

        expect(selectNextGrammarView(state, false, now).sessionState).toBe('exhausted');
    });

    it('shouldShowIntro is true when the loaded point has no matching queue entry yet', () => {
        const point = makeGrammarPoint();
        const state: Pick<QuizState, 'progress' | 'settings' | 'grammarIntroCandidates' | 'currentGrammarPoint'> = {
            settings: null,
            progress: makeProgress({ grammarQueue: [] }),
            grammarIntroCandidates: [],
            currentGrammarPoint: point,
        };

        expect(selectNextGrammarView(state, false, now).shouldShowIntro).toBe(true);
    });

    it('shouldShowIntro is false once the point has been introduced', () => {
        const point = makeGrammarPoint();
        const state: Pick<QuizState, 'progress' | 'settings' | 'grammarIntroCandidates' | 'currentGrammarPoint'> = {
            settings: null,
            progress: makeProgress({ grammarQueue: [grammarProgress({ grammarId: point.id, introductionAt: past })] }),
            grammarIntroCandidates: [],
            currentGrammarPoint: point,
        };

        expect(selectNextGrammarView(state, false, now).shouldShowIntro).toBe(false);
    });
});

describe('computeBlankPlan', () => {
    it('blanks only words resolved to a vocab the user already knows (introduced)', async () => {
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        // Only the word matching vocabId 'v-sushi' (index 4, "寿司") is known.
        expect(plan.blankWordIndices).toEqual([4]);
        expect(plan.readOnly).toBe(false);
    });

    it('accept list always includes at least the surface and embedded reading, even if the vocab fetch fails', async () => {
        vi.spyOn(VocabularyService, 'loadVocab').mockRejectedValue(new Error('network error'));
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        expect(plan.slots[0].accept).toEqual(expect.arrayContaining(['寿司', 'すし']));
        // The word is still credited when answered right.
        expect(plan.slots[0].word?.vocabId).toBe('v-sushi');
    });

    it('extends the accept list with vocab writtenForm/reading alternatives and merged-vocab readings', async () => {
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(makeVocab({
            id: 'v-sushi',
            writtenForm: { kanji: '寿司', alternatives: ['鮨', '鮓'], containedKanji: [] },
            reading: { primary: 'すし', alternatives: ['寿し'] },
            mergedVocabs: [{ id: 'v-alt', isBase: false, originalPrimaryReading: '壽司', originalGlosses: [] }],
        }));

        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        expect(new Set(plan.slots[0].accept)).toEqual(new Set(['寿司', 'すし', '鮨', '鮓', '寿し', '壽司']));
    });

    it('resolves a hint gloss from the vocab senses', async () => {
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(makeVocab({
            id: 'v-sushi',
            senses: [{ pos: [], misc: { rawTags: [] }, glosses: ['sushi'], related: { compounds: [] } }],
        }));

        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        expect(plan.slots[0].gloss).toBe('sushi');
    });

    it('prefers a different example containing a known word over blanking every word in an example with none known (item 5.1)', async () => {
        const point = makeGrammarPoint({
            examples: [
                {
                    jp: '中が好きです。', romaji: 'naka ga suki desu', en: 'I like the inside.', patternWordIndices: [],
                    words: [{ surface: '中', vocabId: 'v-naka', reading: 'なか' }, { surface: '好き', vocabId: 'v-suki', reading: 'すき' }],
                },
                {
                    jp: '寿司が好きです。', romaji: 'sushi ga suki desu', en: 'I like sushi.', patternWordIndices: [],
                    words: [{ surface: '寿司', vocabId: 'v-sushi', reading: 'すし' }, { surface: '好き', vocabId: 'v-suki', reading: 'すき' }],
                },
            ],
        });
        // Only 'v-sushi' (in example index 1) is known - example index 0 has candidates but none known.
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        expect(plan.exampleIndex).toBe(1);
        expect(plan.blankWordIndices).toEqual([0]);
        expect(plan.readOnly).toBe(false);
    });

    it('falls back to a single most-frequent-word blank when no example has a known word (item 5.2)', async () => {
        vi.spyOn(VocabularyService, 'loadVocab').mockImplementation((id: string) => {
            const ranks: Record<string, number> = { 'v-naka': 5000, 'v-sushi': 800, 'v-ichiban': 3000, 'v-suki': 1500 };
            return Promise.resolve(makeVocab({ id, frequency: { kanjiRank: ranks[id] ?? 999999 } }));
        });

        const point = makeGrammarPoint();
        const progress = makeProgress({ learningQueue: [] });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        // 'v-sushi' (index 4) has the lowest (most frequent) kanjiRank among the candidates.
        expect(plan.blankWordIndices).toEqual([4]);
        expect(plan.readOnly).toBe(false);
    });

    it('a vocab entry that exists but was never introduced does not count as known, so the single-blank fallback still applies', async () => {
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(makeVocab());
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: null })],
        });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        expect(plan.blankWordIndices.length).toBe(1);
    });

    it('skips an example with zero blankable words in favor of another example in the same point (item 6)', async () => {
        const point = makeGrammarPoint({
            examples: [
                { jp: 'どれでもいいですか？', romaji: 'dore demo ii desu ka', en: 'Is any of them fine?', patternWordIndices: [], words: [{ surface: 'どれでもいいですか', vocabId: null }] },
                {
                    jp: '寿司が好きです。', romaji: 'sushi ga suki desu', en: 'I like sushi.', patternWordIndices: [],
                    words: [{ surface: '寿司', vocabId: 'v-sushi', reading: 'すし' }],
                },
            ],
        });
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        expect(plan.exampleIndex).toBe(1);
        expect(plan.blankWordIndices).toEqual([0]);
        expect(plan.readOnly).toBe(false);
    });

    it('returns a read-only plan with no blanks when literally no example has a blankable word (item 6)', async () => {
        const point = makeGrammarPoint({
            examples: [
                { jp: 'どれでもいいですか？', romaji: 'dore demo ii desu ka', en: 'Is any of them fine?', patternWordIndices: [], words: [{ surface: 'どれでもいいですか', vocabId: null }] },
                { jp: 'いいですか？', romaji: 'ii desu ka', en: 'Is that fine?', patternWordIndices: [], words: [{ surface: 'いいですか', vocabId: null }] },
            ],
        });

        const plan = (await computeBlankPlan(point, null, 0))!;
        expect(plan.readOnly).toBe(true);
        expect(plan.blankWordIndices).toEqual([]);
        expect(plan.slots).toEqual([]);
    });

    it('returns null when the grammar point has no examples', async () => {
        const point = makeGrammarPoint({ examples: [] });
        expect(await computeBlankPlan(point, null, 0)).toBeNull();
    });

    it('picks a deterministic example index for the same point/reviewCount pair', async () => {
        const point = makeGrammarPoint({
            examples: [
                { jp: 'A', romaji: 'a', en: 'a', patternWordIndices: [], words: [] },
                { jp: 'B', romaji: 'b', en: 'b', patternWordIndices: [], words: [] },
                { jp: 'C', romaji: 'c', en: 'c', patternWordIndices: [], words: [] },
            ],
        });

        const first = await computeBlankPlan(point, null, 3);
        const second = await computeBlankPlan(point, null, 3);
        expect(first).toEqual(second);
    });

    describe('PRIMARY: pattern-word blanking', () => {
        // が (index 5) and 一番 (index 6) are this point's precomputed pattern markers.
        function makePatternPoint(overrides: Partial<GrammarPoint> = {}): GrammarPoint {
            const point = makeGrammarPoint(overrides);
            point.examples[0].patternWordIndices = [5, 6];
            return point;
        }

        it('blanks the pattern markers unconditionally, even with zero known vocab', async () => {
            const point = makePatternPoint();
            const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
            // One input covering both marker tokens - see blankSpansOf.
            expect(plan.blankWordIndices).toEqual([5]);
            expect(plan.blankWordSpans).toEqual([[5, 6]]);
            expect(plan.readOnly).toBe(false);
        });

        it('blanks the pattern markers even with a null progress (unauthenticated/loading state)', async () => {
            const point = makePatternPoint();
            const plan = (await computeBlankPlan(point, null, 0))!;
            expect(plan.blankWordSpans).toEqual([[5, 6]]);
        });

        it('takes priority over vocab-only blanking: known vocab does NOT replace the pattern as the primary target', async () => {
            const point = makePatternPoint();
            // 'v-sushi' (index 4) is known - under the OLD vocab-primary behavior this
            // alone would have been the entire blank set. It must now only be a
            // SECONDARY addition alongside the pattern, never a replacement for it.
            const progress = makeProgress({
                learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
            });

            const plan = (await computeBlankPlan(point, progress, 0))!;
            expect(plan.blankWordSpans.flat()).toContain(5);
            expect(plan.blankWordSpans.flat()).toContain(6);
        });

        it('layers known vocab on top of the pattern as secondary reinforcement, sorted by position', async () => {
            const point = makePatternPoint();
            const progress = makeProgress({
                learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
            });

            const plan = (await computeBlankPlan(point, progress, 0))!;
            // 寿司 (known vocab) is its own input; が + 一番 (the pattern) are one.
            expect(plan.blankWordSpans).toEqual([[4], [5, 6]]);
            // The roles are what let grading treat the pattern and the vocab
            // separately: 寿司 only scales the reward, が/一番 decide the result.
            expect(plan.slots.map(s => s.role)).toEqual(['support', 'core']);
        });

        it('does not double-count a pattern word that also resolves to a known vocab id', async () => {
            const point = makePatternPoint();
            // 一番 (index 6, part of the pattern) is ALSO a known vocab entry.
            const progress = makeProgress({
                learningQueue: [makeVocabProgress({ vocabId: 'v-ichiban', introductionAt: past })],
            });

            const plan = (await computeBlankPlan(point, progress, 0))!;
            expect(plan.blankWordSpans).toEqual([[5, 6]]); // no duplicate index for 一番
        });

        it('leaves unknown vocab pre-filled as context, not blanked, alongside the pattern', async () => {
            const point = makePatternPoint();
            const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
            expect(plan.blankWordSpans.flat()).not.toContain(4); // 寿司 - not known, stays literal
            expect(plan.blankWordSpans.flat()).not.toContain(7); // 好き - not known, stays literal
        });

        it('grades a merged span on the concatenation of its words, not per token', async () => {
            // The bug this fixes: どこ/に/も rendered as three inputs, and there is
            // no way to know which box wants which token. Worse, Submit then
            // needed EVERY input filled, so typing どこにも into the first box and
            // leaving the others empty left the learner unable to submit at all.
            const point = makePatternPoint();
            const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
            const example = point.examples[plan.exampleIndex];
            const joined = plan.blankWordSpans[0].map(i => example.words[i].surface).join('');

            expect(plan.slots).toHaveLength(1);
            expect(plan.slots[0].accept).toContain(joined);
        });

        it('accepts the kana of a merged span that carries a conjugated stem', async () => {
            // Reported: 映画を見に来ました, blank に来まし. The dataset linked 来 to
            // 来 "next" (らい), so the kana answer にきまし graded wrong. With the
            // stem's own reading (き) the merged kana is what the learner types.
            const point = makeGrammarPoint({
                examples: [{
                    jp: '映画を見に来ました。', romaji: '', en: 'I came to watch a movie.',
                    patternWordIndices: [3, 4, 5],
                    words: [
                        { surface: '映画', vocabId: 'v-eiga', reading: 'えいが' },
                        { surface: 'を', vocabId: null },
                        { surface: '見', vocabId: 'v-miru', reading: 'み', baseForm: '見る' },
                        { surface: 'に', vocabId: null },
                        { surface: '来', vocabId: 'v-kuru', reading: 'き', baseForm: '来る' },
                        { surface: 'まし', vocabId: null, baseForm: 'ます' },
                        { surface: 'た', vocabId: null },
                        { surface: '。', vocabId: null },
                    ],
                }],
            });
            const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;

            expect(plan.blankWordSpans).toEqual([[3, 4, 5]]);
            expect(gradePlan(plan, ['にきまし']).slots[0].result).toBe('correct');
            expect(gradePlan(plan, ['に来まし']).slots[0].result).toBe('correct');
        });

        it('carries the example the blanks were computed against', async () => {
            // The variant-rotation bug: computeBlankPlan indexes into the ROTATED
            // realization's examples while the orchestration dispatches the
            // canonical point, so a card rendering point.examples[exampleIndex]
            // applied one sentence's blank indices to a different sentence -
            // blanking the wrong words, hiding others, and (when the realization
            // had more blanks than the canonical had words) leaving an answer slot
            // that could never be filled, which locked Submit forever.
            const point = makePatternPoint();
            const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;

            expect(plan.example).toBeDefined();
            // Every blanked index must exist in the example the plan carries.
            for (const wordIndex of plan.blankWordSpans.flat()) {
                expect(plan.example!.words[wordIndex]).toBeDefined();
            }
            expect(plan.blankWordSpans.flat().length).toBeLessThanOrEqual(plan.example!.words.length);
        });

        it('never merges vocab blanks, with each other or into a pattern run', async () => {
            // Adjacent vocab blanks are separate words that happen to sit side by
            // side, and each is graded on its own - merging them would ask for two
            // words in one box and credit neither.
            const point = makeGrammarPoint();
            point.examples[0].patternWordIndices = [6];
            const progress = makeProgress({
                learningQueue: [
                    makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past }),
                    makeVocabProgress({ vocabId: 'v-ichiban', introductionAt: past }),
                ],
            });

            const plan = (await computeBlankPlan(point, progress, 0))!;
            expect(plan.blankWordSpans.every(span => span.length === 1)).toBe(true);
        });

        it('falls back to vocab-based blanking when the pattern is not located in any example of the point', async () => {
            // Default fixture (no override) has patternWordIndices: [] - Pass 1 must
            // be skipped entirely, falling through to the existing vocab fallback.
            const point = makeGrammarPoint();
            const progress = makeProgress({
                learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
            });

            const plan = (await computeBlankPlan(point, progress, 0))!;
            expect(plan.blankWordIndices).toEqual([4]);
            // No pattern located, so the vocab blank decides the result itself -
            // worst-of-all at full strength - and is still credited as a word.
            expect(plan.slots.map(s => s.role)).toEqual(['core']);
            expect(plan.slots[0].word?.vocabId).toBe('v-sushi');
        });
    });
});

describe('computeBlankPlan - mined sentence productivity selection (issue #73)', () => {
    function makeMinedExample(overrides: Partial<GrammarExample> = {}): GrammarExample {
        return {
            jp: 'これはテストです。',
            romaji: '',
            en: 'This is a test.',
            patternWordIndices: [2],
            words: [
                { surface: 'これ', vocabId: null },
                { surface: 'は', vocabId: null },
                { surface: 'テスト', vocabId: null },
                { surface: 'です', vocabId: null },
            ],
            ...overrides,
        };
    }

    function masteredProduction(): NonNullable<VocabProgress['production']> {
        return {
            memoryStrength: CONSTANTS.srs.formula.mastery.maxMemoryStrength,
            interval: 300,
            difficulty: 0.3,
            lastReviewedAt: past,
            dueDate: future,
            history: [],
        };
    }

    afterEach(() => { vi.restoreAllMocks(); });

    it('reviewCount === 0 stays on curated examples and never even loads the mined pool', async () => {
        const point = makeGrammarPoint();
        const loadMined = vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([makeMinedExample()]);
        const progress = makeProgress({ learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })] });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        expect(loadMined).not.toHaveBeenCalled();
        expect(plan.example).toEqual(point.examples[0]);
    });

    it('on a review (reviewCount >= 1), blanks the pattern plus every known, production-unmastered target word', async () => {
        const point = makeGrammarPoint();
        const mined = makeMinedExample({
            words: [
                { surface: 'これ', vocabId: 'v-a' },
                { surface: 'は', vocabId: null },
                { surface: 'テスト', vocabId: null },
                { surface: 'です', vocabId: null },
            ],
            patternWordIndices: [2],
        });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([mined]);
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-a', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        expect(plan.example).toEqual(mined);
        // index 0 ('v-a', a target) + index 2 (the pattern marker)
        expect(plan.blankWordIndices).toEqual([0, 2]);
        expect(plan.slots.map(s => s.role)).toEqual(['support', 'core']);
    });

    it('excludes a known word whose production is already mastered from targets - it stays visible as context', async () => {
        const point = makeGrammarPoint();
        const mined = makeMinedExample({
            words: [
                { surface: 'これ', vocabId: 'v-a' }, // known, production mastered -> context only
                { surface: 'は', vocabId: null },
                { surface: 'テスト', vocabId: 'v-b' }, // known, production unmastered -> target
                { surface: 'です', vocabId: null },
            ],
            patternWordIndices: [3],
        });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([mined]);
        const progress = makeProgress({
            learningQueue: [
                makeVocabProgress({ vocabId: 'v-a', introductionAt: past, production: masteredProduction() }),
                makeVocabProgress({ vocabId: 'v-b', introductionAt: past }),
            ],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        // v-a (index 0) is excluded; only v-b (index 2, the target) and the pattern (index 3) are blanked.
        expect(plan.blankWordIndices).toEqual([2, 3]);
    });

    it('the readability penalty prefers a shorter, mostly-known sentence over a longer one with the same target count', async () => {
        const readable = makeMinedExample({
            jp: 'READABLE',
            words: [
                { surface: 'これ', vocabId: 'v-a' },
                { surface: 'は', vocabId: null },
                { surface: 'テスト', vocabId: null },
            ],
            patternWordIndices: [2],
        });
        const unreadable = makeMinedExample({
            jp: 'UNREADABLE',
            words: [
                { surface: 'これ', vocabId: 'v-a' },
                { surface: 'あれ', vocabId: 'v-unknown-1' },
                { surface: 'それ', vocabId: 'v-unknown-2' },
                { surface: 'どれ', vocabId: 'v-unknown-3' },
                { surface: 'テスト', vocabId: null },
            ],
            patternWordIndices: [4],
        });
        // Mined pool order deliberately puts the worse sentence first, so a
        // naive "first eligible" pick would get this wrong.
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([unreadable, readable]);
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-a', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        expect(plan.example?.jp).toBe('READABLE');
    });

    it('the most-productive sentence (highest target count) is the one chosen', async () => {
        // Same length (and so the same length band), 0 unknowns either way: the
        // target count is what decides between them.
        const oneTarget = makeMinedExample({
            jp: 'ONE_TARGET',
            words: [{ surface: 'これ', vocabId: 'v-a' }],
            patternWordIndices: [],
        });
        const twoTargets = makeMinedExample({
            jp: 'TWO_TARGET',
            words: [{ surface: 'これ', vocabId: 'v-a' }, { surface: 'それ', vocabId: 'v-b' }],
            patternWordIndices: [],
        });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([oneTarget, twoTargets]);
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [
                makeVocabProgress({ vocabId: 'v-a', introductionAt: past }),
                makeVocabProgress({ vocabId: 'v-b', introductionAt: past }),
            ],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        expect(plan.example?.jp).toBe('TWO_TARGET');
    });

    it('keeps the same sentence across reviews while the learner state is unchanged, even on an exact tie', async () => {
        const a = makeMinedExample({ jp: 'A', words: [{ surface: 'これ', vocabId: 'v-a' }], patternWordIndices: [] });
        const b = makeMinedExample({ jp: 'B', words: [{ surface: 'これ', vocabId: 'v-a' }], patternWordIndices: [] });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([a, b]);
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-a', introductionAt: past })],
        });

        const picks = new Set<string | undefined>();
        for (const reviewCount of [1, 2, 3, 7]) {
            picks.add((await computeBlankPlan(point, progress, reviewCount))!.example?.jp);
        }
        // Stickiness: the review count never reshuffles the pick, only the learner's vocab does.
        expect(picks.size).toBe(1);
        expect(['A', 'B']).toContain([...picks][0]);
    });

    it('a pattern-marker word is never scored as a vocab target', async () => {
        // Only word is the pattern marker, and it is a known word: no target left, so curated fallback.
        const mined = makeMinedExample({
            words: [{ surface: 'これ', vocabId: 'v-a' }],
            patternWordIndices: [0],
        });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([mined]);
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-a', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        expect(plan.example).toEqual(point.examples[0]);
    });

    it('falls back to curated examples when no mined sentence has any target', async () => {
        const mined = makeMinedExample({
            words: [{ surface: 'これ', vocabId: 'v-unknown' }], // not known at all -> not a target
            patternWordIndices: [],
        });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([mined]);
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        expect(plan.example).toEqual(point.examples[0]);
    });

    it('falls back to curated examples when there is no mined pool at all', async () => {
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue(null);
        const point = makeGrammarPoint();
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-sushi', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        expect(plan.example).toEqual(point.examples[0]);
    });
});

describe('computeBlankPlan - curated examples compete with the mined pool (issue #85)', () => {
    function makePatternExample(overrides: Partial<GrammarExample> = {}): GrammarExample {
        return {
            jp: 'SHORT',
            romaji: '',
            en: 'short',
            patternWordIndices: [1],
            words: [
                { surface: 'A', vocabId: 'v-a' },
                { surface: 'B', vocabId: null },
            ],
            ...overrides,
        };
    }

    afterEach(() => { vi.restoreAllMocks(); });

    it('a clean short curated example beats a longer mined one with the same unknown weight', async () => {
        const curated = makePatternExample({ jp: 'SHORT' }); // length 5, band 1
        const mined = makePatternExample({ jp: 'A_MUCH_LONGER_MINED_SENTENCE' }); // length 28, band 3
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([mined]);

        const point = makeGrammarPoint({ examples: [curated] });
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-a', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        expect(plan.example).toEqual(curated);
    });

    it('a mined one still wins when it is the most comprehensible', async () => {
        // The curated example carries a genuinely unknown resolved word (v-unknown);
        // the mined one is clean. Unknown weight decides regardless of source.
        const curated = makePatternExample({
            jp: 'CURATED',
            words: [
                { surface: 'A', vocabId: 'v-a' },
                { surface: 'C', vocabId: 'v-unknown' },
                { surface: 'B', vocabId: null },
            ],
            patternWordIndices: [2],
        });
        const mined = makePatternExample({ jp: 'MINED' });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([mined]);

        const point = makeGrammarPoint({ examples: [curated] });
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-a', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        expect(plan.example).toEqual(mined);
    });

    it('with no target anywhere in either source, falls back to the existing curated passes', async () => {
        // v-mastered is introduced but production-mastered - it counts as
        // 'context', never as a target - so neither source has a single
        // eligible candidate and selectProductivePlan must return null.
        const curated = makePatternExample({
            jp: 'CURATED',
            words: [
                { surface: 'A', vocabId: 'v-mastered' },
                { surface: 'B', vocabId: null },
            ],
            patternWordIndices: [1],
        });
        const mined = makePatternExample({
            jp: 'MINED',
            words: [{ surface: 'B', vocabId: null }],
            patternWordIndices: [0],
        });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([mined]);

        const point = makeGrammarPoint({ examples: [curated] });
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({
                vocabId: 'v-mastered',
                introductionAt: past,
                production: {
                    memoryStrength: CONSTANTS.srs.formula.mastery.maxMemoryStrength,
                    interval: 300,
                    difficulty: 0.3,
                    lastReviewedAt: past,
                    dueDate: future,
                    history: [],
                },
            })],
        });

        const plan = (await computeBlankPlan(point, progress, 1))!;
        // computeBlankPlanFor's Pass 1 blanks the pattern unconditionally, plus
        // v-mastered as secondary reinforcement since it's KNOWN (introduced) -
        // that pass only checks introductionAt, not production mastery.
        expect(plan.example).toEqual(curated);
        expect(plan.blankWordIndices).toEqual([0, 1]);
        expect(plan.slots.map(s => s.role)).toEqual(['support', 'core']);
    });
});

describe('wrong conjugation of the right verb', () => {
    // The sentence needs 思っ (te-form stem); 思う/おもう are the dictionary forms.
    // They used to sit in the ideal accept-list, so answering the dictionary form
    // scored full marks even though the conjugation is much of what is being tested.
    const inflectedSlots = [answerSlot({ accept: ['思っ', 'おもっ'], near: ['思う', 'おもう'] })];

    it('grades the required inflected form as correct', () => {
        expect(gradeSlots(inflectedSlots, ['思っ'], [0]).slots[0].result).toBe('correct');
        expect(gradeSlots(inflectedSlots, ['おもっ'], [0]).slots[0].result).toBe('correct');
    });

    it('gives partial credit for the right verb in the wrong conjugation', () => {
        expect(gradeSlots(inflectedSlots, ['思う'], [0]).slots[0].result).toBe('minor_error');
        expect(gradeSlots(inflectedSlots, ['おもう'], [0]).slots[0].result).toBe('minor_error');
    });

    it('still grades an unrelated verb as wrong', () => {
        expect(gradeSlots(inflectedSlots, ['たべる'], [0]).slots[0].result).toBe('wrong');
    });

    it('leaves an uninflected word fully correct in any of its writings', () => {
        // No minor tier is built when the occurrence is not inflected, so writing a
        // noun in kana instead of kanji stays correct rather than becoming a near miss.
        const nounSlots = [answerSlot({ accept: ['寿司', 'すし'] })];
        expect(gradeSlots(nounSlots, ['すし'], [0]).slots[0].result).toBe('correct');
    });
});

describe('conjugated blanks: kana accepted, other forms of a vocab word are minor (issue #95)', () => {
    const taberu = makeVocab({
        id: 'v-taberu',
        writtenForm: { kanji: '食べる', alternatives: [], containedKanji: ['食'] },
        reading: { primary: 'たべる', alternatives: [] },
        senses: [{ pos: ['v1', 'vt'], glosses: ['to eat'], misc: { rawTags: [] }, related: { compounds: [] } }],
    });
    const yasai = makeVocab({
        id: 'v-yasai',
        writtenForm: { kanji: '野菜', alternatives: [], containedKanji: ['野', '菜'] },
        reading: { primary: 'やさい', alternatives: [] },
        senses: [{ pos: ['n'], glosses: ['vegetable'], misc: { rawTags: [] }, related: { compounds: [] } }],
    });

    // 野菜を食べたら？ with 食べ carrying the LEMMA reading, as the compiled data often does.
    const pointWith = (patternWordIndices: number[]) => makeGrammarPoint({
        examples: [{
            jp: '野菜を食べたら？',
            romaji: 'yasai o tabetara',
            en: 'Why not eat vegetables?',
            patternWordIndices,
            words: [
                { surface: '野菜', vocabId: 'v-yasai', reading: 'やさい' },
                { surface: 'を', vocabId: null },
                { surface: '食べ', vocabId: 'v-taberu', reading: 'たべる', baseForm: '食べる' },
                { surface: 'たら', vocabId: null },
                { surface: '？', vocabId: null },
            ],
        }],
    });
    const progress = makeProgress({
        learningQueue: [
            makeVocabProgress({ vocabId: 'v-taberu', introductionAt: past }),
            makeVocabProgress({ vocabId: 'v-yasai', introductionAt: past }),
        ],
    });

    const mockVocab = () => vi.spyOn(VocabularyService, 'loadVocab')
        .mockImplementation((id: string) => Promise.resolve(id === 'v-taberu' ? taberu : yasai));

    async function vocabBlankPlan() {
        mockVocab();
        const plan = (await computeBlankPlan(pointWith([3]), progress, 0))!;
        const blank = plan.blankWordIndices.indexOf(2);
        expect(plan.slots[blank].word?.vocabId).toBe('v-taberu');
        const grade = (input: string) => {
            const answers = plan.blankWordIndices.map((_, i) => (i === blank ? input : plan.slots[i].accept[0]));
            return gradePlan(plan, answers, []).slots[blank].result;
        };
        return { plan, blank, grade };
    }

    it('grades the conjugated surface correct in kanji and in kana', async () => {
        const { grade } = await vocabBlankPlan();
        expect(grade('食べ')).toBe('correct');
        expect(grade('たべ')).toBe('correct');
    });

    it('no longer treats the lemma reading stored on the word as an ideal answer', async () => {
        const { plan, blank, grade } = await vocabBlankPlan();
        expect(plan.slots[blank].accept).not.toContain('たべる');
        expect(grade('たべる')).toBe('minor_error');
        expect(grade('食べる')).toBe('minor_error');
    });

    it('grades another form of the same vocab word as a minor error, a different word as wrong', async () => {
        const { grade } = await vocabBlankPlan();
        expect(grade('食べた')).toBe('minor_error');
        expect(grade('たべて')).toBe('minor_error');
        expect(grade('野菜')).toBe('wrong');
    });

    it('accepts kana on a conjugated PATTERN blank, and grades another conjugation a minor error (right formation, wrong conjugation)', async () => {
        mockVocab();
        const plan = (await computeBlankPlan(pointWith([2]), progress, 0))!;
        const blank = plan.blankWordIndices.indexOf(2);
        // A marker practises the point, so it credits no word.
        expect(plan.slots[blank].word?.vocabId).toBeUndefined();
        // Pattern markers now carry their lemma (issue #95 had nulled it), so a wrong
        // conjugation of the right word is a near miss rather than flat wrong. Only the
        // conjugation drill (a separate plan whose slot has no word) stays strict.
        expect(plan.slots[blank].word?.lemma ?? null).not.toBeNull();
        const grade = (input: string) => {
            const answers = plan.blankWordIndices.map((_, i) => (i === blank ? input : plan.slots[i].accept[0]));
            return gradePlan(plan, answers, []).slots[blank].result;
        };
        expect(grade('たべ')).toBe('correct');
        expect(grade('食べた')).toBe('minor_error'); // another form of 食べる: partial credit
        expect(grade('野菜')).toBe('wrong');          // a different word is still wrong
    });

    it('leaves an uninflected vocab blank unchanged', async () => {
        const { plan } = await vocabBlankPlan();
        const yasaiBlank = plan.blankWordIndices.indexOf(0);
        expect(new Set(plan.slots[yasaiBlank].accept)).toEqual(new Set(['野菜', 'やさい']));
    });

    describe('a near-synonym typed in a blank', () => {
        const withSynonym: Vocabulary = { ...taberu, synonyms: [{ id: 'v-kuu', relation: 'interchangeable', shared: ['eat'], w: ['食う'], r: ['くう'], pos: ['v5u'] }] };
        const mockSynonyms = () => vi.spyOn(VocabularyService, 'loadVocab')
            .mockImplementation((id: string) => Promise.resolve(id === 'v-taberu' ? withSynonym : yasai));

        it('is graded against the sentence on a word blank, exactly as a production card would', async () => {
            mockSynonyms();
            const plan = (await computeBlankPlan(pointWith([3]), progress, 0))!;
            const blank = plan.blankWordIndices.indexOf(2);
            expect(plan.slots[blank].word?.candidates.map(s => s.vocabId)).toEqual(['v-kuu']);

            const answers = plan.blankWordIndices.map((_, i) => (i === blank ? '食う' : plan.slots[i].accept[0]));
            const graded = gradePlan(plan, answers, []);
            // "Why not eat vegetables?" uses the meaning the two words share.
            expect(graded.slots[blank]).toMatchObject({ result: 'correct', synonym: { vocabId: 'v-kuu', outcome: 'correct' } });
            expect(graded.overall).toBe('correct');
            expect(graded.autoAdvance).toBe(false);
        });

        it('is never looked for on a pattern marker: another word there is wrong', async () => {
            mockSynonyms();
            const plan = (await computeBlankPlan(pointWith([2]), progress, 0))!;
            expect(plan.slots[plan.blankWordIndices.indexOf(2)].word?.candidates).toEqual([]);
        });
    });

    it('grades a multi-token pattern marker in its plain form correct and in another tense a minor error (ある, あった for あります)', async () => {
        const hon = makeVocab({
            id: 'v-hon',
            writtenForm: { kanji: '本', alternatives: [], containedKanji: ['本'] },
            reading: { primary: 'ほん', alternatives: [] },
            senses: [{ pos: ['n'], glosses: ['book'], misc: { rawTags: [] }, related: { compounds: [] } }],
        });
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(hon);

        // あります tokenized as あり (base ある, no vocab id) + ます, exactly as the
        // compiled dataset does: a multi-token pattern marker with no resolved vocab.
        const point = makeGrammarPoint({
            examples: [{
                jp: '本があります。',
                romaji: 'hon ga arimasu',
                en: 'There is a book.',
                patternWordIndices: [2, 3],
                words: [
                    { surface: '本', vocabId: 'v-hon', reading: 'ほん' },
                    { surface: 'が', vocabId: null },
                    { surface: 'あり', vocabId: null, baseForm: 'ある' },
                    { surface: 'ます', vocabId: null },
                    { surface: '。', vocabId: null },
                ],
            }],
        });
        const progress = makeProgress({
            learningQueue: [makeVocabProgress({ vocabId: 'v-hon', introductionAt: past })],
        });

        const plan = (await computeBlankPlan(point, progress, 0))!;
        const span = plan.blankWordSpans.findIndex(s => s.includes(2));
        expect(span).toBeGreaterThanOrEqual(0);
        expect(plan.slots[span].role).toBe('core');

        const grade = (input: string) => {
            const answers = plan.slots.map((slot, i) => (i === span ? input : slot.accept[0]));
            return gradePlan(plan, answers, []).slots[span].result;
        };
        expect(grade('あります')).toBe('correct');
        expect(grade('ある')).toBe('correct'); // only politeness differs, and the point asks for no register
        expect(grade('あった')).toBe('minor_error'); // right formation, another tense
        expect(grade('ねこ')).toBe('wrong');
    });

    it('grades the marker in its other politeness correct and in another conjugation a minor error, its particle kept (がある, がありません for があります, reported)', async () => {
        // n5-064's own shape: が, あり and ます are one pattern span, so the blank wants
        // があります; ある links to no vocab entry, so its conjugation is read off あり.
        const point = makeGrammarPoint({
            examples: [{
                jp: '教室に机があります。',
                romaji: 'kyoushitsu ni tsukue ga arimasu',
                en: 'There is a desk in the classroom.',
                patternWordIndices: [3, 4, 5],
                words: [
                    { surface: '教室', vocabId: 'v-kyoushitsu', reading: 'きょうしつ' },
                    { surface: 'に', vocabId: null },
                    { surface: '机', vocabId: 'v-tsukue', reading: 'つくえ' },
                    { surface: 'が', vocabId: null },
                    { surface: 'あり', vocabId: null, baseForm: 'ある' },
                    { surface: 'ます', vocabId: null },
                    { surface: '。', vocabId: null },
                ],
            }],
        });
        const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
        expect(plan.blankWordSpans).toEqual([[3, 4, 5]]);

        const grade = (input: string) => gradePlan(plan, [input], []).slots[0].result;
        expect(grade('があります')).toBe('correct');
        // Only politeness changed: the point asks for no register, so the sense is right.
        expect(grade('がある')).toBe('correct');
        for (const other of ['がありません', 'があった', 'がありました', 'がない']) expect(grade(other)).toBe('minor_error');
        // The particle is part of the construction.
        expect(grade('ある')).toBe('wrong');
        expect(grade('がいる')).toBe('wrong');
        expect(grade('ねこ')).toBe('wrong');
    });

    it('grades a verb ending the marker in its dictionary form in another conjugation, politeness aside, a minor error (ことがある)', async () => {
        const point = makeGrammarPoint({
            examples: [{
                jp: '日本に行ったことがある。',
                romaji: 'nihon ni itta koto ga aru',
                en: 'I have been to Japan.',
                patternWordIndices: [3, 4, 5],
                words: [
                    { surface: '日本', vocabId: 'v-nihon', reading: 'にほん' },
                    { surface: 'に', vocabId: null },
                    { surface: '行った', vocabId: 'v-iku', reading: 'いった', baseForm: '行く' },
                    { surface: 'こと', vocabId: null },
                    { surface: 'が', vocabId: null },
                    { surface: 'ある', vocabId: null },
                    { surface: '。', vocabId: null },
                ],
            }],
        });
        const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
        expect(plan.blankWordSpans).toEqual([[3, 4, 5]]);

        const grade = (input: string) => gradePlan(plan, [input], []).slots[0].result;
        expect(grade('ことがある')).toBe('correct');
        expect(grade('ことがあります')).toBe('correct');
        expect(grade('ことがあった')).toBe('minor_error');
        expect(grade('ことがする')).toBe('wrong');
    });

    it('conjugates a marker verb from its vocab entry when it has one, in kanji or in kana (に行きます)', async () => {
        const iku = makeVocab({
            id: 'v-iku',
            writtenForm: { kanji: '行く', alternatives: [], containedKanji: ['行'] },
            reading: { primary: 'いく', alternatives: [] },
            senses: [{ pos: ['v5k-s', 'vi'], glosses: ['to go'], misc: { rawTags: [] }, related: { compounds: [] } }],
        });
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(iku);
        const point = makeGrammarPoint({
            examples: [{
                jp: '学校に行きます。',
                romaji: 'gakkou ni ikimasu',
                en: 'I go to school.',
                patternWordIndices: [1, 2, 3],
                words: [
                    { surface: '学校', vocabId: 'v-gakkou', reading: 'がっこう' },
                    { surface: 'に', vocabId: null },
                    { surface: '行き', vocabId: 'v-iku', reading: 'いき', baseForm: '行く' },
                    { surface: 'ます', vocabId: null },
                    { surface: '。', vocabId: null },
                ],
            }],
        });
        const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
        expect(plan.blankWordSpans).toEqual([[1, 2, 3]]);

        const grade = (input: string) => gradePlan(plan, [input], []).slots[0].result;
        expect(grade('に行きます')).toBe('correct');
        expect(grade('にいく')).toBe('correct');
        expect(grade('に行った')).toBe('minor_error');
        expect(grade('にいかない')).toBe('minor_error');
        expect(grade('に来た')).toBe('wrong');
    });

    it('keeps the other politeness a minor error when the card asks for a register', async () => {
        const point = makeGrammarPoint({
            formalityLevel: 'polite',
            examples: [{
                jp: '教室に机があります。',
                romaji: 'kyoushitsu ni tsukue ga arimasu',
                en: 'There is a desk in the classroom.',
                patternWordIndices: [3, 4, 5],
                words: [
                    { surface: '教室', vocabId: 'v-kyoushitsu', reading: 'きょうしつ' },
                    { surface: 'に', vocabId: null },
                    { surface: '机', vocabId: 'v-tsukue', reading: 'つくえ' },
                    { surface: 'が', vocabId: null },
                    { surface: 'あり', vocabId: null, baseForm: 'ある' },
                    { surface: 'ます', vocabId: null },
                    { surface: '。', vocabId: null },
                ],
            }],
        });
        const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
        expect(gradePlan(plan, ['がある'], []).slots[0].result).toBe('minor_error');
    });
});

describe('grading a grammar card', () => {
    const blankSlots = [answerSlot({ accept: ['すし', '寿司', '鮨', '鮓'] })];

    it('grades a kanji-form answer, a variant-spelling answer, and a reading answer all as correct for the same blank', () => {
        expect(gradeSlots(blankSlots, ['寿司'], [0]).overall).toBe('correct');
        expect(gradeSlots(blankSlots, ['鮨'], [0]).overall).toBe('correct');
        expect(gradeSlots(blankSlots, ['すし'], [0]).overall).toBe('correct');
    });

    it('grades an unrelated answer as wrong', () => {
        const result = gradeSlots(blankSlots, ['ねこ'], [0]);
        expect(result.overall).toBe('wrong');
        expect(result.slots.map(s => s.result)).toEqual(['wrong']);
    });

    it('a blank with hintLevel >= 2 grades as minor_error regardless of what was typed', () => {
        const result = gradeSlots(blankSlots, ['garbage'], [2]);
        expect(result.slots.map(s => s.result)).toEqual(['minor_error']);
        expect(result.slots.map(s => s.shown)).toEqual(['すし']);
        expect(result.overall).toBe('minor_error');
    });

    it('an empty blank grades as pass: a deliberate skip, not a wrong guess', () => {
        // Was 'wrong' while Submit required every blank filled, when an empty blank
        // could only mean a broken card. Submitting with blanks left empty is now a
        // supported way to say "I do not know this one" (submitsEmpty in useExerciseTurn), so it
        // grades as the same skip a literally typed "pass" gives, and the accepted
        // form is revealed in the feedback.
        const result = gradeSlots(blankSlots, [''], [0]);
        expect(result.slots[0].result).toBe('pass');
        expect(result.overall).toBe('pass');
    });

    it('grades a whitespace-only blank as a skip too', () => {
        expect(gradeSlots(blankSlots, ['   '], [0]).slots[0].result).toBe('pass');
    });

    it('still reveals the accepted form for a skipped blank', () => {
        // The point of allowing an empty submit: the learner sees what it should have
        // been, which is what they were reaching for the hint button to get.
        const result = gradeSlots(blankSlots, [''], [0]);
        expect(result.slots.map(s => s.shown)[0]).toBe('すし');
    });

    describe('worst-of precedence: wrong > pass > minor_error > correct', () => {
        const twoBlankSlots = [answerSlot({ accept: ['すし'] }), answerSlot({ accept: ['なか'] })];

        it('wrong beats a revealed (minor_error) blank', () => {
            const result = gradeSlots(twoBlankSlots, ['ねこ', 'anything'], [0, 2]);
            expect(result.slots[1].result).toBe('minor_error');
            expect(result.overall).toBe('wrong');
        });

        it('wrong beats pass', () => {
            // Typing the literal word "pass" grades that blank as 'pass' independently
            // of the hint system (matchAnswer) - still reachable even
            // though a revealed hint no longer forces 'pass' itself.
            const result = gradeSlots(twoBlankSlots, ['ねこ', 'pass'], [0, 0]);
            expect(result.slots[1].result).toBe('pass');
            expect(result.overall).toBe('wrong');
        });

        it('pass beats minor_error', () => {
            const result = gradeSlots(twoBlankSlots, ['すしい', 'pass'], [0, 0]);
            expect(result.slots[0].result).toBe('minor_error');
            expect(result.slots[1].result).toBe('pass');
            expect(result.overall).toBe('pass');
        });

        it('pass beats correct', () => {
            const result = gradeSlots(twoBlankSlots, ['すし', 'pass'], [0, 0]);
            expect(result.slots[0].result).toBe('correct');
            expect(result.overall).toBe('pass');
        });

        it('a revealed (minor_error) blank beats correct', () => {
            const result = gradeSlots(twoBlankSlots, ['すし', 'anything'], [0, 2]);
            expect(result.slots[0].result).toBe('correct');
            expect(result.slots[1].result).toBe('minor_error');
            expect(result.overall).toBe('minor_error');
        });

        it('all correct grades overall correct', () => {
            const result = gradeSlots(twoBlankSlots, ['すし', 'なか'], [0, 0]);
            expect(result.overall).toBe('correct');
        });
    });

    describe('pattern decides the result; vocab only scales the reward (issue #33 follow-up)', () => {
        // blank 0 = grammar pattern marker, blank 1 = vocab reinforcement.
        const slots = [answerSlot({ accept: ['いちばん'] }), answerSlot({ accept: ['すし'], role: 'support' })];

        it('pattern correct + vocab wrong stays a success (correct), never wrong', () => {
            const result = gradeSlots(slots, ['いちばん', 'ねこ'], [0, 0]);
            expect(result.slots.map(s => s.result)).toEqual(['correct', 'wrong']);
            expect(result.overall).toBe('correct');
        });

        it('pattern wrong is wrong even when every vocab blank is right', () => {
            const result = gradeSlots(slots, ['ちがう', 'すし'], [0, 0]);
            expect(result.overall).toBe('wrong');
            expect(result.strengthModifier).toBe(1);
        });

        it('a missed vocab blank reduces the strength gain but not below the floor', () => {
            const bothMissed = gradeSlots(slots, ['いちばん', 'ねこ'], [0, 0]);
            expect(bothMissed.strengthModifier).toBe(0.5); // 1 pattern ok, 0/1 vocab -> floor

            const bothRight = gradeSlots(slots, ['いちばん', 'すし'], [0, 0]);
            expect(bothRight.strengthModifier).toBe(1); // all vocab right -> full gain
        });

        it('partial vocab success scales the coefficient linearly between floor and 1', () => {
            const twoVocab = [answerSlot({ accept: ['いちばん'] }), answerSlot({ accept: ['すし'], role: 'support' }), answerSlot({ accept: ['なか'], role: 'support' })];
            const result = gradeSlots(twoVocab, ['いちばん', 'すし', 'ねこ'], [0, 0, 0]);
            expect(result.overall).toBe('correct');
            expect(result.strengthModifier).toBe(0.75); // floor 0.5 + 0.5 * (1/2)
        });

        it('with no vocab blanks the coefficient is a full 1', () => {
            const patternOnly = [answerSlot({ accept: ['いちばん'] })];
            const result = gradeSlots(patternOnly, ['いちばん'], [0]);
            expect(result.strengthModifier).toBe(1);
        });
    });
});

describe('selectCurrentGrammarProgress', () => {
    it('returns null without a currentGrammarPoint', () => {
        expect(selectCurrentGrammarProgress({ currentGrammarPoint: null, progress: makeProgress() })).toBeNull();
    });

    it('finds the matching GrammarProgress by id', () => {
        const point = makeGrammarPoint();
        const gp = grammarProgress({ grammarId: point.id });
        const result = selectCurrentGrammarProgress({ currentGrammarPoint: point, progress: makeProgress({ grammarQueue: [gp] }) });
        expect(result).toBe(gp);
    });
});

describe('selectNextGrammarSessionPreview', () => {
    it('buckets retries, new, and review as mutually exclusive, retries taking precedence', () => {
        const progress = makeProgress({
            grammarQueue: [
                grammarProgress({ grammarId: 'retry-1', needsRetry: true, totalReviews: 1 }),
                grammarProgress({ grammarId: 'new-1', totalReviews: 0, entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } }),
                grammarProgress({ grammarId: 'review-1', totalReviews: 1, entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } }),
                grammarProgress({ grammarId: 'graduated-1', stage: 'graduated', totalReviews: 5 }),
            ],
        });

        const preview = selectNextGrammarSessionPreview({ progress, settings: null }, now);
        expect(preview).toMatchObject({ review: 1, new: 1, retries: 1 });
    });

    it('is all-zero without progress, grammar shut', () => {
        const preview = selectNextGrammarSessionPreview({ progress: null, settings: null }, now);
        expect(preview).toMatchObject({ review: 0, new: 0, retries: 0 });
        expect(preview.firstStep.grammarOpen).toBe(false);
    });
});

describe('words before grammar (issue #279)', () => {
    const fresh = (learned: number) => ({
        settings: null,
        progress: makeProgress({ grammarQueue: [], learningQueue: learnedWords(learned) }),
        grammarIntroCandidates: [],
        currentGrammarPoint: null,
        grammarSession: null,
    });

    it('introduces no grammar under the threshold, and the hub preview agrees', () => {
        const state = fresh(CONSTANTS.srs.grammar.wordsBeforeGrammar - 1);
        // More grammar exists, but the session does not offer to learn it...
        expect(selectNextGrammarView(state, true, now).sessionState).toBe('exhausted');
        expect(selectGrammarSessionStats(state, true, now).moreNew).toBe(false);
        // ...and the hub shows grammar shut, with the way to it.
        const preview = selectNextGrammarSessionPreview(state, now);
        expect(preview.firstStep).toMatchObject({ grammarOpen: false, learned: CONSTANTS.srs.grammar.wordsBeforeGrammar - 1 });
        expect(preview.new).toBe(0);
    });

    it('opens at the threshold, in the session and on the hub alike', () => {
        const state = fresh(CONSTANTS.srs.grammar.wordsBeforeGrammar);
        expect(selectNextGrammarView(state, true, now).sessionState).toBe('learn');
        expect(selectGrammarSessionStats(state, true, now).moreNew).toBe(true);
        expect(selectNextGrammarSessionPreview(state, now).firstStep).toMatchObject({ grammarOpen: true, grammarUnstarted: true });
    });
});

describe('collectActionableGrammarIds', () => {
    it('includes a due point and a needsRetry point, excludes not-yet-due and graduated', () => {
        const queue: GrammarProgress[] = [
            grammarProgress({ grammarId: 'due', entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } }),
            grammarProgress({ grammarId: 'retry', needsRetry: true, entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: future } }),
            grammarProgress({ grammarId: 'not-due', entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: future } }),
            grammarProgress({ grammarId: 'graduated', stage: 'graduated', needsRetry: true, entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } }),
        ];

        expect(collectActionableGrammarIds(queue, null, now).sort()).toEqual(['due', 'retry'].sort());
    });
});

describe('selectGrammarSessionStats', () => {
    function stateWith(queue: GrammarProgress[], committed: string[]) {
        return { progress: makeProgress({ grammarQueue: queue }), settings: null, grammarSession: { committed } };
    }

    it('returns zeros without progress', () => {
        const stats = selectGrammarSessionStats({ progress: null, settings: null, grammarSession: null }, false, now);
        expect(stats).toEqual({ done: 0, total: 0, retriesPending: 0, waiting: 0, moreNew: false });
    });

    it('total is the committed set size; done counts committed points no longer actionable', () => {
        const stillDue = grammarProgress({ grammarId: 'a', entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } });
        const answered = grammarProgress({ grammarId: 'b', entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: future } });
        const state = stateWith([stillDue, answered], ['a', 'b']);

        const stats = selectGrammarSessionStats(state, false, now);
        expect(stats.total).toBe(2);
        expect(stats.done).toBe(1); // only 'b' (answered) is no longer actionable
    });

    it('retriesPending counts committed points currently awaiting a retry', () => {
        const retrying = grammarProgress({ grammarId: 'a', needsRetry: true, entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } });
        const state = stateWith([retrying], ['a']);

        const stats = selectGrammarSessionStats(state, false, now);
        expect(stats.done).toBe(0);
        expect(stats.retriesPending).toBe(1);
    });

    it('waiting counts actionable points that were NOT committed (came due mid-session)', () => {
        const midSessionArrival = grammarProgress({ grammarId: 'c', introductionAt: past, entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, dueDate: past } });
        const state = stateWith([midSessionArrival], []);

        const stats = selectGrammarSessionStats(state, true, now);
        expect(stats.total).toBe(0);
        expect(stats.waiting).toBe(1);
        expect(stats.moreNew).toBe(true);
    });
});

describe('computeConjugationPlan / computeBlankPlan for inflection points', () => {
    const tePoint: GrammarPoint = {
        id: 'n5-046',
        title: 'Verb て～',
        jlptLevel: 5,
        kind: 'inflection' as const,
        derives: 'て-form',
        shortExplanation: '', longExplanation: '', formation: '',
        examples: [{ jp: '待って', romaji: '', en: '', words: [{ surface: '待って', vocabId: null }], patternWordIndices: [0] }],
    };

    const conjugations = {
        'n5-046': {
            form: 'te' as const,
            formLabel: 'て-form',
            items: [
                { vocabId: 'v1', lemma: '飲む', lemmaReading: 'のむ', target: '飲んで', targetReading: 'のんで', wordClass: 'godan' as const },
                { vocabId: 'v2', lemma: '書く', lemmaReading: 'かく', target: '書いて', targetReading: 'かいて', wordClass: 'godan' as const },
                { vocabId: 'v3', lemma: 'する', lemmaReading: 'する', target: 'して', targetReading: 'して', wordClass: 'irregular' as const },
            ],
        },
    };

    afterEach(() => { vi.restoreAllMocks(); });

    it('serves a conjugation drill instead of a sentence cloze', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);

        const plan = await computeBlankPlan(tePoint, null, 0);

        expect(plan?.conjugation).toBeDefined();
        expect(plan?.conjugation?.formLabel).toBe('て-form');
        // One blank, and it decides the point's result - the derivation IS the point.
        expect(plan?.blankWordIndices).toEqual([0]);
        expect(plan?.slots.map(s => s.role)).toEqual(['core']);
        expect(plan?.readOnly).toBe(false);
    });

    it('accepts both the kanji and the kana form of the answer', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);

        const plan = await computeBlankPlan(tePoint, null, 0);
        const accepted = plan!.slots[0].accept;

        expect(accepted).toContain(plan!.conjugation!.target);
        // Whichever item was picked, its reading is accepted too.
        const item = conjugations['n5-046'].items.find(i => i.target === plan!.conjugation!.target)!;
        expect(accepted).toContain(item.targetReading);
    });

    it('includes dataset-marked alternatives in the accept list', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n4-020': {
                form: 'causative-passive' as const,
                formLabel: 'causative-passive',
                items: [{
                    vocabId: 'v1', lemma: '書く', lemmaReading: 'かく',
                    target: '書かせられる', targetReading: 'かかせられる',
                    // Both are standard Japanese; the contracted one is commoner in speech.
                    alternatives: ['書かされる', 'かかされる'],
                    wordClass: 'godan' as const,
                }],
            },
        });

        const point: GrammarPoint = { ...tePoint, id: 'n4-020' };
        const plan = await computeBlankPlan(point, null, 0);

        expect(plan!.slots[0].accept).toEqual(expect.arrayContaining(['書かせられる', 'かかせられる', '書かされる', 'かかされる']));
    });

    it('carries a solved model pair from the same point on the first review only, never the asked item', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);

        for (let review = 0; review < CONSTANTS.srs.grammar.modelPairReviews; review++) {
            const plan = await computeConjugationPlan(tePoint, review);
            const exercise = grammarExercise(tePoint, plan!);
            if (exercise.kind !== 'conjugation') throw new Error('expected the drill');
            const { model, lemma } = exercise.prompt;
            expect(model).toBeDefined();
            expect(model!.lemma).not.toBe(lemma);
            // From the same point's items, solved.
            expect(conjugations['n5-046'].items.some(i => i.lemma === model!.lemma && i.target === model!.target)).toBe(true);
            // Of the asked word's class when the point has another of it (飲む beside 書く).
            if (lemma !== 'する') expect(model!.lemma).not.toBe('する');
        }

        const later = await computeConjugationPlan(tePoint, CONSTANTS.srs.grammar.modelPairReviews);
        expect(later!.conjugation!.model).toBeUndefined();
    });

    it('picks deterministically for a turn, and cycles across reviews', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);

        const a = await computeBlankPlan(tePoint, null, 3);
        const b = await computeBlankPlan(tePoint, null, 3);
        expect(a?.conjugation?.lemma).toBe(b?.conjugation?.lemma);

        const lemmas = new Set<string>();
        for (let i = 0; i < 12; i++) {
            const plan = await computeBlankPlan(tePoint, null, i);
            lemmas.add(plan!.conjugation!.lemma);
        }
        expect(lemmas.size).toBeGreaterThan(1);
    });

    it('grades a conjugation answer through the unchanged grading path', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);
        const plan = await computeBlankPlan(tePoint, null, 0);
        const target = plan!.conjugation!.target;

        const right = gradePlan(plan!, [target], [0]);
        expect(right.overall).toBe('correct');

        const wrong = gradePlan(plan!, ['まちがい'], [0]);
        expect(wrong.overall).toBe('wrong');
    });

    it('falls back to the cloze path when the dataset has no items for the point', async () => {
        // A partially-built dataset must degrade, not break. The pipeline filter
        // keeps such a point out of circulation anyway.
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({});

        const plan = await computeBlankPlan(tePoint, null, 0);

        expect(plan?.conjugation).toBeUndefined();
        expect(plan).not.toBeNull();
    });

    it('leaves construction points on the cloze path entirely', async () => {
        const loadConjugations = vi.spyOn(GrammarService, 'loadConjugations');
        const construction: GrammarPoint = { ...tePoint, id: 'n4-110', kind: 'construction', derives: undefined };

        const plan = await computeBlankPlan(construction, null, 0);

        expect(plan?.conjugation).toBeUndefined();
        expect(loadConjugations).not.toHaveBeenCalled();
    });

    it('keeps the drill strict while accepting the full-kana answer (issue #95: 大変 → じゃなくて)', async () => {
        const negTePoint: GrammarPoint = { ...tePoint, id: 'n5-921', derives: 'negative て-form' };
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n5-921': {
                form: 'na-adj-negative-te',
                formLabel: 'negative て-form (じゃなくて)',
                items: [{
                    vocabId: '1415000', lemma: '大変', lemmaReading: 'たいへん',
                    target: '大変じゃなくて', targetReading: 'たいへんじゃなくて',
                    alternatives: ['大変ではなくて', 'たいへんではなくて'], wordClass: 'na-adjective' as const,
                }],
            },
        });

        const plan = (await computeBlankPlan(negTePoint, null, 0))!;
        const grade = (input: string) => gradePlan(plan, [input], [0]).overall;

        expect(grade('たいへんじゃなくて')).toBe('correct');
        expect(grade('大変じゃなくて')).toBe('correct');
        expect(grade('たいへんではなくて')).toBe('correct');
        // The form IS the point here, so another form of the right word stays wrong.
        expect(grade('大変じゃない')).toBe('wrong');
    });

    it('grades a slip in a long conjugated answer as a minor error (reported: ひつようじゃなかた)', async () => {
        const pastNegPoint: GrammarPoint = { ...tePoint, id: 'n5-922', derives: 'past negative' };
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n5-922': {
                form: 'na-adj-past-negative',
                formLabel: 'past negative (じゃなかった)',
                items: [{
                    vocabId: '1238680', lemma: '必要', lemmaReading: 'ひつよう',
                    target: '必要じゃなかった', targetReading: 'ひつようじゃなかった',
                    wordClass: 'na-adjective' as const,
                }],
            },
        });

        const plan = (await computeBlankPlan(pastNegPoint, null, 0))!;
        const grade = (input: string) => gradePlan(plan, [input], [0]).overall;

        expect(plan.slots[0].leniency).toBe('lenient');
        expect(grade('ひつようじゃなかた')).toBe('minor_error');
        expect(grade('ひつよじゃなかた')).toBe('minor_error');
        expect(grade('ひつようじゃない')).toBe('wrong');
    });
});

// Coverage for the base-conjugation-paradigm rollout (23 new inflection
// points, dataset commit dd5e033879): a base-paradigm point (plain past) and
// a copula point (na-adjective だ), plus a point that carries real
// alternatives (na-adjective negative polite). Item shapes below are trimmed
// straight from the compiled conjugations.json for these ids.
describe('base-conjugation paradigm points (n5-905 plain-past, n5-911 na-adjective copula)', () => {
    const plainPastPoint: GrammarPoint = {
        id: 'n5-905',
        title: 'Plain past: Verb た',
        jlptLevel: 5,
        kind: 'inflection' as const,
        derives: 'plain past (た)',
        shortExplanation: '', longExplanation: '', formation: '',
        examples: [],
    };

    const copulaPoint: GrammarPoint = {
        id: 'n5-911',
        title: 'Plain: Na-adjective だ',
        jlptLevel: 5,
        kind: 'inflection' as const,
        derives: 'plain (だ)',
        shortExplanation: '', longExplanation: '', formation: '',
        examples: [],
    };

    const negativePolitePoint: GrammarPoint = {
        id: 'n5-917',
        title: 'Negative polite: Na-adjective じゃないです',
        jlptLevel: 5,
        kind: 'inflection' as const,
        derives: 'negative polite (じゃないです)',
        shortExplanation: '', longExplanation: '', formation: '',
        examples: [],
    };

    const conjugations = {
        'n5-905': {
            form: 'plain-past' as const,
            formLabel: 'plain past (た)',
            items: [
                { vocabId: '1589350', lemma: '思う', lemmaReading: 'おもう', target: '思った', targetReading: 'おもった', wordClass: 'godan' as const },
                { vocabId: '1547720', lemma: '来る', lemmaReading: 'くる', target: '来た', targetReading: 'きた', wordClass: 'irregular' as const },
                { vocabId: '1157170', lemma: 'する', lemmaReading: 'する', target: 'した', targetReading: 'した', wordClass: 'irregular' as const },
            ],
        },
        'n5-911': {
            form: 'na-adj' as const,
            formLabel: 'plain (だ)',
            items: [
                { vocabId: '1277450', lemma: '好き', lemmaReading: 'すき', target: '好きだ', targetReading: 'すきだ', wordClass: 'na-adjective' as const },
                { vocabId: '1487660', lemma: '必要', lemmaReading: 'ひつよう', target: '必要だ', targetReading: 'ひつようだ', wordClass: 'na-adjective' as const },
            ],
        },
        'n5-917': {
            form: 'na-adj-negative-polite' as const,
            formLabel: 'negative polite (じゃないです)',
            items: [
                {
                    vocabId: '1277450', lemma: '好き', lemmaReading: 'すき',
                    target: '好きじゃないです', targetReading: 'すきじゃないです',
                    alternatives: ['好きじゃありません', 'すきじゃありません', '好きではありません', 'すきではありません'],
                    wordClass: 'na-adjective' as const,
                },
            ],
        },
    };

    afterEach(() => { vi.restoreAllMocks(); });

    it('produces a valid conjugation plan for the plain-past point', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);

        const plan = await computeBlankPlan(plainPastPoint, null, 0);

        expect(plan).not.toBeNull();
        expect(plan?.conjugation?.formLabel).toBe('plain past');
        expect(plan?.blankWordIndices).toEqual([0]);
        expect(plan?.slots.map(s => s.role)).toEqual(['core']);
        expect(plan?.readOnly).toBe(false);
    });

    it('produces a valid conjugation plan for the na-adjective copula point', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);

        const plan = await computeBlankPlan(copulaPoint, null, 0);

        expect(plan).not.toBeNull();
        expect(plan?.conjugation?.formLabel).toBe('plain');
        expect(plan?.conjugation?.wordClass).toBe('na-adjective');
        expect(plan?.blankWordIndices).toEqual([0]);
        expect(plan?.slots.map(s => s.role)).toEqual(['core']);
        expect(plan?.readOnly).toBe(false);
    });

    it('grades both the kanji and kana form of the plain-past answer as correct', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);
        const plan = await computeBlankPlan(plainPastPoint, null, 0);
        const item = conjugations['n5-905'].items.find(i => i.target === plan!.conjugation!.target)!;

        expect(gradePlan(plan!, [item.target], [0]).overall).toBe('correct');
        expect(gradePlan(plan!, [item.targetReading], [0]).overall).toBe('correct');
        expect(gradePlan(plan!, ['ちがう'], [0]).overall).toBe('wrong');
    });

    it('grades both the kanji and kana form of the copula answer as correct', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);
        const plan = await computeBlankPlan(copulaPoint, null, 0);
        const item = conjugations['n5-911'].items.find(i => i.target === plan!.conjugation!.target)!;

        expect(gradePlan(plan!, [item.target], [0]).overall).toBe('correct');
        expect(gradePlan(plan!, [item.targetReading], [0]).overall).toBe('correct');
        expect(gradePlan(plan!, ['ちがう'], [0]).overall).toBe('wrong');
    });

    it('accepts both real alternatives (じゃありません and ではありません) for the negative polite form', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);
        const plan = await computeBlankPlan(negativePolitePoint, null, 0);

        expect(plan!.slots[0].accept).toEqual(expect.arrayContaining([
            '好きじゃないです', 'すきじゃないです',
            '好きじゃありません', 'すきじゃありません',
            '好きではありません', 'すきではありません',
        ]));
        expect(gradePlan(plan!, ['好きじゃありません'], [0]).overall).toBe('correct');
        expect(gradePlan(plan!, ['好きではありません'], [0]).overall).toBe('correct');

        // Only the kanji-bearing alternatives surface in the prompt/feedback -
        // the pure-kana ones are already accepted by the slot, and listing
        // both spellings of each would read as four answers rather than two.
        expect(plan!.conjugation!.alternatives).toEqual(['好きじゃありません', '好きではありません']);
    });
});

describe('realization variant rotation and two-tier grading', () => {
    // Modelled on the real `nowhere` group: a particle slot (に / へ / none)
    // crossed with a politeness slot (ません / ないです).
    function makeVariantPoint(id: string, title: string, pattern: string, formality: NonNullable<GrammarPoint['formalityLevel']>): GrammarPoint {
        const words = [{ surface: pattern, vocabId: null }, { surface: '行きません', vocabId: null }];
        return {
            id, title, jlptLevel: 5, kind: 'construction',
            shortExplanation: '', longExplanation: '', formation: '',
            formalityLevel: formality,
            examples: [{ jp: pattern + '行きません', romaji: '', en: 'I do not go anywhere.', words, patternWordIndices: [0] }],
        };
    }

    const canonical = makeVariantPoint('n5-105', 'どこにも ません', 'どこにも', 'polite');
    const siblings: Record<string, GrammarPoint> = {
        'n5-107': makeVariantPoint('n5-107', 'どこへも ません', 'どこへも', 'polite'),
        'n5-109': makeVariantPoint('n5-109', 'どこも ません', 'どこも', 'polite'),
        // Differing register AND a differing blanked surface - the only case
        // where the minor tier can apply. Where the surface is identical, the
        // register is simply untestable by that blank and 'correct' is right.
        'n5-104': makeVariantPoint('n5-104', 'どこにも ないです', 'どこにもないです', 'neutral'),
    };
    const group: GrammarVariantGroupIndex = {
        'n5-105': [
            { id: 'n5-105', relation: 'canonical', formalityLevel: 'polite', title: 'どこにも ません' },
            { id: 'n5-107', relation: 'particle', formalityLevel: 'polite', title: 'どこへも ません' },
            { id: 'n5-109', relation: 'particle', formalityLevel: 'polite', title: 'どこも ません' },
            { id: 'n5-104', relation: 'politeness', formalityLevel: 'neutral', title: 'どこにもないです' },
        ],
    };

    beforeEach(() => {
        vi.spyOn(GrammarService, 'loadVariantGroups').mockResolvedValue(group);
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({});
        vi.spyOn(GrammarService, 'loadGrammarPoint').mockImplementation((id: string) =>
            Promise.resolve(siblings[id] ?? canonical));
    });

    afterEach(() => { vi.restoreAllMocks(); });

    it('drills one realization per turn and rotates between reviews', async () => {
        const seen = new Set<string>();
        for (let i = 0; i < 16; i++) {
            const plan = await computeBlankPlan(canonical, null, i);
            expect(plan?.realization).toBeDefined();
            expect(plan!.realization!.canonicalId).toBe('n5-105');
            expect(plan!.realization!.total).toBe(4);
            seen.add(plan!.realization!.pointId);
        }
        // The whole point: the learner meets every form of the rule, not just one.
        expect(seen.size).toBeGreaterThan(1);
    });

    it('marks a realization as one of several only once another form was met (issue #279)', async () => {
        // The first card has met no other form: no "form N of M" noise on it.
        expect((await computeBlankPlan(canonical, null, 0))!.realization!.metAnother).toBe(false);
        const shown = new Set<string>();
        for (let i = 0; i < 16; i++) {
            const plan = (await computeBlankPlan(canonical, null, i))!;
            const metBefore = [...shown].some(id => id !== plan.realization!.pointId);
            expect(plan.realization!.metAnother).toBe(metBefore);
            shown.add(plan.realization!.pointId);
        }
    });

    it('is stable within a single turn', async () => {
        const a = await computeBlankPlan(canonical, null, 5);
        const b = await computeBlankPlan(canonical, null, 5);
        expect(a?.realization?.pointId).toBe(b?.realization?.pointId);
    });

    it('accepts a same-register sibling as correct: the particles are interchangeable', async () => {
        const plan = await computeBlankPlan(canonical, null, 0);
        const politeForms = ['どこにも', 'どこへも', 'どこも'];
        const accepted = plan!.slots[0].accept;
        // Every polite realization is acceptable, whichever one was asked for.
        const overlap = politeForms.filter(f => accepted.includes(f));
        expect(overlap.length).toBeGreaterThanOrEqual(2);

        for (const form of overlap) {
            expect(gradePlan(plan!, [form], [0]).overall).toBe('correct');
        }
    });

    it('downgrades a wrong-register realization to minor_error, not wrong', async () => {
        // The card showed the register, so this is a near miss rather than a failure.
        let planWithMinor = null as Awaited<ReturnType<typeof computeBlankPlan>>;
        for (let i = 0; i < 16; i++) {
            const p = await computeBlankPlan(canonical, null, i);
            if ((p?.slots[0]?.near.length ?? 0) > 0) { planWithMinor = p; break; }
        }
        expect(planWithMinor, 'expected a turn with a differing-register sibling').not.toBeNull();

        const minorForm = planWithMinor!.slots[0].near[0];
        expect(gradePlan(planWithMinor!, [minorForm], [0]).overall).toBe('minor_error');
    });

    it('still grades an unrelated answer wrong', async () => {
        const plan = await computeBlankPlan(canonical, null, 0);
        expect(gradePlan(plan!, ['まったくちがう'], [0]).overall).toBe('wrong');
    });

    it('never widens a vocab blank, only the pattern blanks', async () => {
        const plan = await computeBlankPlan(canonical, null, 0);
        plan!.slots.forEach(slot => {
            if (slot.role === 'support') expect(slot.near).toEqual([]);
        });
    });

    it('leaves a point with no variant group completely unchanged', async () => {
        vi.spyOn(GrammarService, 'loadVariantGroups').mockResolvedValue({});
        const plan = await computeBlankPlan(canonical, null, 0);
        expect(plan?.realization).toBeUndefined();
        // Every slot has a near tier (inflected vocab blanks fill theirs), so the
        // invariant is that it offers no near-miss forms here.
        expect(plan?.slots.every(slot => slot.near.length === 0)).toBe(true);
    });
});

describe('family interchange (issue #62): slot-gated, axis-tiered', () => {
    const sibling = (id: string, slot: GrammarPoint['slot'], axis: 'register' | 'constraint' | 'variant', formalityLevel: GrammarPoint['formalityLevel'], marker: string): GrammarPoint =>
        makeGrammarPoint({
            id,
            slot,
            formalityLevel,
            family: { id: 'contradiction', name: 'Contradiction', relatedPoints: [], axis },
            examples: [{ jp: marker, romaji: '', en: '', patternWordIndices: [0], words: [{ surface: marker, vocabId: null }] }],
        });

    const point = makeGrammarPoint({
        id: 'kedo',
        slot: 'clause-final',
        formalityLevel: 'casual',
        family: { id: 'contradiction', name: 'Contradiction', relatedPoints: ['sib-same', 'sib-other', 'sib-diffslot', 'sib-constraint'], axis: 'register' },
        examples: [{
            jp: 'けど、そう', romaji: '', en: '', patternWordIndices: [0],
            words: [{ surface: 'けど', vocabId: null }, { surface: '、', vocabId: null }, { surface: 'そう', vocabId: null }],
        }],
    });

    const siblings: Record<string, GrammarPoint> = {
        'sib-same': sibling('sib-same', 'clause-final', 'register', 'casual', 'だけど'),      // same slot, same register -> correct
        'sib-other': sibling('sib-other', 'clause-final', 'register', 'formal', 'ものの'),     // same slot, other register -> minor
        'sib-diffslot': sibling('sib-diffslot', 'sentence-initial', 'register', 'casual', 'でも'), // different slot -> excluded
        'sib-constraint': sibling('sib-constraint', 'clause-final', 'constraint', 'casual', 'それでも'), // constraint -> excluded
    };

    beforeEach(() => {
        vi.spyOn(GrammarService, 'loadVariantGroups').mockResolvedValue({});
        vi.spyOn(GrammarService, 'loadGrammarPoint').mockImplementation((id: string) => {
            const p = siblings[id];
            return p ? Promise.resolve(p) : Promise.reject(new Error(`no sibling ${id}`));
        });
    });

    it('accepts a same-slot same-register sibling as correct, a same-slot other-register sibling as minor', async () => {
        const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
        expect(plan.slots[0].role).toBe('core');
        expect(plan.slots[0].accept).toContain('だけど');
        expect(plan.slots[0].near).toContain('ものの');
    });

    it('excludes a different-slot sibling (ungrammatical substitution) and a constraint sibling (changes meaning)', async () => {
        const plan = (await computeBlankPlan(point, makeProgress({ learningQueue: [] }), 0))!;
        const all = [...plan.slots[0].accept, ...plan.slots[0].near];
        expect(all).not.toContain('でも');
        expect(all).not.toContain('それでも');
    });

    it('does nothing when the point has no slot', async () => {
        const noSlot = makeGrammarPoint({ ...point, slot: undefined });
        const plan = (await computeBlankPlan(noSlot, makeProgress({ learningQueue: [] }), 0))!;
        expect(plan.slots[0].accept).toEqual(['けど']);
        expect(plan.slots[0].near).toEqual([]);
    });
});

describe('selectChapterEndFocusIds', () => {
    function makeContrasts(overrides: Partial<GrammarContrastIndex> = {}): GrammarContrastIndex {
        return {
            causality: {
                name: 'Causality',
                lessons: [
                    {
                        id: 'reason-core',
                        title: 'から / ので',
                        points: ['n5-073', 'n4-110'],
                        cases: [{ focus: 'n4-110', vs: ['n5-073'], situation: 's', guidance: 'g' }],
                        taughtInChapterId: 'n4-c12',
                    },
                    {
                        id: 'reason-written',
                        title: 'だから / なぜなら',
                        points: ['n5-073', 'n5-088', 'n3-072'],
                        cases: [{ focus: 'n3-072', vs: ['n5-088'], situation: 's2', guidance: 'g2' }],
                        taughtInChapterId: 'n5-c16',
                    },
                ],
            },
            ...overrides,
        };
    }

    it('collects the focus ids of lessons anchored to the given chapter', () => {
        expect(selectChapterEndFocusIds(makeContrasts(), 'n4-c12')).toEqual(['n4-110']);
        expect(selectChapterEndFocusIds(makeContrasts(), 'n5-c16')).toEqual(['n3-072']);
    });

    it('returns nothing for a chapter with no anchored lessons', () => {
        expect(selectChapterEndFocusIds(makeContrasts(), 'n1-c99')).toEqual([]);
    });

    it('dedupes when two cases in different lessons share the same focus and anchor', () => {
        const contrasts = makeContrasts({
            causality: {
                name: 'Causality',
                lessons: [
                    {
                        id: 'a', title: 'a', points: ['n4-110', 'n5-073'],
                        cases: [{ focus: 'n4-110', vs: ['n5-073'], situation: 's', guidance: 'g' }],
                        taughtInChapterId: 'n4-c12',
                    },
                    {
                        id: 'b', title: 'b', points: ['n4-110', 'n5-088'],
                        cases: [{ focus: 'n4-110', vs: ['n5-088'], situation: 's2', guidance: 'g2' }],
                        taughtInChapterId: 'n4-c12',
                    },
                ],
            },
        });
        expect(selectChapterEndFocusIds(contrasts, 'n4-c12')).toEqual(['n4-110']);
    });

    it('ignores families with no lessons at all (interchangeable-only)', () => {
        const contrasts: GrammarContrastIndex = {
            'regardless-a-or-b': { name: 'Regardless', lessons: [], interchangeable: ['n1-a', 'n1-b'] },
        };
        expect(selectChapterEndFocusIds(contrasts, 'n1-c01')).toEqual([]);
    });
});

describe('selectNewlyCompletedChapterIds', () => {
    const chapters: GrammarChapter[] = [
        { id: 'c01', title: 'C1', summary: '', jlptLevel: 5, points: ['n5-a', 'n5-b'] },
        { id: 'c02', title: 'C2', summary: '', jlptLevel: 5, points: ['n5-c'] },
    ];
    const alwaysTeachable = () => true;

    it('reports a chapter complete once every point is introduced', () => {
        const queue = [
            grammarProgress({ grammarId: 'n5-a', introductionAt: now }),
            grammarProgress({ grammarId: 'n5-b', introductionAt: now }),
        ];
        expect(selectNewlyCompletedChapterIds(chapters, queue, [], alwaysTeachable)).toEqual(['c01']);
    });

    it('does not report a chapter with an un-introduced point', () => {
        const queue = [grammarProgress({ grammarId: 'n5-a', introductionAt: now })];
        expect(selectNewlyCompletedChapterIds(chapters, queue, [], alwaysTeachable)).toEqual([]);
    });

    it('excludes a chapter already recorded as completed', () => {
        const queue = [
            grammarProgress({ grammarId: 'n5-a', introductionAt: now }),
            grammarProgress({ grammarId: 'n5-b', introductionAt: now }),
        ];
        expect(selectNewlyCompletedChapterIds(chapters, queue, ['c01'], alwaysTeachable)).toEqual([]);
    });

    it('a chapter with an untestable point completes once every OTHER point is introduced', () => {
        const isTeachable = (id: string) => id !== 'n5-b';
        const queue = [grammarProgress({ grammarId: 'n5-a', introductionAt: now })];
        expect(selectNewlyCompletedChapterIds(chapters, queue, [], isTeachable)).toEqual(['c01']);
    });

    it('reports every newly-completed chapter, in chapter order', () => {
        const queue = [
            grammarProgress({ grammarId: 'n5-a', introductionAt: now }),
            grammarProgress({ grammarId: 'n5-b', introductionAt: now }),
            grammarProgress({ grammarId: 'n5-c', introductionAt: now }),
        ];
        expect(selectNewlyCompletedChapterIds(chapters, queue, [], alwaysTeachable)).toEqual(['c01', 'c02']);
    });

    it('a queued-but-not-yet-introduced point does not count', () => {
        const queue = [
            grammarProgress({ grammarId: 'n5-a', introductionAt: now }),
            grammarProgress({ grammarId: 'n5-b', introductionAt: null }),
        ];
        expect(selectNewlyCompletedChapterIds(chapters, queue, [], alwaysTeachable)).toEqual([]);
    });
});

describe('computeGrammarChapterProgress', () => {
    const chapter: GrammarChapter = {
        id: 'c01', title: 'C1', summary: '', jlptLevel: 5,
        points: ['n5-a', 'n5-b', 'n5-c'],
    };
    const MASTERED_STRENGTH = CONSTANTS.srs.formula.mastery.maxMemoryStrength;

    it('counts every point as untouched when the queue is empty', () => {
        expect(computeGrammarChapterProgress(chapter, [])).toEqual({ mastered: 0, learning: 0, total: 3 });
    });

    it('splits mastered / learning / untouched across the chapter\'s own points', () => {
        const queue = [
            grammarProgress({
                grammarId: 'n5-a',
                introductionAt: now,
                entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, memoryStrength: MASTERED_STRENGTH },
            }),
            grammarProgress({ grammarId: 'n5-b', introductionAt: now }), // learning: introduced, not mastered
            // n5-c never queued at all -> untouched
        ];
        expect(computeGrammarChapterProgress(chapter, queue)).toEqual({ mastered: 1, learning: 1, total: 3 });
    });

    it('a queued-but-not-yet-introduced point counts as untouched, not learning', () => {
        const queue = [grammarProgress({ grammarId: 'n5-a', introductionAt: null })];
        expect(computeGrammarChapterProgress(chapter, queue)).toEqual({ mastered: 0, learning: 0, total: 3 });
    });

    it('ignores progress for points outside this chapter', () => {
        const queue = [
            grammarProgress({
                grammarId: 'other-chapter-point',
                introductionAt: now,
                entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, memoryStrength: MASTERED_STRENGTH },
            }),
        ];
        expect(computeGrammarChapterProgress(chapter, queue)).toEqual({ mastered: 0, learning: 0, total: 3 });
    });

    it('total always reflects the chapter\'s own point count regardless of queue contents', () => {
        const emptyChapter: GrammarChapter = { id: 'c02', title: 'C2', summary: '', jlptLevel: 5, points: [] };
        expect(computeGrammarChapterProgress(emptyChapter, [])).toEqual({ mastered: 0, learning: 0, total: 0 });
    });
});

describe('describeHubChapter', () => {
    const MASTERED_STRENGTH = CONSTANTS.srs.formula.mastery.maxMemoryStrength;

    const chapter1: GrammarChapter = {
        id: 'c01', title: 'Basic particles', summary: '', jlptLevel: 5,
        points: ['n5-a', 'n5-b'],
    };
    const chapter2: GrammarChapter = {
        id: 'c02', title: 'Te-form', summary: '', jlptLevel: 5,
        points: ['n5-c', 'n5-d'],
    };
    const chapters = [chapter1, chapter2];

    it('a chapter with an introduced point is "current", with its 1-based number', () => {
        const queue = [grammarProgress({ grammarId: 'n5-a', introductionAt: now })];
        const result = describeHubChapter(chapters, chapter1, queue);
        expect(result.status).toBe('current');
        if (result.status !== 'current') throw new Error('expected current');
        expect(result.chapterNumber).toBe(1);
        expect(result.chapterId).toBe('c01');
        expect(result.chapterTitle).toBe('Basic particles');
        expect(result.counts).toEqual({ mastered: 0, learning: 1, total: 2 });
    });

    it('a chapter with no introduced point is "next"', () => {
        const result = describeHubChapter(chapters, chapter2, []);
        expect(result.status).toBe('next');
        if (result.status !== 'next') throw new Error('expected next');
        expect(result.chapterNumber).toBe(2);
        expect(result.chapterTitle).toBe('Te-form');
        expect(result.counts).toEqual({ mastered: 0, learning: 0, total: 2 });
    });

    it('a queued-but-not-yet-introduced point does not make a chapter "current"', () => {
        const queue = [grammarProgress({ grammarId: 'n5-c', introductionAt: null })];
        const result = describeHubChapter(chapters, chapter2, queue);
        expect(result.status).toBe('next');
    });

    it('currentChapter === null with a loaded order gives "complete", with counts over every point of the order', () => {
        const queue = [
            grammarProgress({
                grammarId: 'n5-a',
                introductionAt: now,
                entry: { ...DEFAULT_GRAMMAR_PROGRESS.entry, memoryStrength: MASTERED_STRENGTH },
            }),
            grammarProgress({ grammarId: 'n5-b', introductionAt: now }),
            grammarProgress({ grammarId: 'n5-c', introductionAt: now }),
            // n5-d never queued -> untouched
        ];
        const result = describeHubChapter(chapters, null, queue);
        expect(result.status).toBe('complete');
        if (result.status !== 'complete') throw new Error('expected complete');
        expect(result.totalChapters).toBe(2);
        expect(result.counts).toEqual({ mastered: 1, learning: 2, total: 4 });
    });

    it('"complete" counts match computeGrammarChapterProgress over the flattened chapters', () => {
        const queue = [grammarProgress({ grammarId: 'n5-a', introductionAt: now })];
        const result = describeHubChapter(chapters, null, queue);
        if (result.status !== 'complete') throw new Error('expected complete');
        const flattened: GrammarChapter = { id: '__any__', title: '', summary: '', jlptLevel: 0, points: chapters.flatMap(c => c.points) };
        expect(result.counts).toEqual(computeGrammarChapterProgress(flattened, queue));
    });

    it('counts for the current/next chapter match computeGrammarChapterProgress for that chapter', () => {
        const queue = [grammarProgress({ grammarId: 'n5-a', introductionAt: now })];
        const result = describeHubChapter(chapters, chapter1, queue);
        if (result.status === 'complete') throw new Error('did not expect complete');
        expect(result.counts).toEqual(computeGrammarChapterProgress(chapter1, queue));
    });

    it('does not depend on preview.new: a queue where every introduced point has totalReviews > 0 still yields current/next (the reported bug)', () => {
        // Every point in chapter1 has been introduced AND reviewed at least
        // once - preview.new (which only counts totalReviews === 0 points)
        // would be 0 here, yet the chapter is still genuinely "current".
        const queue = [
            grammarProgress({ grammarId: 'n5-a', introductionAt: now, totalReviews: 5 }),
            grammarProgress({ grammarId: 'n5-b', introductionAt: now, totalReviews: 3 }),
        ];
        const current = describeHubChapter(chapters, chapter1, queue);
        expect(current.status).toBe('current');

        // Same for a chapter not yet begun at all - "next" regardless of any
        // review counts elsewhere in the queue.
        const next = describeHubChapter(chapters, chapter2, queue);
        expect(next.status).toBe('next');
    });
});

describe('cueFormLabel (the conjugation card must not print the ending it asks for)', () => {
    it('drops a parenthetical that spells out the ending', () => {
        expect(cueFormLabel('past negative (じゃなかった)')).toBe('past negative');
        expect(cueFormLabel('ば conditional (ければ)')).toBe('ば conditional');
        expect(cueFormLabel('て-form (で)')).toBe('て-form');
    });

    it('keeps English glosses, including the English half of a mixed parenthetical', () => {
        expect(cueFormLabel('causative (make/let someone do)')).toBe('causative (make / let someone do)');
        expect(cueFormLabel('potential (can do)')).toBe('potential (can do)');
        expect(cueFormLabel('prohibitive (な / do not)')).toBe('prohibitive (do not)');
        expect(cueFormLabel("volitional (よう / let's)")).toBe("volitional (let's)");
    });

    it('leaves a label without a parenthetical, and the form name outside one, unchanged', () => {
        expect(cueFormLabel('passive')).toBe('passive');
        expect(cueFormLabel('ず (without doing)')).toBe('ず (without doing)');
    });

    it('leaves no kana inside parentheses for any label the dataset ships', async () => {
        // The dataset checkout's conjugations, as the app is served them.
        const files = await englishFiles<Record<string, { formLabel: string }>>(publishedFiles(import.meta.glob(
            '../../../dataset/compiled/{,text/en/}grammar/conjugations.json', { eager: true, import: 'default' }
        )));
        expect(Object.keys(files)).toEqual(['grammar/conjugations.json']);
        const entries = Object.values(files).flatMap(index => Object.values(index));
        for (const { formLabel } of entries) {
            expect(cueFormLabel(formLabel)).not.toMatch(/\([^)]*[぀-ヿ][^)]*\)/);
        }
    });
});

describe('the word a pattern attaches to, asked with it (GrammarExample.host, issue #237)', () => {
    /** 宿題をしてから遊びます: てから blanks から; the host is し + て, given as する. */
    function afterDoing(host: GrammarExample['host'] | undefined): GrammarPoint {
        return makeGrammarPoint({
            id: 'n5-048',
            title: '{verb} てから～',
            formation: 'Verb-て form + から',
            examples: [{
                jp: '宿題をしてから遊びます。',
                romaji: '',
                en: 'I play after doing my homework.',
                patternWordIndices: [4],
                ...(host ? { host } : {}),
                words: [
                    { surface: '宿題', vocabId: 'v-shukudai', reading: 'しゅくだい' },
                    { surface: 'を', vocabId: null },
                    { surface: 'し', vocabId: null, baseForm: 'する' },
                    { surface: 'て', vocabId: null },
                    { surface: 'から', vocabId: null },
                    { surface: '遊びます', vocabId: null, baseForm: '遊ぶ' },
                    { surface: '。', vocabId: null },
                ],
            }],
        });
    }
    const host = { wordIndices: [2, 3], lemma: 'する', reading: 'して' };

    it('blanks the host together with the marker, as one input that names the word', async () => {
        const plan = (await computeBlankPlan(afterDoing(host), null, 0))!;
        expect(plan.blankWordSpans).toEqual([[2, 3, 4]]);
        expect(plan.slots).toHaveLength(1);
        expect(plan.slots[0].given).toBe('する');
        expect(plan.slots[0].role).toBe('core');
        expect(plan.slots[0].reveal).toBe('してから');
    });

    it('grades the form with its marker: the marker alone is wrong, another form of the host a near miss', async () => {
        const plan = (await computeBlankPlan(afterDoing(host), null, 0))!;
        expect(gradePlan(plan, ['してから']).overall).toBe('correct');
        expect(gradePlan(plan, ['から']).overall).toBe('wrong');
        expect(gradePlan(plan, ['するから']).overall).toBe('minor_error');
        expect(gradePlan(plan, ['したから']).overall).toBe('minor_error');
        expect(gradePlan(plan, ['してまで']).overall).toBe('wrong');
    });

    it('keeps to the marker alone when the dataset names no host', async () => {
        const plan = (await computeBlankPlan(afterDoing(undefined), null, 0))!;
        expect(plan.blankWordSpans).toEqual([[4]]);
        expect(plan.slots[0].given).toBeUndefined();
    });

    it('accepts the host in kana when it is written with a kanji the dataset links to no word', async () => {
        const point = makeGrammarPoint({
            examples: [{
                jp: '食べないで寝た。', romaji: '', en: 'I slept without eating.',
                patternWordIndices: [2],
                host: { wordIndices: [0, 1], lemma: '食べる', reading: 'たべない' },
                words: [
                    { surface: '食べ', vocabId: null, baseForm: '食べる' },
                    { surface: 'ない', vocabId: null },
                    { surface: 'で', vocabId: null },
                    { surface: '寝た', vocabId: null, baseForm: '寝る' },
                    { surface: '。', vocabId: null },
                ],
            }],
        });
        const plan = (await computeBlankPlan(point, null, 0))!;
        expect(plan.blankWordSpans).toEqual([[0, 1, 2]]);
        expect(gradePlan(plan, ['食べないで']).overall).toBe('correct');
        expect(gradePlan(plan, ['たべないで']).overall).toBe('correct');
    });

    it('never asks for the host a second time as a vocab blank', async () => {
        const point = afterDoing({ wordIndices: [2, 3], lemma: 'する', reading: 'して' });
        point.examples[0].words[2] = { surface: 'し', vocabId: 'v-suru', reading: 'し', baseForm: 'する' };
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(makeVocab({
            id: 'v-suru', writtenForm: { kanji: 'する', alternatives: [], containedKanji: [] }, reading: { primary: 'する', alternatives: [] },
            senses: [{ pos: ['vs-i'], glosses: ['to do'], misc: { rawTags: [] }, related: { compounds: [] } }],
        }));
        const progress = makeProgress({ learningQueue: [makeVocabProgress({ vocabId: 'v-suru', introductionAt: past })] });
        const plan = (await computeBlankPlan(point, progress, 0))!;
        expect(plan.blankWordSpans).toEqual([[2, 3, 4]]);
    });
});

describe('an inflection point asked inside a sentence (issue #236)', () => {
    const point: GrammarPoint = {
        id: 'n5-902',
        title: '{verb} ました',
        jlptLevel: 5,
        kind: 'inflection' as const,
        derives: 'polite past',
        shortExplanation: '', longExplanation: '', formation: '',
        examples: [],
    };
    const conjugations = {
        'n5-902': {
            form: 'masu-past' as const,
            formLabel: 'polite past',
            items: [{ vocabId: 'v1', lemma: '飲む', lemmaReading: 'のむ', target: '飲みました', targetReading: 'のみました', wordClass: 'godan' as const }],
        },
    };
    const sentence: GrammarExample = {
        jp: '昨日、本を読みました。', romaji: '', en: 'I read a book yesterday.',
        patternWordIndices: [4],
        host: { wordIndices: [4], lemma: '読む', reading: 'よみました' },
        words: [
            { surface: '昨日', vocabId: null },
            { surface: '、', vocabId: null },
            { surface: '本', vocabId: null },
            { surface: 'を', vocabId: null },
            { surface: '読みました', vocabId: null, baseForm: '読む' },
            { surface: '。', vocabId: null },
        ],
    };
    const { drillReviewsBeforeSentence } = CONSTANTS.srs.grammar;

    beforeEach(() => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);
    });

    it('stays on the bare drill for its first reviews, without loading any sentence', async () => {
        const loadMined = vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([sentence]);
        const plan = await computeBlankPlan(point, null, drillReviewsBeforeSentence - 1);
        expect(plan?.conjugation).toBeDefined();
        expect(loadMined).not.toHaveBeenCalled();
    });

    it('then asks for the form in a sentence, the dictionary form given', async () => {
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([sentence]);
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence))!;
        expect(plan.conjugation).toBeUndefined();
        expect(plan.example).toEqual(sentence);
        expect(plan.blankWordSpans).toEqual([[4]]);
        expect(plan.slots[0].given).toBe('読む');
        // Named as the drill names it, for the arrow drawn over the blank.
        expect(plan.slots[0].givenForm).toBe('polite past');
        expect(gradePlan(plan, ['読みました']).overall).toBe('correct');
        expect(gradePlan(plan, ['よみました']).overall).toBe('correct');
        // The form is the whole question: another form, or the given word copied, is wrong.
        expect(gradePlan(plan, ['読みます']).overall).toBe('wrong');
        expect(gradePlan(plan, ['読む']).overall).toBe('wrong');
    });

    it('names a wrong form in the sentence, with what the verb means when its word is linked (issue 359)', async () => {
        const linked = { ...sentence, words: sentence.words.map(w => (w.surface === '読みました' ? { ...w, vocabId: 'v-yomu', reading: 'よみました' } : w)) };
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([linked]);
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(makeVocab({
            id: 'v-yomu', writtenForm: { kanji: '読む', alternatives: [], containedKanji: ['読'] }, reading: { primary: 'よむ', alternatives: [] },
            senses: [{ pos: ['v5m'], glosses: ['to read'], misc: { rawTags: [] }, related: { compounds: [] } }],
        }));
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence))!;
        expect(plan.slots[0].asks).toMatchObject({ lemma: '読む', lemmaReading: 'よむ', wordClass: 'godan', target: '読みました', targetReading: 'よみました', gloss: 'read' });
        const graded = gradePlan(plan, ['読めました']);
        expect(graded.overall).toBe('wrong');
        expect(graded.slots[0].diagnosis?.cause).toBe('form:potential>polite-past');
    });

    it('names a wrong form when the host is linked to no entry, its word read off the sentence (issue 359)', async () => {
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([sentence]);
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence))!;
        expect(plan.slots[0].asks).toMatchObject({ lemma: '読む', lemmaReading: 'よむ', wordClass: 'godan', target: '読みました', targetReading: 'よみました' });
        expect(gradePlan(plan, ['読めました']).slots[0].diagnosis?.cause).toBe('form:potential>polite-past');
        expect(gradePlan(plan, ['よめました']).slots[0].diagnosis?.cause).toBe('form:potential>polite-past');
    });

    it('names a godan verb that looks ichidan when its host is linked to no entry (知る, issue 359)', async () => {
        const shiru: GrammarExample = {
            jp: 'その話を知りました。', romaji: '', en: 'I learned of that story.',
            patternWordIndices: [3],
            host: { wordIndices: [3], lemma: '知る', reading: 'しりました' },
            words: [
                { surface: 'その', vocabId: null },
                { surface: '話', vocabId: null },
                { surface: 'を', vocabId: null },
                { surface: '知りました', vocabId: null, baseForm: '知る' },
                { surface: '。', vocabId: null },
            ],
        };
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([shiru]);
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence))!;
        expect(plan.slots[0].asks).toMatchObject({ lemma: '知る', lemmaReading: 'しる', looksIchidan: true });
        expect(gradePlan(plan, ['知ました']).slots[0].diagnosis?.cause).toBe('class:looks-ichidan');
    });

    it('names what the verb means when its link is another entry, as the form choice does (話せる for 話す, issue 359)', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            ...conjugations,
            'n5-906': { form: 'plain-negative' as const, formLabel: 'plain negative (ない)', items: [{ vocabId: 'v-hanasu', lemma: '話す', lemmaReading: 'はなす', target: '話さない', targetReading: 'はなさない', wordClass: 'godan' as const }] },
        });
        const hanasu: GrammarExample = {
            jp: '先生と話しました。', romaji: '', en: 'I spoke with the teacher.',
            patternWordIndices: [2],
            host: { wordIndices: [2], lemma: '話す', reading: 'はなしました' },
            words: [
                { surface: '先生', vocabId: null },
                { surface: 'と', vocabId: null },
                { surface: '話しました', vocabId: 'v-hanaseru', reading: 'はなしました', baseForm: '話す' },
                { surface: '。', vocabId: null },
            ],
        };
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([hanasu]);
        vi.spyOn(VocabularyService, 'loadVocab').mockImplementation(id => Promise.resolve(id === 'v-hanasu'
            ? makeVocab({ id, writtenForm: { kanji: '話す', alternatives: [], containedKanji: ['話'] }, reading: { primary: 'はなす', alternatives: [] }, senses: [{ pos: ['v5s'], glosses: ['to speak'], misc: { rawTags: [] }, related: { compounds: [] } }] })
            : makeVocab({ id, writtenForm: { kanji: '話せる', alternatives: [], containedKanji: ['話'] }, reading: { primary: 'はなせる', alternatives: [] }, senses: [{ pos: ['v1'], glosses: ['to be able to speak'], misc: { rawTags: [] }, related: { compounds: [] } }] })));
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence))!;
        expect(plan.slots[0].asks).toMatchObject({ lemma: '話す', gloss: 'speak' });
    });

    it('grades another form wrong when the word is one the dataset links, too', async () => {
        const linked = { ...sentence, words: sentence.words.map(w => (w.surface === '読みました' ? { ...w, vocabId: 'v-yomu', reading: 'よみました' } : w)) };
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([linked]);
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(makeVocab({
            id: 'v-yomu', writtenForm: { kanji: '読む', alternatives: [], containedKanji: ['読'] }, reading: { primary: 'よむ', alternatives: [] },
            senses: [{ pos: ['v5m'], glosses: ['to read'], misc: { rawTags: [] }, related: { compounds: [] } }],
        }));
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence))!;
        expect(gradePlan(plan, ['よみました']).overall).toBe('correct');
        expect(gradePlan(plan, ['読む']).overall).toBe('wrong');
        expect(gradePlan(plan, ['よんだ']).overall).toBe('wrong');
    });

    it('goes back to the drill when no sentence names its host', async () => {
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([{ ...sentence, host: undefined }]);
        const plan = await computeBlankPlan(point, null, drillReviewsBeforeSentence);
        expect(plan?.conjugation).toBeDefined();
    });

    it('accepts the other spelling the drill lists for the form (reported: すきじゃなかった for 好きではなかった)', async () => {
        // n5-914's own shape: its drill writes じゃなかった with ではなかった as an
        // equally correct alternative, and the sentence happens to use the latter.
        const naPoint: GrammarPoint = { ...point, id: 'n5-914', title: '{na-adjective} じゃなかった', derives: 'past negative' };
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n5-914': {
                form: 'na-adj-past-negative',
                formLabel: 'past negative (じゃなかった)',
                items: [{
                    vocabId: 'v-hitsuyou', lemma: '必要', lemmaReading: 'ひつよう', target: '必要じゃなかった', targetReading: 'ひつようじゃなかった',
                    alternatives: ['必要ではなかった', 'ひつようではなかった'], wordClass: 'na-adjective',
                }],
            },
        });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([{
            jp: '最初彼女はその馬が好きではなかった。', romaji: '', en: "She didn't like the horse at first.",
            patternWordIndices: [6, 7, 8, 9, 10],
            host: { wordIndices: [6, 7, 8, 9, 10], lemma: '好き', reading: 'すきではなかった' },
            words: [
                { surface: '最初', vocabId: null }, { surface: '彼女', vocabId: null }, { surface: 'は', vocabId: null },
                { surface: 'その', vocabId: null }, { surface: '馬', vocabId: null }, { surface: 'が', vocabId: null },
                { surface: '好き', vocabId: 'v-suki', reading: 'すき' },
                { surface: 'で', vocabId: null, baseForm: 'だ' },
                { surface: 'は', vocabId: null },
                { surface: 'なかっ', vocabId: null, reading: 'なかっ', baseForm: 'ない' },
                { surface: 'た', vocabId: null },
                { surface: '。', vocabId: null },
            ],
        }]);
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(makeVocab({
            id: 'v-suki', writtenForm: { kanji: '好き', alternatives: [], containedKanji: ['好'] }, reading: { primary: 'すき', alternatives: [] },
            senses: [{ pos: ['adj-na'], glosses: ['liked'], misc: { rawTags: [] }, related: { compounds: [] } }],
        }));
        const plan = (await computeBlankPlan(naPoint, null, drillReviewsBeforeSentence))!;
        expect(plan.conjugation).toBeUndefined();
        for (const answer of ['好きではなかった', 'すきではなかった', '好きじゃなかった', 'すきじゃなかった']) {
            expect(gradePlan(plan, [answer]).overall, answer).toBe('correct');
        }
        // Still only this form: the polite one, or another tense, is another point's.
        expect(gradePlan(plan, ['好きじゃありませんでした']).overall).toBe('wrong');
        expect(gradePlan(plan, ['好きじゃない']).overall).toBe('wrong');
    });
});

describe('an inflection point picked among its own forms (issue #358)', () => {
    const point: GrammarPoint = {
        id: 'n5-902',
        title: '{verb} ました',
        name: 'Polite past',
        jlptLevel: 5,
        kind: 'inflection' as const,
        shortExplanation: '', longExplanation: '', formation: '',
        examples: [],
    };
    const item = { vocabId: 'v1', lemma: '飲む', lemmaReading: 'のむ', target: '飲みました', targetReading: 'のみました', wordClass: 'godan' as const };
    const sentence: GrammarExample = {
        jp: '昨日、本を読みました。', romaji: '', en: 'I read a book yesterday.',
        patternWordIndices: [4],
        host: { wordIndices: [4], lemma: '読む', reading: 'よみました' },
        words: [
            { surface: '昨日', vocabId: null },
            { surface: '、', vocabId: null },
            { surface: '本', vocabId: null },
            { surface: 'を', vocabId: null },
            { surface: '読みました', vocabId: 'v-yomu', reading: 'よみました', baseForm: '読む' },
            { surface: '。', vocabId: null },
        ],
    };
    const { drillReviewsBeforeSentence } = CONSTANTS.srs.grammar;

    beforeEach(() => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n5-902': { form: 'masu-past', formLabel: 'polite past', items: [item] },
            'n5-901': { form: 'masu', formLabel: 'polite', items: [item] },
        });
        vi.spyOn(GrammarService, 'loadGrammarPoints').mockResolvedValue([{ ...point, id: 'n5-901', name: 'Polite form (ます-form)' }]);
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([sentence]);
        vi.spyOn(VocabularyService, 'loadVocab').mockResolvedValue(makeVocab({
            id: 'v-yomu', writtenForm: { kanji: '読む', alternatives: [], containedKanji: ['読'] }, reading: { primary: 'よむ', alternatives: [] },
            senses: [{ pos: ['v5m'], glosses: ['to read'], misc: { rawTags: [] }, related: { compounds: [] } }],
        }));
    });

    it('asks every other sentence review, the same verb in the forms it is confused with', async () => {
        const typed = (await computeBlankPlan(point, null, drillReviewsBeforeSentence))!;
        expect(typed.choice).toBeUndefined();
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence + 1))!;
        expect(plan.choice).toBe('form');
        expect(plan.blankWordSpans).toEqual([[4]]);
        expect(plan.slots[0].choices?.map(c => c.text).sort()).toEqual(['読みます', '読みません', '読みませんでした', '読みました'].sort());
        expect(gradePlan(plan, ['読みました']).overall).toBe('correct');
        expect(gradePlan(plan, ['読みます']).overall).toBe('wrong');
    });

    it('names every option\'s form as its lesson does, with what it means', async () => {
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence + 1))!;
        const notes = Object.fromEntries((plan.slots[0].choices ?? []).map(c => [c.text, c.note]));
        expect(notes['読みました']).toBe('Polite past: read');
        expect(notes['読みます']).toBe('Polite form (ます-form): reads');
        expect(notes['読みません']).toBe("Polite negative: doesn't read");
        expect(notes['読みませんでした']).toBe("Polite past negative: didn't read");
    });

    it('is a form choice card, its translation in front of the learner', async () => {
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence + 1))!;
        const exercise = grammarExercise(point, plan);
        expect(exercise.kind).toBe('form-choice');
        expect(exercise.cue.sentence).toBe('I read a book yesterday.');
    });

    it('stays on the typed sentence when no sentence carries one', async () => {
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([{ ...sentence, host: { ...sentence.host!, lemma: '詠む' } }]);
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence + 1))!;
        expect(plan.choice).toBeUndefined();
    });

    it('fails loudly when the host word the example links does not load', async () => {
        vi.spyOn(VocabularyService, 'loadVocab').mockRejectedValue(new Error('network error'));
        await expect(computeBlankPlan(point, null, drillReviewsBeforeSentence + 1)).rejects.toThrow('network error');
    });

    it('gives an unlinked host the meaning of the word the conjugation index names for its lemma', async () => {
        const unlinked = { ...sentence, words: sentence.words.map((w, i) => (i === 4 ? { surface: '読みました', vocabId: null } : w)) };
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([unlinked]);
        // Another point's drill item names 読む: the card's own items need not.
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n5-902': { form: 'masu-past', formLabel: 'polite past', items: [item] },
            'n5-901': { form: 'masu', formLabel: 'polite', items: [{ ...item, vocabId: 'v-yomu', lemma: '読む', lemmaReading: 'よむ' }] },
        });
        const loadVocab = vi.spyOn(VocabularyService, 'loadVocab');
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence + 1))!;
        expect(plan.choice).toBe('form');
        expect(loadVocab).toHaveBeenCalledWith('v-yomu');
        expect(plan.slots[0].choices?.find(c => c.text === '読みました')?.note).toBe('Polite past: read');
    });

    it('reads the linked word when it is the lemma\'s own, never loading the index\'s other word for it', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n5-902': { form: 'masu-past', formLabel: 'polite past', items: [item] },
            'n5-901': { form: 'masu', formLabel: 'polite', items: [{ ...item, vocabId: 'v-yomu-other', lemma: '読む', lemmaReading: 'よむ' }] },
        });
        const loadVocab = vi.spyOn(VocabularyService, 'loadVocab');
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence + 1))!;
        expect(loadVocab).toHaveBeenCalledWith('v-yomu');
        expect(loadVocab).not.toHaveBeenCalledWith('v-yomu-other');
        expect(plan.slots[0].choices?.find(c => c.text === '読みました')?.note).toBe('Polite past: read');
    });

    it('names an unlinked host\'s options without a meaning when the conjugation index does not name its lemma, loading no word for it', async () => {
        const unlinked = { ...sentence, words: sentence.words.map((w, i) => (i === 4 ? { surface: '読みました', vocabId: null } : w)) };
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([unlinked]);
        const loadVocab = vi.spyOn(VocabularyService, 'loadVocab');
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence + 1))!;
        expect(plan.choice).toBe('form');
        expect(loadVocab).not.toHaveBeenCalled();
        expect(plan.slots[0].choices?.find(c => c.text === '読みました')?.note).toBe('Polite past');
    });

    it('gives no meaning where it would mislead: a する joined to its noun, a て-form before いる', async () => {
        const words = (surfaces: string[]) => surfaces.map(surface => ({ surface, vocabId: null }));
        const fanatical: GrammarExample = {
            jp: '彼らは信仰に熱狂している。', romaji: '', en: 'They are fanatical in their beliefs.',
            patternWordIndices: [5, 6], host: { wordIndices: [5, 6], lemma: 'する', reading: 'して' },
            words: words(['彼ら', 'は', '信仰', 'に', '熱狂', 'し', 'て', 'いる', '。']),
        };
        const reading: GrammarExample = {
            jp: '本を読んでいる。', romaji: '', en: 'I am reading a book.',
            patternWordIndices: [2, 3], host: { wordIndices: [2, 3], lemma: '読む', reading: 'よんで' },
            words: [...words(['本', 'を']), { surface: '読ん', vocabId: 'v-yomu' }, ...words(['で', 'いる', '。'])],
        };
        const tePoint: GrammarPoint = { ...point, id: 'n5-046', name: 'て-form' };
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({ 'n5-046': { form: 'te', formLabel: 'te-form', items: [item] } });
        for (const example of [fanatical, reading]) {
            vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([example]);
            const plan = (await computeBlankPlan(tePoint, null, drillReviewsBeforeSentence + 1))!;
            expect(plan.choice).toBe('form');
            const notes = (plan.slots[0].choices ?? []).map(c => c.note ?? '');
            expect(notes.length).toBeGreaterThan(0);
            for (const note of notes) expect(note).not.toMatch(/\bdo(es)?\b|reads, and|:/);
        }
    });

    it('names a form two lessons teach by the lower level, whatever their ids', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n5-902': { form: 'masu-past', formLabel: 'polite past', items: [item] },
            'a-polite': { form: 'masu', formLabel: 'polite', items: [item] },
            'b-polite': { form: 'masu', formLabel: 'polite', items: [item] },
        });
        vi.spyOn(GrammarService, 'loadGrammarPoints').mockResolvedValue([
            { ...point, id: 'b-polite', name: 'Polite form, again', jlptLevel: 4 },
            { ...point, id: 'a-polite', name: 'Polite form (ます-form)', jlptLevel: 5 },
        ]);
        const plan = (await computeBlankPlan(point, null, drillReviewsBeforeSentence + 1))!;
        expect(plan.slots[0].choices?.find(c => c.text === '読みます')?.note).toBe('Polite form (ます-form): reads');
    });
});

describe('formSpellings', () => {
    const item = (target: string, alternatives: string[]) => ({ vocabId: 'v', lemma: '', lemmaReading: '', target, targetReading: '', alternatives, wordClass: 'godan' as const });
    const hanasu: InflectableWord = { written: ['話す'], readings: ['はなす'], classes: ['godan'] };
    const kaku: InflectableWord = { written: ['書く'], readings: ['かく'], classes: ['godan'] };

    it('swaps an ending for the drill\'s other spelling of it, both ways', () => {
        const endings = endingSpellings([item('書かせられる', ['書かされる'])]);
        expect(formSpellings(['書かされる'], kaku, endings)).toEqual(['書かされる', '書かせられる']);
        expect(formSpellings(['書かせられる'], kaku, endings)).toEqual(['書かせられる', '書かされる']);
    });

    it('chains swaps that respell different parts of the ending (n5-917: じゃ/では and ないです/ありません)', () => {
        const suki: InflectableWord = { written: ['好き'], readings: ['すき'], classes: ['na-adj'] };
        const endings = endingSpellings([{ ...item('好きじゃないです', ['好きじゃありません', 'すきじゃありません', '好きではありません', 'すきではありません']), targetReading: 'すきじゃないです' }]);
        expect(formSpellings(['好きではありません'], suki, endings)).toEqual(expect.arrayContaining(['好きじゃないです', '好きじゃありません']));
        expect(formSpellings(['好きじゃありません'], suki, endings)).toEqual(expect.arrayContaining(['好きじゃないです', '好きではありません']));
    });

    it('keeps a swapped spelling only when it is a form of the word (話さされる is not)', () => {
        const endings = endingSpellings([item('書かせられる', ['書かされる'])]);
        expect(formSpellings(['話させられる'], hanasu, endings)).toEqual(['話させられる']);
    });
});

describe('a point picked among the forms it is confused with (issue #238)', () => {
    /** 雨が降ろうと行く: と after a volitional. The siblings attach to a noun or a plain form. */
    function point(ruledOut: string[] | undefined): GrammarPoint {
        return makeGrammarPoint({
            id: 'n1-100',
            title: '～うと',
            examples: [{
                jp: '雨が降ろうと行く。', romaji: '', en: 'I will go even if it rains.',
                patternWordIndices: [3],
                ...(ruledOut ? { ruledOut } : {}),
                words: [
                    { surface: '雨', vocabId: null },
                    { surface: 'が', vocabId: null },
                    { surface: '降ろう', vocabId: null, baseForm: '降る' },
                    { surface: 'と', vocabId: null },
                    { surface: '行く', vocabId: null },
                    { surface: '。', vocabId: null },
                ],
            }],
        });
    }
    const sibling = (id: string, marker: string, plainFormation: string): GrammarPoint => makeGrammarPoint({
        id, title: `～${marker}`, formation: `${plainFormation} (template)`, plainFormation,
        examples: [{
            jp: `雨${marker}行く。`, romaji: '', en: '', patternWordIndices: [1],
            words: [{ surface: '雨', vocabId: null }, { surface: marker, vocabId: null }, { surface: '行く', vocabId: null }, { surface: '。', vocabId: null }],
        }],
    });
    const siblings: Record<string, GrammarPoint> = {
        'n1-101': sibling('n1-101', 'であれ', 'Noun + であれ'),
        'n1-102': sibling('n1-102', 'にしろ', 'Verb-casual + にしろ'),
        'n1-103': sibling('n1-103', 'と', 'Noun + と'),
    };
    const introduced = (...ids: string[]) => makeProgress({
        grammarQueue: ids.map(grammarId => grammarProgress({ grammarId, introductionAt: past })),
    });

    beforeEach(() => {
        vi.spyOn(GrammarService, 'loadGrammarPoint').mockImplementation(id => Promise.resolve(siblings[id]));
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue(null);
        vi.spyOn(GrammarService, 'loadVariantGroups').mockResolvedValue({});
    });

    it('draws on the mined sentences as well as the curated ones', async () => {
        const mined = { ...point(['n1-101', 'n1-102']).examples[0], jp: '雪が降ろうと行く。' };
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue([mined]);
        const progress = introduced('n1-101', 'n1-102');
        const sentences = new Set<string>();
        for (const reviewCount of [1, 3, 5, 7, 9, 11, 13, 15]) {
            sentences.add((await computeBlankPlan(point(['n1-101', 'n1-102']), progress, reviewCount))!.example!.jp);
        }
        expect(sentences).toEqual(new Set(['雨が降ろうと行く。', '雪が降ろうと行く。']));
    });

    it('offers the marker among the siblings the sentence rules out, each saying what it attaches to', async () => {
        const plan = (await computeBlankPlan(point(['n1-101', 'n1-102']), introduced('n1-101', 'n1-102'), 1))!;
        expect(plan.choice).toBe('pattern');
        expect(plan.blankWordSpans).toEqual([[3]]);
        const [slot] = plan.slots;
        expect(slot.choices?.map(c => c.text).sort()).toEqual(['であれ', 'と', 'にしろ']);
        expect(slot.choices?.find(c => c.text === 'と')?.note).toBeUndefined();
        expect(slot.choices?.find(c => c.text === 'であれ')?.note).toBe('attaches as: Noun + であれ');
        expect(grammarExercise({ id: 'n1-100', title: '～うと', examples: [] }, plan).kind).toBe('grammar-choice');
    });

    it('grades a pick exactly: the marker is right, a sibling wrong, nothing picked a pass', async () => {
        const plan = (await computeBlankPlan(point(['n1-101', 'n1-102']), introduced('n1-101', 'n1-102'), 1))!;
        expect(gradePlan(plan, ['と']).overall).toBe('correct');
        expect(gradePlan(plan, ['にしろ']).overall).toBe('wrong');
        expect(gradePlan(plan, ['']).overall).toBe('pass');
    });

    it('only offers siblings the learner has been introduced to, and stays typed without enough of them', async () => {
        const plan = (await computeBlankPlan(point(['n1-101', 'n1-102']), introduced('n1-101'), 1))!;
        expect(plan.choice).toBeUndefined();
        expect(plan.slots[0].choices).toBeUndefined();
    });

    it('never offers a sibling written like the answer', async () => {
        const plan = (await computeBlankPlan(point(['n1-101', 'n1-103']), introduced('n1-101', 'n1-103'), 1))!;
        expect(plan.choice).toBeUndefined();
    });

    it('alternates with the typed card: the first review and every second one after are typed', async () => {
        const progress = introduced('n1-101', 'n1-102');
        expect((await computeBlankPlan(point(['n1-101', 'n1-102']), progress, 0))!.choice).toBeUndefined();
        expect((await computeBlankPlan(point(['n1-101', 'n1-102']), progress, 2))!.choice).toBeUndefined();
        expect((await computeBlankPlan(point(['n1-101', 'n1-102']), progress, 3))!.choice).toBe('pattern');
    });

    it('keeps the options in the same order when the turn is computed again', async () => {
        const progress = introduced('n1-101', 'n1-102');
        const first = (await computeBlankPlan(point(['n1-101', 'n1-102']), progress, 1))!;
        const again = (await computeBlankPlan(point(['n1-101', 'n1-102']), progress, 1))!;
        expect(again.slots[0].choices).toEqual(first.slots[0].choices);
    });

    it('stays typed when the sentence rules nothing out', async () => {
        const plan = (await computeBlankPlan(point(undefined), introduced('n1-101', 'n1-102'), 1))!;
        expect(plan.choice).toBeUndefined();
    });
});

describe('choiceDistractors (issue 361)', () => {
    const withMarker = (id: string, marker: string, extra: Partial<GrammarPoint>): GrammarPoint => makeGrammarPoint({
        id, title: `～${marker}`, formation: `Noun + ${marker} (template)`, ...extra,
        examples: [{ jp: `雨${marker}`, romaji: '', en: '', patternWordIndices: [1], words: [{ surface: '雨', vocabId: null }, { surface: marker, vocabId: null }] }],
    });

    it('says what a wrong option attaches to from its plain formation, never the formation template', () => {
        const [withPlain, without] = [withMarker('a', 'であれ', { plainFormation: 'Noun + であれ' }), withMarker('b', 'にしろ', {})];
        const notes = Object.fromEntries(choiceDistractors('と', [withPlain, without], 'seed').map(d => [d.text, d.note]));
        expect(notes).toEqual({ であれ: 'attaches as: Noun + であれ', にしろ: '' });
    });
});

describe('a conjugation drill names a wrong form (issue #359)', () => {
    afterEach(() => { vi.restoreAllMocks(); });

    const zuPoint: GrammarPoint = {
        id: 'n3-025', title: '～ずに', jlptLevel: 3, kind: 'inflection',
        shortExplanation: '', longExplanation: '', formation: '',
        builtOn: { base: [{ point: 'n5-906', takes: 'stem' }] },
        examples: [],
    };
    const conjugations = {
        'n3-025': { form: 'zu' as const, formLabel: 'ず (without doing)', items: [{ vocabId: 'v1', lemma: '書く', lemmaReading: 'かく', target: '書かずに', targetReading: 'かかずに', wordClass: 'godan' as const }] },
        'n5-906': { form: 'plain-negative' as const, formLabel: 'plain negative (ない)', items: [] },
        'n5-045': { form: 'tai' as const, formLabel: 'たい (want to)', items: [{ vocabId: 'v2', lemma: '帰る', lemmaReading: 'かえる', target: '帰りたい', targetReading: 'かえりたい', wordClass: 'godan' as const, looksIchidan: true as const }] },
    };

    it('carries the word, the form and the form it is built on, and names a stacked answer', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);
        const plan = await computeConjugationPlan(zuPoint, 0);
        expect(plan?.slots[0].asks).toMatchObject({ lemma: '書く', wordClass: 'godan', target: '書かずに', base: { form: '書かない', reading: 'かかない' } });
        const graded = gradeExercise(grammarExercise(zuPoint, plan!), ['書かないずに'], [0]);
        expect(graded.overall).toBe('wrong');
        expect(graded.slots[0].diagnosis?.cause).toBe('stack:ずに:ない');
    });

    it('carries the dataset\'s mark on a verb that looks ichidan', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue(conjugations);
        const taiPoint: GrammarPoint = { ...zuPoint, id: 'n5-045', builtOn: { base: [{ point: 'n5-901', takes: 'stem' }] } };
        const plan = await computeConjugationPlan(taiPoint, 0);
        const graded = gradeExercise(grammarExercise(taiPoint, plan!), ['帰たい'], [0]);
        expect(graded.slots[0].diagnosis?.cause).toBe('class:looks-ichidan');
    });

    it('carries nothing on an adjective\'s drill', async () => {
        vi.spyOn(GrammarService, 'loadConjugations').mockResolvedValue({
            'n5-908': { form: 'i-adj-negative' as const, formLabel: 'negative (くない)', items: [{ vocabId: 'v3', lemma: '高い', lemmaReading: 'たかい', target: '高くない', targetReading: 'たかくない', wordClass: 'i-adjective' as const }] },
        });
        const plan = await computeConjugationPlan({ ...zuPoint, id: 'n5-908', builtOn: { base: 'dictionary' } }, 0);
        expect(plan?.slots[0].asks).toBeUndefined();
    });
});
