import { describe, expect, it } from 'vitest';
import type { GrammarChapter } from '@gokan/dataset-schema';
import type { GrammarProgress } from '../../models/grammar.model';
import { grammarProgress, reviewLog, srsEntry, userProgress } from '../../test/fixtures';
import { CONSTANTS } from '../../commons/constants';
import { selectNextGrammarSessionPreview, selectNextGrammarView } from './grammarSelectors';
import {
    chapterOnScreen,
    collectActionableGrammarIds,
    lessonOpensChapter,
    planGrammarSession,
    planGrammarSessionAt,
    selectGrammarStage,
    selectSettledChapterIds,
    stageCandidates,
    stageChapterOf,
    withBlockStarted,
    type GrammarCurriculum,
    type StagedSession,
} from './grammarStageSelectors';

const now = new Date('2026-12-01T12:00:00Z');
const past = new Date('2026-11-30T12:00:00Z');
const introduced = new Date('2026-10-01T00:00:00Z');

/** A point that holds: two passes in a row, a week apart; due now unless `due: false`. */
const holding = (grammarId: string, { due = true } = {}): GrammarProgress => grammarProgress({
    grammarId, introductionAt: introduced, totalReviews: 2,
    entry: srsEntry({ memoryStrength: 10, interval: 8, dueDate: due ? past : new Date('2027-01-01T00:00:00Z'), history: [reviewLog(), reviewLog()] }),
});
/** A point that does not hold yet: one pass, a short interval; due now. */
const settling = (grammarId: string, overrides: Partial<GrammarProgress> = {}): GrammarProgress => grammarProgress({
    grammarId, introductionAt: introduced, totalReviews: 1,
    entry: srsEntry({ memoryStrength: 2, interval: 1, dueDate: past, history: [reviewLog()] }),
    ...overrides,
});
/** The same point after a lapse: its last review wrong, awaiting its retry. */
const lapsed = (grammarId: string): GrammarProgress => grammarProgress({
    grammarId, introductionAt: introduced, totalReviews: 3, needsRetry: true,
    entry: srsEntry({ memoryStrength: 3, interval: 8, dueDate: new Date('2027-01-01T00:00:00Z'), history: [reviewLog(), reviewLog(), reviewLog({ result: 'wrong' })] }),
});

const chapter = (id: string, points: string[]): GrammarChapter => ({ id, title: `Title of ${id}`, summary: '', jlptLevel: 5, points });
const chapters = [chapter('c1', ['a1', 'a2']), chapter('c2', ['b1', 'b2']), chapter('c3', ['c1p', 'c2p'])];
const curriculum: GrammarCurriculum = { chapters, isTeachable: () => true };

describe('stageChapterOf', () => {
    it('names a point\'s chapter by its place in the teaching order', () => {
        expect(stageChapterOf(chapters, 'b2')).toEqual({ id: 'c2', number: 2, title: 'Title of c2' });
        expect(stageChapterOf(chapters, 'nowhere')).toBeUndefined();
    });

    it('names a point listed twice by its first chapter, as the plan\'s block for it', () => {
        const twice = [chapter('c1', ['a1', 'x']), chapter('c2', ['x', 'b1'])];
        expect(stageChapterOf(twice, 'x')).toEqual({ id: 'c1', number: 1, title: 'Title of c1' });
        const plan = planGrammarSession(['x', 'b1'], { chapters: twice, isTeachable: () => true }, [], 10);
        expect(plan.blocks).toEqual([
            { chapter: stageChapterOf(twice, 'x'), ids: ['x'] },
            { chapter: stageChapterOf(twice, 'b1'), ids: ['b1'] },
        ]);
    });
});

describe('selectSettledChapterIds', () => {
    it('settles a chapter whose every point holds', () => {
        expect(selectSettledChapterIds(chapters, [holding('a1'), holding('a2')], () => true)).toEqual(new Set(['c1']));
    });

    it('unsettles the whole chapter when one point has lapsed', () => {
        expect(selectSettledChapterIds(chapters, [holding('a1'), lapsed('a2')], () => true).has('c1')).toBe(false);
    });

    it('does not settle a chapter with a point not introduced yet, unless that point can never be', () => {
        const queue = [holding('a1'), grammarProgress({ grammarId: 'a2', introductionAt: null })];
        expect(selectSettledChapterIds(chapters, queue, () => true).has('c1')).toBe(false);
        expect(selectSettledChapterIds(chapters, [holding('a1')], () => true).has('c1')).toBe(false);
        expect(selectSettledChapterIds(chapters, [holding('a1')], id => id !== 'a2').has('c1')).toBe(true);
    });
});

describe('planGrammarSession', () => {
    const queue = [holding('a1'), holding('a2'), settling('b1'), settling('b2'), settling('c1p'), holding('loose')];
    const actionable = ['b2', 'a1', 'loose', 'c1p', 'b1', 'a2'];

    it('puts the settled chapters\' points (and any in no chapter) in the mix, then a block per unsettled chapter in teaching order', () => {
        const plan = planGrammarSession(actionable, curriculum, queue, 100);
        expect(plan.blocks).toEqual([
            { chapter: null, ids: ['a1', 'loose', 'a2'] },
            { chapter: { id: 'c2', number: 2, title: 'Title of c2' }, ids: ['b1', 'b2'] },
            { chapter: { id: 'c3', number: 3, title: 'Title of c3' }, ids: ['c1p'] },
        ]);
        expect(plan.ids).toEqual(['a1', 'loose', 'a2', 'b1', 'b2', 'c1p']);
    });

    it('caps the mix first, then takes whole blocks before cutting one', () => {
        // Room for the mix (3) and 1 more: c2's block (2) does not fit whole, c3's (1) does.
        expect(planGrammarSession(actionable, curriculum, queue, 4).blocks.map(b => b.chapter?.id ?? 'mix')).toEqual(['mix', 'c3']);
        expect(planGrammarSession(actionable, curriculum, queue, 5).blocks.map(b => [b.chapter?.id ?? 'mix', b.ids.length])).toEqual([['mix', 3], ['c2', 2]]);
        // No block fits whole in the room left: the first is cut to fill it.
        const cut = planGrammarSession(actionable.filter(id => id !== 'c1p'), curriculum, queue, 4);
        expect(cut.blocks.map(b => [b.chapter?.id ?? 'mix', b.ids.length])).toEqual([['mix', 3], ['c2', 1]]);
        expect(planGrammarSession(actionable, curriculum, queue, 2).blocks).toEqual([{ chapter: null, ids: ['a1', 'loose'] }]);
    });

    it('has no stages without a teaching order: the points in their order, capped', () => {
        expect(planGrammarSession(actionable, null, queue, 4)).toEqual({ ids: actionable.slice(0, 4), blocks: [] });
    });
});

describe('the stages as the session serves them', () => {
    const blocks = [
        { chapter: null, ids: ['a1', 'a2'] },
        { chapter: { id: 'c2', number: 2, title: 'Title of c2' }, ids: ['b1', 'b2'] },
        { chapter: { id: 'c3', number: 3, title: 'Title of c3' }, ids: ['c1p'] },
    ];

    it('serves the mix, then pauses, then each chapter\'s block in turn', () => {
        const session = { blocks, pauseAfterMix: true };
        expect(stageCandidates(session, new Set(['a2', 'b1', 'c1p']))).toEqual(new Set(['a2']));
        expect(selectGrammarStage(session, new Set(['a2', 'b1', 'b2', 'c1p']))).toEqual({ kind: 'mixed', position: 2, total: 2 });
        expect(selectGrammarStage(session, new Set(['b1', 'c1p']))).toEqual({
            kind: 'stage-change',
            upcoming: [{ chapter: blocks[1].chapter, cards: 1 }, { chapter: blocks[2].chapter, cards: 1 }],
        });
        const continued = { blocks, pauseAfterMix: false };
        expect(stageCandidates(continued, new Set(['b1', 'c1p']))).toEqual(new Set(['b1']));
        expect(selectGrammarStage(continued, new Set(['b1', 'c1p']))).toEqual({ kind: 'chapter', chapter: blocks[1].chapter, position: 2, total: 2 });
        expect(selectGrammarStage(continued, new Set(['c1p']))).toEqual({ kind: 'chapter', chapter: blocks[2].chapter, position: 1, total: 1 });
    });

    it('opens a chapter\'s block on its reference card, once a session, only for a chapter that has one (issue #361)', () => {
        const hasCard = (id: string) => id === 'c2';
        const after = { blocks, pauseAfterMix: true };
        // The pause after the mix comes first; the card waits for the block it opens.
        expect(selectGrammarStage(after, new Set(['b1', 'c1p']), hasCard)?.kind).toBe('stage-change');
        expect(selectGrammarStage({ blocks, pauseAfterMix: false }, new Set(['b1', 'b2', 'c1p']), hasCard)).toEqual({ kind: 'chapter-card', chapter: blocks[1].chapter });
        expect(selectGrammarStage({ blocks, pauseAfterMix: false, cardsSeen: ['c2'] }, new Set(['b1', 'b2', 'c1p']), hasCard)).toEqual({ kind: 'chapter', chapter: blocks[1].chapter, position: 1, total: 2 });
        // A block already started (the card list arrived late) carries on without it.
        expect(selectGrammarStage({ blocks, pauseAfterMix: false }, new Set(['b1', 'c1p']), hasCard)).toEqual({ kind: 'chapter', chapter: blocks[1].chapter, position: 2, total: 2 });
        // A chapter without a card goes straight to its cards.
        expect(selectGrammarStage({ blocks, cardsSeen: ['c2'] }, new Set(['c1p']), hasCard)).toEqual({ kind: 'chapter', chapter: blocks[2].chapter, position: 1, total: 1 });
        // The mix has no card.
        expect(selectGrammarStage({ blocks }, new Set(['a1']), () => true)?.kind).toBe('mixed');
    });

    it('never opens a block on its card once a card of it was answered, even wrong and still actionable (issue #361)', () => {
        const hasCard = (id: string) => id === 'c2';
        // b1 answered wrong: needsRetry keeps it actionable, so the block's actionable count is still whole.
        const answered = withBlockStarted<StagedSession>({ blocks, pauseAfterMix: false }, ['b1']);
        expect(answered.cardsSeen).toEqual(['c2']);
        expect(selectGrammarStage(answered, new Set(['b1', 'b2', 'c1p']), hasCard)).toEqual({ kind: 'chapter', chapter: blocks[1].chapter, position: 1, total: 2 });
        // A point of the mix begins no chapter, and a session with nothing to record is kept as it is.
        const mixOnly = { blocks, pauseAfterMix: false };
        expect(withBlockStarted(mixOnly, ['a1'])).toBe(mixOnly);
    });

    it('names the block on screen when the card list arrives late, and only a block already reached (issue #361)', () => {
        const hasCard = (id: string) => id === 'c2' || id === 'c3';
        const session: StagedSession = { blocks, pauseAfterMix: false };
        // b1's card is on screen (nothing graded yet) when the list arrives: that block begins without its card.
        const onScreen = chapterOnScreen(session, new Set(['b1', 'b2', 'c1p']));
        expect(onScreen).toBe('c2');
        const begun: StagedSession = { ...session, cardsSeen: [onScreen ?? ''] };
        expect(selectGrammarStage(begun, new Set(['b1', 'b2', 'c1p']), hasCard)).toEqual({ kind: 'chapter', chapter: blocks[1].chapter, position: 1, total: 2 });
        // The next block with a card still opens on it.
        expect(selectGrammarStage(begun, new Set(['c1p']), hasCard)).toEqual({ kind: 'chapter-card', chapter: blocks[2].chapter });
        // In the mix, or at the pause after it, no chapter block is reached yet.
        expect(chapterOnScreen({ blocks }, new Set(['a1', 'b1']))).toBeNull();
        expect(chapterOnScreen({ blocks, pauseAfterMix: true }, new Set(['b1']))).toBeNull();
        expect(chapterOnScreen(null, new Set(['b1']))).toBeNull();
    });

    it('ends what a reference card just announced on the next answer (issue #361)', () => {
        const announced = { blocks, cardsSeen: ['c2'], cardJustShown: 'c2' };
        const next = withBlockStarted(announced, ['b1']);
        expect(next.cardJustShown).toBeUndefined();
        expect(next.cardsSeen).toEqual(['c2']);
    });

    it('opens a lesson with its chapter on its first point, unless the chapter\'s card has just announced it (issue #361)', () => {
        const chapter = { id: 'c2', points: ['b1', 'b2'] };
        expect(lessonOpensChapter(chapter, 'b1', undefined)).toBe(true);
        expect(lessonOpensChapter(chapter, 'b1', 'c3')).toBe(true);
        expect(lessonOpensChapter(chapter, 'b1', 'c2')).toBe(false);
        expect(lessonOpensChapter(chapter, 'b2', undefined)).toBe(false);
    });

    it('leaves the stages once every planned card is answered, and has none without blocks', () => {
        expect(stageCandidates({ blocks }, new Set(['late']))).toBeNull();
        expect(selectGrammarStage({ blocks }, new Set(['late']))).toBeNull();
        expect(selectGrammarStage({ blocks: [] }, new Set(['a1']))).toBeNull();
    });

    it('picks the next card within the current stage', () => {
        const progress = userProgress({ grammarQueue: [settling('b1'), holding('a1')] });
        const grammarSession = { committed: ['a1', 'b1'], blocks: [{ chapter: null, ids: ['a1'] }, blocks[1]], pauseAfterMix: true };
        const view = selectNextGrammarView({ progress, settings: null, grammarIntroCandidates: [], currentGrammarPoint: null, grammarSession }, false, now);
        expect(view.queueItem).toEqual({ grammarId: 'a1' });
    });
});

describe('the hub preview and the session (issue #354)', () => {
    it('count the same cards: the preview buckets the plan the session commits', () => {
        const extra = Array.from({ length: CONSTANTS.srs.grammar.sessionCap }, (_, i) => settling(`x${i}`));
        const progress = userProgress({ grammarQueue: [holding('a1'), holding('a2'), settling('b1'), lapsed('b2'), settling('n', { totalReviews: 0 }), ...extra] });
        const withExtra: GrammarCurriculum = { ...curriculum, chapters: [...chapters, chapter('cx', extra.map(g => g.grammarId))] };
        const plan = planGrammarSessionAt(progress.grammarQueue, null, withExtra, now);
        const preview = selectNextGrammarSessionPreview({ progress, settings: null }, now, withExtra);

        expect(plan.ids).toHaveLength(CONSTANTS.srs.grammar.sessionCap);
        expect(collectActionableGrammarIds(progress.grammarQueue, null, now).length).toBeGreaterThan(plan.ids.length);
        expect(preview.review + preview.new + preview.retries).toBe(plan.ids.length);
        // The mix first (the point in no chapter with it), then c2, then cx cut to the cap.
        expect(plan.blocks.map(b => b.chapter?.id ?? 'mix')).toEqual(['mix', 'c2', 'cx']);
        expect(plan.blocks[0].ids).toEqual(['a1', 'a2', 'n']);
    });
});
