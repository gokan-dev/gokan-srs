// src/context/quiz/grammarStageSelectors.ts
//
// A grammar review in two stages (issue #354): first the mix, every due point of the
// chapters that are settled, interleaved; then the chapters not settled yet, one block
// each, in teaching order. Whether a chapter is settled is derived from progress every
// time (grammarPointHolds), never stored. The plan is built once, at session start, by
// the same function the hub preview runs, so the count shown is what runs.
import type { GrammarChapter } from '@gokan/dataset-schema';
import type { GrammarProgress } from '../../models/grammar.model';
import type { PacingSettings } from '../../services/calibration';
import { grammarPointHolds, isGrammarDue } from '../../services/grammarScheduling';
import { CONSTANTS } from '../../commons/constants';

/** The chapters as a session plan reads them, and which points can be introduced at all. */
export interface GrammarCurriculum {
    chapters: readonly GrammarChapter[];
    /** GrammarSRSService.buildTeachabilityFilter: a point that can never be introduced does not keep its chapter unsettled. */
    isTeachable: (grammarId: string) => boolean;
}

/** A chapter as a stage names it: "Chapter 41 · て-form auxiliaries". `number` is its 1-based place in the teaching order. */
export interface GrammarStageChapter {
    id: string;
    number: number;
    title: string;
}

/**
 * A point's chapter as a stage names it (the first chapter that lists it), or undefined when
 * it is in none. The one way a stage finds a point's chapter: the session's plan and a point
 * learned during the session (which joins its chapter's block) name it alike.
 */
export function stageChapterOf(chapters: readonly GrammarChapter[], grammarId: string): GrammarStageChapter | undefined {
    const index = chapters.findIndex(chapter => chapter.points.includes(grammarId));
    if (index < 0) return undefined;
    const { id, title } = chapters[index];
    return { id, number: index + 1, title };
}

/** One stage of a session: the mix (`chapter: null`) or one unsettled chapter's due points. */
export interface GrammarSessionBlock {
    chapter: GrammarStageChapter | null;
    ids: string[];
}

/** What a session commits: its points in stage order, and the stages they fall in (empty without a teaching order). */
export interface GrammarSessionPlan {
    ids: string[];
    blocks: GrammarSessionBlock[];
}

/**
 * The chapters every teachable point of which holds (grammarPointHolds). A point not
 * introduced yet holds nothing, so its chapter is not settled; a point that can never be
 * introduced (isTeachable) is left out, so it cannot strand its chapter.
 */
export function selectSettledChapterIds(
    chapters: readonly GrammarChapter[],
    grammarQueue: readonly GrammarProgress[],
    isTeachable: (grammarId: string) => boolean,
): Set<string> {
    const byId = new Map(grammarQueue.map(g => [g.grammarId, g]));
    const holds = (id: string) => {
        const progress = byId.get(id);
        return !!progress && grammarPointHolds(progress);
    };
    return new Set(chapters
        .filter(chapter => chapter.points.every(id => !isTeachable(id) || holds(id)))
        .map(chapter => chapter.id));
}

/**
 * The session's stages over the points actionable now (`actionable`, in the order to
 * keep): the mix first (points of settled chapters, and any point in no chapter), then a
 * block per unsettled chapter, in teaching order, its points in the chapter's order.
 * Capped at `cap`: the mix first, then whole blocks while they fit, then the first block
 * left out, cut to fill what remains. Without a teaching order there are no stages: the
 * points are kept in their order, capped.
 */
export function planGrammarSession(
    actionable: readonly string[],
    curriculum: GrammarCurriculum | null,
    grammarQueue: readonly GrammarProgress[],
    cap: number,
): GrammarSessionPlan {
    if (!curriculum || curriculum.chapters.length === 0) return { ids: actionable.slice(0, cap), blocks: [] };

    const { chapters } = curriculum;
    const settled = selectSettledChapterIds(chapters, grammarQueue, curriculum.isTeachable);
    const stageOf = new Map(actionable.map(id => [id, stageChapterOf(chapters, id)]));

    const mixed = actionable.filter(id => {
        const chapter = stageOf.get(id);
        return !chapter || settled.has(chapter.id);
    });
    const blocks: GrammarSessionBlock[] = chapters.flatMap(({ id: chapterId, points }) => {
        if (settled.has(chapterId)) return [];
        const ids = points.filter(id => stageOf.get(id)?.id === chapterId);
        const chapter = ids.length > 0 ? stageOf.get(ids[0]) : undefined;
        return chapter ? [{ chapter, ids }] : [];
    });

    const kept = mixed.slice(0, cap);
    let room = cap - kept.length;
    const whole = new Set<number>();
    blocks.forEach((block, i) => {
        if (block.ids.length > room) return;
        whole.add(i);
        room -= block.ids.length;
    });
    const cut = room > 0 ? blocks.findIndex((_, i) => !whole.has(i)) : -1;
    const staged: GrammarSessionBlock[] = [
        ...(kept.length > 0 ? [{ chapter: null, ids: kept }] : []),
        ...blocks.flatMap((block, i) => {
            if (whole.has(i)) return [block];
            return i === cut ? [{ ...block, ids: block.ids.slice(0, room) }] : [];
        }),
    ];
    return { ids: staged.flatMap(block => block.ids), blocks: staged };
}

/** Every grammar point actionable right now (due, or awaiting a retry), as grammar ids - grammar's equivalent of collectActionableTaskKeys. */
export function collectActionableGrammarIds(
    queue: readonly GrammarProgress[],
    settings: Partial<PacingSettings> | null | undefined,
    now: Date
): string[] {
    return queue
        .filter(g => g.stage !== 'graduated' && (isGrammarDue(g, now, settings) || g.needsRetry))
        .map(g => g.grammarId);
}

/**
 * The plan of a session started now: what the hub preview counts and what the session
 * commits, the one function both run (the dedup-then-cap rule of the vocab session,
 * grammar's way: one card per point, so there is nothing to dedup).
 */
export function planGrammarSessionAt(
    queue: readonly GrammarProgress[],
    settings: Partial<PacingSettings> | null | undefined,
    curriculum: GrammarCurriculum | null,
    now: Date,
): GrammarSessionPlan {
    return planGrammarSession(collectActionableGrammarIds(queue, settings, now), curriculum, queue, CONSTANTS.srs.grammar.sessionCap);
}

/** The part of a session the stages read. */
export interface StagedSession {
    blocks?: readonly GrammarSessionBlock[];
    /** True until the learner continues past the pause between the mix and the chapter blocks. */
    pauseAfterMix?: boolean;
    /**
     * The chapters whose block has begun this session (issue #361): its reference card continued
     * past, or a card of the block answered (`withBlockStarted`). A chapter here never opens on its card.
     */
    cardsSeen?: readonly string[];
    /**
     * The chapter whose reference card was the last screen continued past, until the next answer
     * or lesson choice: the lesson right after it leaves out the chapter it has just announced.
     */
    cardJustShown?: string;
}

/**
 * The session past an answer on `grammarIds` (the reducer's, on Continue): the chapter block each
 * falls in counts as begun, so its reference card, if the card list arrives only now, never opens
 * halfway through it. Recorded rather than read from what is still actionable: a point answered
 * wrong stays actionable (needsRetry), and its block would look untouched.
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

/**
 * Whether a point's lesson opens with its chapter (title, summary, "1 of N"): on the chapter's
 * first point only, and not right after the chapter's reference card announced it (`cardJustShown`).
 */
export function lessonOpensChapter(chapter: { id: string; points: readonly string[] }, grammarId: string, cardJustShown: string | undefined): boolean {
    return chapter.points[0] === grammarId && chapter.id !== cardJustShown;
}

/** A chapter still to come, on the pause after the mix: how many of its cards are left. */
export interface UpcomingChapter {
    chapter: GrammarStageChapter;
    cards: number;
}

/**
 * Where the session stands: in the mix or a chapter's block (`position` of `total`, the
 * card on screen within its stage), or at the pause between the two, which lists the
 * chapters still to come, or at the start of a chapter's block whose chapter has a reference
 * card (issue #361), shown once a session. Null without stages, or once every planned stage is done.
 */
export type GrammarStage =
    | { kind: 'mixed'; position: number; total: number }
    | { kind: 'chapter'; chapter: GrammarStageChapter; position: number; total: number }
    | { kind: 'stage-change'; upcoming: UpcomingChapter[] }
    | { kind: 'chapter-card'; chapter: GrammarStageChapter };

/** The first block with a card left to answer, and its index. */
function currentBlockOf(blocks: readonly GrammarSessionBlock[], actionable: ReadonlySet<string>): number {
    return blocks.findIndex(block => block.ids.some(id => actionable.has(id)));
}

/**
 * The points the next card is picked among: the current stage's left to answer. Null
 * when the session has no stages, or none has a card left (then any actionable point is
 * served, as before the stages existed: one that came due since, or past the cap).
 */
export function stageCandidates(session: StagedSession | null, actionable: ReadonlySet<string>): Set<string> | null {
    const blocks = session?.blocks ?? [];
    const i = currentBlockOf(blocks, actionable);
    return i < 0 ? null : new Set(blocks[i].ids.filter(id => actionable.has(id)));
}

/**
 * The chapter whose block is on screen, as the session stands without any reference card: the
 * card list arriving now must not open this block on its card, since a card of it (or its
 * feedback, or a half-typed answer) is already showing. Null in the mix, at the pause after it
 * (the next block is not reached yet, so it still opens on its card), or without stages.
 */
export function chapterOnScreen(session: StagedSession | null, actionable: ReadonlySet<string>): string | null {
    const stage = selectGrammarStage(session, actionable);
    return stage?.kind === 'chapter' ? stage.chapter.id : null;
}

/** See GrammarStage. `hasCard`: whether a chapter has a reference card. */
export function selectGrammarStage(
    session: StagedSession | null,
    actionable: ReadonlySet<string>,
    hasCard: (chapterId: string) => boolean = () => false,
): GrammarStage | null {
    const blocks = session?.blocks ?? [];
    const i = currentBlockOf(blocks, actionable);
    if (i < 0) return null;
    const block = blocks[i];
    const left = (b: GrammarSessionBlock) => b.ids.filter(id => actionable.has(id)).length;
    const mixFirst = blocks[0]?.chapter === null;
    if (session?.pauseAfterMix && mixFirst && i > 0) {
        return {
            kind: 'stage-change',
            upcoming: blocks.slice(i).flatMap(b => (b.chapter && left(b) > 0 ? [{ chapter: b.chapter, cards: left(b) }] : [])),
        };
    }
    // Only before the block's first answer (withBlockStarted records it): the card list can arrive
    // after a session started, and a card that opens a chapter is never shown halfway through it.
    if (block.chapter && hasCard(block.chapter.id) && !session?.cardsSeen?.includes(block.chapter.id) && left(block) === block.ids.length) {
        return { kind: 'chapter-card', chapter: block.chapter };
    }
    const total = block.ids.length;
    const position = Math.min(total - left(block) + 1, total);
    return block.chapter ? { kind: 'chapter', chapter: block.chapter, position, total } : { kind: 'mixed', position, total };
}
