// src/services/exercise/effects.ts
//
// What an answer does to the learner's SRS state, as data. effectsOf decides the
// effects from the grade; applyEffects is the only place an answer writes SRS
// state (enforced by lint), so a credit rule lives in one place whichever
// exercise earned it.
import type { UserProgress, UserSettings } from '../../models/user.model';
import type { VocabProgress } from '../../models/vocabulary.model';
import type { GrammarProgress } from '../../models/grammar.model';
import type { AnswerResult } from '../../utils/answerMatching';
import type { QuizType } from '../../utils/srs.utils';
import { calculateMasteryPercentage } from '../../utils/srs.utils';
import { SRSService } from '../srs.service';
import { GrammarSRSService } from '../grammarSrs.service';
import {
    frequencyModifierOf, growthLevelOf, isCalibratedGrammarReview, isCalibratedVocabReview, recordCalibratedAnswer, withCalibrationDefaults,
} from '../calibration';
import { coreSlots, isNeutral } from './grading';
import type { MixupOutcome, MixupRecord } from '../../models/mixup.model';
import type { ProductionCue } from '../../utils/synonymContext.utils';
import { appendMixups } from '../../utils/mixups.utils';
import type { GrammarMistakeRecord } from '../../models/grammarMistake.model';
import { appendGrammarMistakes } from '../../utils/grammarMistakes.utils';
import type { AnsweredExercise, ExerciseGrade, HostItem, SlotGrade } from './types';
import { OUTCOME_LOOK } from './wordRelation';

export type Effect =
    /** The asked item's own review, through the one SRS formula. */
    | { kind: 'review'; item: HostItem; label: string; result: AnswerResult; strengthModifier: number; latencyMs: number; blankCount: number }
    /**
     * No credit, no penalty: reschedule at the unchanged interval and ask again.
     * `neutral` when no deciding slot was left (every one a confusable synonym or a
     * sibling demonstrative): the ticker shows it as neutral, not as the miss
     * `result` reads as.
     */
    | { kind: 'retry'; item: HostItem; label: string; result: AnswerResult; neutral: boolean }
    /**
     * A discounted credit to one direction of a word: production, for a word met on another
     * card (a grammar blank, a synonym typed); reading, for the listening cloze's own word heard.
     * `asked` is set when it is the card's own answer (the listening cloze), which the session
     * ticker then lists as the item answered.
     */
    | { kind: 'reinforce'; vocabId: string; label: string; result: AnswerResult; direction: ReinforcedDirection; asked?: HostItem }
    /** Nothing was asked (the study card): only push the due date out. */
    | { kind: 'defer'; item: HostItem }
    /**
     * The listening cloze not answered by ear (missed, or read from its translation): nothing is
     * written to the word's SRS entries, and the word's reading is asked again this session as the
     * plain reading card, an ordinary review (the reducer's `readAsWritten`, read by selectNextView).
     * The ticker lists the answer, with no change.
     */
    | { kind: 'reask'; item: Extract<HostItem, { kind: 'vocab' }>; label: string; result: AnswerResult }
    /** Another word was produced than the one asked: remembered in `UserProgress.mixups`, dated when written. */
    | { kind: 'mixup'; mixup: Omit<MixupRecord, 'date'> }
    /** A wrong form named on a grammar card (SlotGrade.diagnosis): remembered in `UserProgress.grammarMistakes`, dated when written. */
    | { kind: 'mistake'; mistake: Omit<GrammarMistakeRecord, 'date'> };

/** The directions a reinforcement credits. */
export type ReinforcedDirection = Extract<QuizType, 'reading' | 'production'>;

export interface AnswerContext {
    /** Frozen at submit, before any AI check and before the learner reads the feedback. */
    latencyMs: number;
    hintLevels: number[];
    /** The answers as typed, one per slot: a wrong one grading did not identify is remembered as typed. */
    answers: string[];
    /**
     * The listening cloze was answered without its sound (the clip failed, or the learner asked
     * for the translation): it was read, not heard, so it credits nothing (`reask`).
     */
    unheard?: boolean;
}

/**
 * The effects of one graded answer. One rule set for every exercise:
 * - a slot answered with another word (a near-synonym) never credits the slot's
 *   word. An accepted one credits the word actually typed instead; a confusable
 *   one is neutral;
 * - if that slot's word is the asked item itself, the item is retried rather than
 *   reviewed: the learner has not produced it yet;
 * - if no deciding slot is left (every one was neutral: a confusable synonym, a
 *   sibling demonstrative's meaning), the item is retried too: nothing decided a result;
 * - any other word answered right without its hint revealed earns indirect
 *   credit, once per word;
 * - a slot asking for a word answered with something else is a mix-up, kept with
 *   the answer as typed and the card's sentence: a synonym grading identified
 *   (whatever it earned), or a wrong answer it did not. It names the other word
 *   only when the answer was that word (SynonymAnswer.match);
 * - a wrong form named on a grammar card (SlotGrade.diagnosis) is a mistake, kept with its cause,
 *   the answer as typed and the form asked, so a cause that repeats shows on the point's page;
 * - a drill's exercise (`mode: 'drill'`) has no effects at all.
 */
export function effectsOf(exercise: AnsweredExercise, grade: ExerciseGrade, { latencyMs, hintLevels, answers, unheard = false }: AnswerContext): Effect[] {
    const { host: item, label, cue } = exercise;
    // A drill is practice: no review, retry, reinforcement, defer, calibration or mix-up.
    if (exercise.mode === 'drill') return [];
    if (exercise.kind === 'study') return [{ kind: 'defer', item }];
    if (exercise.kind === 'listening-cloze') return listeningEffects(item, label, grade.overall, unheard);

    const askedWord = item.kind === 'vocab' ? item.vocabId : null;
    let producedAnotherWord = false;
    const credits = new Map<string, Effect>();
    const credit = (vocabId: string, creditLabel: string, result: AnswerResult) => {
        if (!credits.has(vocabId)) credits.set(vocabId, { kind: 'reinforce', vocabId, label: creditLabel, result, direction: 'production' });
    };

    const mixups: Effect[] = [];
    grade.slots.forEach((slotGrade, i) => {
        const word = exercise.slots[i].word;
        const { synonym } = slotGrade;
        const mixup = word?.vocabId ? mixupOf(word.vocabId, slotGrade, answers[i] ?? '', hintLevels[i] ?? 0, cue) : null;
        // One per answer: the same word typed for the same word in two blanks is one confusion.
        const isNew = (m: Omit<MixupRecord, 'date'>) => !mixups.some(e => e.kind === 'mixup' && e.mixup.asked === m.asked && e.mixup.answer === m.answer);
        if (mixup && isNew(mixup)) mixups.push({ kind: 'mixup', mixup });
        if (synonym) {
            if (word?.vocabId !== undefined && word.vocabId === askedWord) producedAnotherWord = true;
            if (OUTCOME_LOOK[synonym.outcome].creditsTyped) credit(synonym.vocabId, synonym.written, slotGrade.result);
            return;
        }
        // A revealed slot was read, not produced.
        if (!word?.vocabId || word.vocabId === askedWord || (hintLevels[i] ?? 0) >= 2) return;
        if (slotGrade.result === 'correct' || slotGrade.result === 'minor_error') credit(word.vocabId, word.headword, slotGrade.result);
    });

    const mistakes: Effect[] = item.kind === 'grammar'
        ? grade.slots.flatMap((slotGrade, i): Effect[] => {
            const { diagnosis } = slotGrade;
            const answer = (answers[i] ?? '').trim();
            return diagnosis && answer
                ? [{ kind: 'mistake', mistake: { grammarId: item.grammarId, cause: diagnosis.cause, answer, expected: exercise.slots[i].reveal } }]
                : [];
        })
        : [];

    const undecided = coreSlots(exercise).every(i => isNeutral(grade.slots[i]));
    const asked: Effect = producedAnotherWord || undecided
        ? { kind: 'retry', item, label, result: grade.overall, neutral: undecided }
        : { kind: 'review', item, label, result: grade.overall, strengthModifier: grade.strengthModifier, latencyMs, blankCount: exercise.slots.length };
    return [asked, ...credits.values(), ...mixups, ...mistakes];
}

/**
 * The listening cloze's effects (issue #165). It stands in for a reading review but is not
 * one, and never produces a `review`:
 * - the word heard right reinforces its reading entry (discounted), which moves that entry's
 *   due date, so the review it stood in for is done;
 * - a miss writes nothing (`reask`): no penalty for a sound not caught, and no retry, which
 *   would push the reading entry out a full interval with no lapse. The word's reading stays
 *   due and comes back this session as the plain reading card, an ordinary review: that card
 *   decides, and a miss there takes the lapse;
 * - answered without its sound (`unheard`: the clip failed, or the translation was asked for),
 *   right or wrong, it was read, not heard: the same `reask`, so it credits nothing.
 * No mix-up: nothing was produced from a meaning, and a word misheard is not a word confused.
 */
function listeningEffects(item: HostItem, label: string, result: AnswerResult, unheard: boolean): Effect[] {
    if (item.kind !== 'vocab') return [{ kind: 'retry', item, label, result, neutral: false }];
    if (!unheard && (result === 'correct' || result === 'minor_error')) {
        return [{ kind: 'reinforce', vocabId: item.vocabId, label, result, direction: 'reading', asked: item }];
    }
    return [{ kind: 'reask', item, label, result }];
}

/**
 * The mix-up one slot's answer is, if any. A revealed answer was read, not produced,
 * and a skip produced nothing. The card's English sentence is kept so the history can
 * say where it happened; the gloss card has none (its cue is the word's own glosses).
 */
function mixupOf(asked: string, grade: SlotGrade, input: string, hintLevel: number, cue: ProductionCue): Omit<MixupRecord, 'date'> | null {
    const answer = input.trim();
    if (hintLevel >= 2 || answer.length === 0) return null;
    const { synonym } = grade;
    const outcome: MixupOutcome | null = synonym
        ? (OUTCOME_LOOK[synonym.outcome].accepted ? 'accepted' : 'neutral')
        : grade.result === 'wrong' && !grade.sibling ? 'wrong' : null;
    if (outcome === null) return null;
    // The meaning that made it right: a curated confusable pair stays neutral even when the card uses one.
    const meaning = outcome === 'accepted' ? synonym?.relation?.meaning ?? null : null;
    return {
        asked, answer, outcome,
        ...(synonym?.match === 'form' ? { typed: synonym.vocabId } : {}),
        ...(meaning !== null ? { meaning } : {}),
        ...(cue.sentence ? { cue: cue.sentence } : {}),
    };
}

/** A result as the session ticker shows it: a neutral answer (no credit, no penalty) is not a miss. */
export type ShownResult = AnswerResult | 'neutral';

/** What one answer did, for the session ticker and its running totals. */
export interface AnswerRecord {
    item: HostItem;
    label: string;
    result: AnswerResult;
    /** What the ticker shows: the result, or `neutral` when neither credit nor penalty decided the answer. */
    shown: ShownResult;
    /** The asked item's own mastery change. */
    delta: number;
    /** Mastery credited to other words (a grammar sentence's vocab, a synonym typed). */
    vocabDelta: number;
    /** Per-word split of vocabDelta, biggest gain first. */
    vocabBreakdown: { label: string; delta: number }[];
}

const strengthOf = (vocab: VocabProgress, quizType: QuizType): number =>
    quizType === 'reading' ? vocab.reading.memoryStrength
        : quizType === 'meaning' ? vocab.meaning.memoryStrength
            : (vocab.production?.memoryStrength ?? 0);

/** True when the asked item is awaiting a retry from an earlier answer. */
function inRetry(progress: UserProgress, item: HostItem): boolean {
    switch (item.kind) {
        case 'vocab': return !!progress.learningQueue.find(v => v.vocabId === item.vocabId)?.needsRetry?.[item.quizType];
        case 'grammar': return !!progress.grammarQueue.find(g => g.grammarId === item.grammarId)?.needsRetry;
    }
}

/**
 * Writes one answer's effects to the learner's progress, and reports what changed.
 * Pure: `now` is passed in. Calibration records only `review` effects, so a
 * synonym or an indirect credit is never counted as a scheduled review.
 *
 * Indirect credit (`reinforce`):
 * - goes to the PRODUCTION entry: filling a blank or typing a word from an English
 *   cue is English in, Japanese out, which is production's definition exactly. The
 *   one exception is the listening cloze's own answer, which goes to the READING entry
 *   (the word's sound) and is the card's record in the ticker;
 * - is discounted (SRSService.applyProductionReinforcement), since the conditions
 *   are easier than a production card's own, and latency is neutralised;
 * - skips a word the learner is not studying, and is a no-op when production
 *   quizzes are disabled: crediting another direction would restore a mismatch;
 * - is never granted on a retry of the asked item. A retry is a training redo,
 *   and this is also what stops a synonym being farmed on the retry loop: the
 *   second synonym answer finds the word already flagged.
 */
export function applyEffects(
    progress: UserProgress,
    effects: Effect[],
    { now, settings }: { now: Date; settings: UserSettings | null }
): { progress: UserProgress; record: AnswerRecord | null } {
    // Nothing to write (a drill's answer): the progress is returned as it came, not a copy.
    if (effects.length === 0) return { progress, record: null };
    const meaningEnabled = settings?.enableMeaningQuiz !== false;
    const productionEnabled = settings?.enableProductionQuiz !== false;
    const frequencyModifier = frequencyModifierOf(settings);

    const askedEffect = effects.find((e): e is Extract<Effect, { item: HostItem }> => 'item' in e);
    const retrying = askedEffect ? inRetry(progress, askedEffect.item) : false;

    let calibration = withCalibrationDefaults(progress.calibration);
    let learningQueue = progress.learningQueue;
    let grammarQueue = progress.grammarQueue;
    let vocabAnswers = 0;
    let record: AnswerRecord | null = null;
    const credited: { label: string; delta: number }[] = [];
    const mixups: MixupRecord[] = [];
    const mistakes: GrammarMistakeRecord[] = [];

    for (const effect of effects) {
        switch (effect.kind) {
            case 'review':
            case 'retry': {
                const { item } = effect;
                if (item.kind === 'vocab') {
                    const target = learningQueue.find(v => v.vocabId === item.vocabId);
                    if (!target) break;
                    let updated: VocabProgress;
                    if (effect.kind === 'review') {
                        if (isCalibratedVocabReview(target, item.quizType)) {
                            calibration = recordCalibratedAnswer(calibration, item.quizType, effect.result);
                        }
                        updated = SRSService.applyAnswer(
                            target, item.quizType, item.quizMode, effect.result, effect.latencyMs, now,
                            growthLevelOf(calibration, item.quizType), frequencyModifier, meaningEnabled, productionEnabled
                        ).updated;
                    } else {
                        updated = SRSService.rescheduleForRetry(target, item.quizType, now, meaningEnabled, productionEnabled);
                    }
                    learningQueue = learningQueue.map(v => (v.vocabId === item.vocabId ? updated : v));
                    vocabAnswers += 1;
                    const delta = calculateMasteryPercentage(strengthOf(updated, item.quizType)) - calculateMasteryPercentage(strengthOf(target, item.quizType));
                    record = { item, label: effect.label, result: effect.result, shown: effect.kind === 'retry' && effect.neutral ? 'neutral' : effect.result, delta, vocabDelta: 0, vocabBreakdown: [] };
                } else {
                    const target = grammarQueue.find(g => g.grammarId === item.grammarId);
                    if (!target) break;
                    let updated: GrammarProgress;
                    if (effect.kind === 'review') {
                        if (isCalibratedGrammarReview(target)) {
                            calibration = recordCalibratedAnswer(calibration, 'grammar', effect.result);
                        }
                        updated = GrammarSRSService.applyAnswer(
                            target, effect.result, effect.latencyMs, now,
                            growthLevelOf(calibration, 'grammar'), frequencyModifier, effect.strengthModifier, effect.blankCount
                        ).updated;
                    } else {
                        updated = GrammarSRSService.rescheduleForRetry(target, now);
                    }
                    grammarQueue = grammarQueue.map(g => (g.grammarId === item.grammarId ? updated : g));
                    const delta = calculateMasteryPercentage(updated.entry.memoryStrength) - calculateMasteryPercentage(target.entry.memoryStrength);
                    record = { item, label: effect.label, result: effect.result, shown: effect.kind === 'retry' && effect.neutral ? 'neutral' : effect.result, delta, vocabDelta: 0, vocabBreakdown: [] };
                }
                break;
            }
            case 'defer': {
                const { item } = effect;
                if (item.kind === 'grammar') {
                    grammarQueue = grammarQueue.map(g => (g.grammarId === item.grammarId ? GrammarSRSService.deferWithoutCredit(g, now) : g));
                }
                break;
            }
            case 'reinforce': {
                // Its own answer (the listening cloze) is never in retry: selectNextView serves a
                // reading retry as the plain reading card.
                if (!effect.asked && retrying) break;
                if (effect.direction === 'production' && !productionEnabled) break;
                const target = learningQueue.find(v => v.vocabId === effect.vocabId);
                if (!target) break;
                const updated = effect.direction === 'reading'
                    ? SRSService.applyReadingReinforcement(
                        target, effect.result, now, meaningEnabled, productionEnabled,
                        growthLevelOf(calibration, 'reading'), frequencyModifier
                    )
                    : SRSService.applyProductionReinforcement(
                        target, effect.result, now, meaningEnabled, productionEnabled,
                        growthLevelOf(calibration, 'production'), frequencyModifier
                    );
                learningQueue = learningQueue.map(v => (v.vocabId === effect.vocabId ? updated : v));
                const delta = calculateMasteryPercentage(strengthOf(updated, effect.direction)) - calculateMasteryPercentage(strengthOf(target, effect.direction));
                if (effect.asked) {
                    vocabAnswers += 1;
                    record = { item: effect.asked, label: effect.label, result: effect.result, shown: effect.result, delta, vocabDelta: 0, vocabBreakdown: [] };
                } else if (delta !== 0) {
                    credited.push({ label: effect.label, delta });
                }
                break;
            }
            case 'reask':
                // Nothing written: the answer is counted and listed, the word's entries untouched.
                vocabAnswers += 1;
                record = { item: effect.item, label: effect.label, result: effect.result, shown: effect.result, delta: 0, vocabDelta: 0, vocabBreakdown: [] };
                break;
            case 'mixup':
                mixups.push({ ...effect.mixup, date: now.getTime() });
                break;
            case 'mistake':
                mistakes.push({ ...effect.mistake, date: now.getTime() });
                break;
        }
    }

    if (record) {
        // Biggest gain first: which word moved most is all anyone scans a short list for.
        const vocabBreakdown = credited.sort((a, b) => b.delta - a.delta);
        record = { ...record, vocabDelta: vocabBreakdown.reduce((sum, c) => sum + c.delta, 0), vocabBreakdown };
    }

    return {
        progress: {
            ...progress,
            learningQueue,
            grammarQueue,
            calibration,
            stats: { ...progress.stats, totalReviews: progress.stats.totalReviews + vocabAnswers },
            ...(mixups.length > 0 ? { mixups: appendMixups(progress.mixups, mixups) } : {}),
            ...(mistakes.length > 0 ? { grammarMistakes: appendGrammarMistakes(progress.grammarMistakes, mistakes) } : {}),
        },
        record,
    };
}
