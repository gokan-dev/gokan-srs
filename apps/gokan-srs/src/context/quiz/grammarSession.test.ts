import { describe, expect, it } from 'vitest';
import { selectGrammarStage, type GrammarSessionBlock, type StagedSession } from './grammarStageSelectors';
import { withBlockStarted } from './grammarSession';

describe('withBlockStarted', () => {
    const blocks: GrammarSessionBlock[] = [
        { chapter: null, ids: ['a1', 'a2'] },
        { chapter: { id: 'c2', number: 2, title: 'Title of c2' }, ids: ['b1', 'b2'] },
        { chapter: { id: 'c3', number: 3, title: 'Title of c3' }, ids: ['c1p'] },
    ];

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

    it('ends what a reference card just announced on the next answer (issue #361)', () => {
        const announced = { blocks, cardsSeen: ['c2'], cardJustShown: 'c2' };
        const next = withBlockStarted(announced, ['b1']);
        expect(next.cardJustShown).toBeUndefined();
        expect(next.cardsSeen).toEqual(['c2']);
    });
});
