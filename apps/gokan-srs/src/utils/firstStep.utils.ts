import { CONSTANTS } from "../commons/constants";
import type { UserProgress } from "../models/user.model";

/**
 * Where a learner stands on the first step, words before grammar (issue #279): the
 * words learned so far against the count grammar opens at. One answer for every
 * place that asks, the hub's cards, the session that introduces grammar and the
 * session end that offers it, so the hub never shows a door the session keeps shut.
 */
export interface FirstStep {
    /** Words learned: introduced, by learning them or by saying they are known. */
    learned: number;
    /** The count grammar (and Listening's matches) open at. */
    threshold: number;
    /** Enough words for Listening's matches to mean something. */
    wordsReached: boolean;
    /**
     * Grammar introduces points: the words are there, or the learner already has
     * grammar under way (a learner from before the gate, or one synced from another
     * device), who is never locked out of what they started.
     */
    grammarOpen: boolean;
    /** Grammar is open and no point has been introduced yet: the moment to offer it. */
    grammarUnstarted: boolean;
}

export function firstStepOf(progress: Pick<UserProgress, 'learningQueue' | 'grammarQueue'> | null | undefined): FirstStep {
    const threshold = CONSTANTS.srs.grammar.wordsBeforeGrammar;
    const learned = progress?.learningQueue.filter(v => v.introductionAt !== null).length ?? 0;
    const grammarStarted = progress?.grammarQueue.some(g => g.introductionAt) ?? false;
    const wordsReached = learned >= threshold;
    const grammarOpen = wordsReached || grammarStarted;
    return { learned, threshold, wordsReached, grammarOpen, grammarUnstarted: grammarOpen && !grammarStarted };
}
