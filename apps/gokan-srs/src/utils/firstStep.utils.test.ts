import { describe, expect, it } from 'vitest';
import { firstStepOf } from './firstStep.utils';
import { grammarProgress, userProgress, vocabProgress } from '../test/fixtures';

const introduced = new Date('2026-12-01T00:00:00Z');
const words = (learned: number, pending = 0) => [
    ...Array.from({ length: learned }, (_, i) => vocabProgress({ vocabId: `v${i}`, introductionAt: introduced })),
    ...Array.from({ length: pending }, (_, i) => vocabProgress({ vocabId: `p${i}`, introductionAt: null })),
];

describe('firstStepOf', () => {
    it('keeps grammar shut until the first words are learned, counting only introduced words', () => {
        const step = firstStepOf(userProgress({ learningQueue: words(8, 30) }));
        expect(step).toEqual({ learned: 8, threshold: 20, wordsReached: false, grammarOpen: false, grammarUnstarted: false });
    });

    it('opens grammar at the threshold, unstarted until a point is introduced', () => {
        const step = firstStepOf(userProgress({ learningQueue: words(20) }));
        expect(step.grammarOpen).toBe(true);
        expect(step.wordsReached).toBe(true);
        expect(step.grammarUnstarted).toBe(true);

        const started = firstStepOf(userProgress({ learningQueue: words(20), grammarQueue: [grammarProgress({ introductionAt: introduced })] }));
        expect(started.grammarUnstarted).toBe(false);
    });

    it('never locks out a learner who already has grammar under way', () => {
        const step = firstStepOf(userProgress({ learningQueue: words(3), grammarQueue: [grammarProgress({ introductionAt: introduced })] }));
        expect(step.grammarOpen).toBe(true);
        expect(step.wordsReached).toBe(false);
        expect(step.grammarUnstarted).toBe(false);
    });

    it('reads no progress as nothing learned', () => {
        expect(firstStepOf(null).grammarOpen).toBe(false);
    });
});
