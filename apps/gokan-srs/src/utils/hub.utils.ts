import { CONSTANTS } from "../commons/constants";
import { formatDurationUntil } from "./time.utils";
import type { FirstStep } from "./firstStep.utils";

/** What an activity has waiting, as the hub previews it. */
export interface ActivityWork {
    review: number;
    new: number;
    retries: number;
}

export type HubActivity = 'vocab' | 'grammar';

/** What the hub reads of the first step (firstStepOf). */
export type HubFirstStep = Pick<FirstStep, 'learned' | 'threshold' | 'grammarOpen' | 'grammarUnstarted'>;

/** A learner past the first step: words learned, grammar under way. */
const UNDER_WAY: HubFirstStep = { learned: 1, threshold: CONSTANTS.srs.grammar.wordsBeforeGrammar, grammarOpen: true, grammarUnstarted: false };

const hasWork = (work: ActivityWork) => work.review + work.new + work.retries > 0;

/**
 * What a session opens on that its preview does not count, by activity: a learner with no word
 * yet starts on a first kanji to unlock, then words (new words wait for their kanji, so the
 * preview counts none); a learner whose words just opened grammar starts on its first point
 * (the preview counts new points from the grammar queue, empty until one is introduced). The
 * card says what is waiting instead of "All caught up", which would not be true (issue #279).
 */
export function hubFirstSteps(firstStep: HubFirstStep): Record<HubActivity, string | null> {
    return {
        vocab: firstStep.learned === 0 ? 'Start with your first words' : null,
        grammar: firstStep.grammarUnstarted ? 'First point ready' : null,
    };
}

/**
 * The hub's one primary button: the first activity in order (vocabulary, then
 * grammar) with reviews, retries or new items, or a first step waiting (hubFirstSteps).
 * With no work anywhere there is none, and both buttons are secondary. Before grammar
 * opens (firstStepOf), the first step is Vocabulary, whatever it has waiting: it is the
 * only way forward.
 */
export function hubPrimaryActivity(vocab: ActivityWork, grammar: ActivityWork, firstStep: HubFirstStep = UNDER_WAY): HubActivity | null {
    const waiting = hubFirstSteps(firstStep);
    if (hasWork(vocab) || waiting.vocab !== null || !firstStep.grammarOpen) return 'vocab';
    if (hasWork(grammar) || waiting.grammar !== null) return 'grammar';
    return null;
}

/**
 * The hub's subtitle: "43 reviews due", or once nothing is due "All caught up.
 * Next review in 2 h 15 min." (the earliest of the given dates, when there is one).
 * A first step waiting is said instead of "All caught up" (hubFirstSteps), never the line the
 * card under it already says: a learner with no word yet whose grammar is still closed reads what
 * comes after the words their card starts them on (one with grammar under way, from a point
 * learned from its page or synced, is not told it is closed), and grammar's first point is
 * named only when Grammar is the primary button (`primary`, hubPrimaryActivity), so the
 * subtitle never points away from it.
 */
export function hubSummary(reviewsDue: number, nextReviews: (Date | null)[], now: number, firstStep: HubFirstStep = UNDER_WAY, primary: HubActivity | null = null): string {
    if (reviewsDue > 0) return `${reviewsDue.toLocaleString('en-US')} review${reviewsDue === 1 ? '' : 's'} due`;
    const waiting = hubFirstSteps(firstStep);
    if (waiting.vocab && !firstStep.grammarOpen) return `Grammar opens at ${firstStep.threshold} words.`;
    if (waiting.grammar && primary === 'grammar') return 'Grammar is open. Its first point is ready.';
    const next = nextReviews
        .filter((date): date is Date => date !== null)
        .sort((a, b) => a.getTime() - b.getTime())[0];
    return next ? `All caught up. Next review in ${formatDurationUntil(next, now)}.` : 'All caught up.';
}
