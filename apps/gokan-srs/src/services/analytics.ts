/**
 * Custom events for Umami (the script tag is injected by vite.config.ts in production builds
 * only, see @gokan/analytics). Visits are counted by the script itself; these events separate
 * the people who actually study from everyone who opens the app.
 */

import type { SetupSource } from '@gokan/analytics';
import type { Exercise, ExerciseKind } from './exercise/types';
import type { UserProgress } from '../models/user.model';

/** What the dashboard can report, beyond page views. */
export type AnalyticsEvent =
    /** A vocab or grammar session began: a learner, not just a visitor. */
    | { name: 'session_started'; data: { activity: 'vocab' | 'grammar' } }
    /**
     * Onboarding saved a setup. `source` is `dictionary-<placement>` from the link that opened it
     * (`utm_content`, utils/setupLink.utils.ts), or `direct`: followed by `session_started`, a
     * funnel per placement.
     */
    | { name: 'setup_completed'; data: { source: SetupSource } }
    /**
     * The first-day path (issue #279), after `setup_completed`: the learner's first answer in
     * an activity, and grammar opened (its first point learned or skipped, once the first words opened it).
     */
    | { name: 'first_answer'; data: { activity: 'vocab' | 'grammar' } }
    | { name: 'grammar_opened'; data: Record<string, never> }
    /**
     * Whether a card was answered with help, on a learner's first card of its kind against
     * their next few (`card`): the before/after measure of whether a card explains itself.
     * Sent for the first TRACKED_CARDS_PER_KIND cards of each kind only.
     */
    | { name: 'exercise_answered'; data: { kind: ExerciseKind; card: 'first' | 'next'; help: AnswerHelp } };

/** The most help a card's answer took: none, the gloss, or the answer revealed. */
export type AnswerHelp = 'none' | 'hint' | 'reveal';

/** Cards of each kind whose help is reported: the first, then this many minus one to compare it with. */
export const TRACKED_CARDS_PER_KIND = 5;

/** Cards answered so far, per exercise kind and per activity, up to what is still reported. */
export type AnswerCounts = Partial<Record<ExerciseKind | 'vocab' | 'grammar', number>>;

/** The learner has answered cards before (a word's or a grammar point's review): not a first day. */
export function isSeasoned(progress: Pick<UserProgress, 'stats' | 'grammarQueue'> | null): boolean {
    return !!progress && (progress.stats.totalReviews > 0 || progress.grammarQueue.some(g => g.totalReviews > 0));
}

/** What a learner who studied before these events existed has seen: everything, so nothing of theirs reads as a first card. */
export function seasonedCounts(): AnswerCounts {
    return Object.fromEntries(Object.keys(COUNTED).map(key => [key, TRACKED_CARDS_PER_KIND]));
}

/** Every key the counts have: a Record, so a new exercise kind fails to compile until it is listed. */
const COUNTED: Record<ExerciseKind | 'vocab' | 'grammar', true> = {
    'vocab': true, 'grammar': true, 'reading': true, 'meaning': true, 'production': true, 'production-cloze': true,
    'listening-cloze': true, 'grammar-cloze': true, 'grammar-choice': true, 'form-choice': true, 'conjugation': true, 'study': true,
};

/**
 * The events an answer sends, and the counts after it. Pure: the counts are read and written
 * by the caller (StorageService). A contrast drill's card is practice outside the sessions,
 * and reports nothing.
 */
export function answerEvents(
    exercise: Pick<Exercise, 'kind' | 'host' | 'mode'>,
    hintLevels: readonly number[],
    counts: AnswerCounts,
): { events: AnalyticsEvent[]; counts: AnswerCounts } {
    if (exercise.mode === 'drill') return { events: [], counts };
    const activity = exercise.host.kind;
    const events: AnalyticsEvent[] = [];
    const answered = counts[activity] ?? 0;
    if (answered === 0) events.push({ name: 'first_answer', data: { activity } });
    const ofKind = counts[exercise.kind] ?? 0;
    if (ofKind < TRACKED_CARDS_PER_KIND) {
        const most = Math.max(0, ...hintLevels);
        const help: AnswerHelp = most >= 2 ? 'reveal' : most === 1 ? 'hint' : 'none';
        events.push({ name: 'exercise_answered', data: { kind: exercise.kind, card: ofKind === 0 ? 'first' : 'next', help } });
    }
    const cap = (n: number) => Math.min(TRACKED_CARDS_PER_KIND, n + 1);
    return { events, counts: { ...counts, [activity]: cap(answered), [exercise.kind]: cap(ofKind) } };
}

interface UmamiTracker {
    track(name: string, data: Record<string, string>): void;
}

declare global {
    interface Window {
        /** Defined once the deferred Umami script has loaded; absent outside production. */
        umami?: UmamiTracker;
    }
}

/**
 * Events sent while the Umami script is still downloading. The app's module script runs before
 * the deferred tag, and a returning learner's dataset comes from the HTTP cache, so a reload or
 * the PWA opening on /quiz can start a session before `window.umami` exists: dropping those
 * would undercount exactly the regular learners the event is for.
 */
const queued: AnalyticsEvent[] = [];

/**
 * Registered once, when the app starts, so the script's `load` or `error` is never missed.
 * Without a tag (local, CI, staging) nothing is ever queued; a blocked script drops the queue.
 */
let waitingForScript = watchScript();

function watchScript(): boolean {
    // Unit tests import this module without a DOM.
    if (!('document' in globalThis)) return false;
    const script = document.querySelector('script[data-website-id]');
    if (!script || window.umami) return false;
    script.addEventListener(
        'load',
        () => {
            waitingForScript = false;
            for (const event of queued.splice(0)) send(event);
        },
        { once: true },
    );
    script.addEventListener(
        'error',
        () => {
            waitingForScript = false;
            queued.length = 0;
        },
        { once: true },
    );
    return true;
}

function send(event: AnalyticsEvent): void {
    window.umami?.track(event.name, event.data);
}

/** Sends the event now if the tracker is there, after the script loads if it is on its way. */
export function trackEvent(event: AnalyticsEvent): void {
    if (waitingForScript && !window.umami) queued.push(event);
    else send(event);
}
