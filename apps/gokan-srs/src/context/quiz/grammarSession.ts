// src/context/quiz/grammarSession.ts
//
// How the reducers move a grammar session's chapter state (issue #361). A transition, not a
// selector: grammarStageSelectors reads `cardsSeen` and `cardJustShown`, this is where an answer
// or a lesson choice writes them (exerciseReducer, grammarReducer).
import type { StagedSession } from './grammarStageSelectors';

/**
 * The session past an answer on `grammarIds` (the reducer's, on Submit and on Continue): the
 * chapter block each falls in counts as begun, so its reference card, if the card list arrives
 * only now, never opens halfway through it. Recorded rather than read from what is still
 * actionable: a point answered wrong stays actionable (needsRetry), and its block would look
 * untouched. It also ends what a reference card just announced (`cardJustShown`).
 */
export function withBlockStarted<T extends StagedSession>(session: T, grammarIds: readonly string[]): T {
    const seen = session.cardsSeen ?? [];
    const begun = (session.blocks ?? []).flatMap(b => (
        b.chapter && !seen.includes(b.chapter.id) && b.ids.some(id => grammarIds.includes(id)) ? [b.chapter.id] : []
    ));
    const unchanged = begun.length === 0 && session.cardJustShown === undefined;
    if (unchanged) return session;
    const next: T = { ...session, cardsSeen: [...seen, ...new Set(begun)] };
    delete next.cardJustShown;
    return next;
}
