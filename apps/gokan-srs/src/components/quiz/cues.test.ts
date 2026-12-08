import { describe, expect, it } from 'vitest';
import { EXERCISE_CUES } from './cues';

describe('exercise cues (no tutorial, issue #279)', () => {
    it('stay a fixed set: a new instruction is a deliberate change', () => {
        expect(EXERCISE_CUES).toEqual([
            'Translate into Japanese',
            'Choose what fits the sentence',
            'Choose what fits the situation best',
            'No quizzable words in this example. Study it instead.',
        ]);
    });

    it('are each one short line, never a paragraph explaining how a card works', () => {
        for (const cue of EXERCISE_CUES) {
            expect(cue.split(/\s+/).length).toBeLessThanOrEqual(10);
            // At most two short sentences, and no exclamation (no cheerleading) or question.
            expect(cue.split('. ').length).toBeLessThanOrEqual(2);
            expect(cue).not.toMatch(/[!?:]/);
        }
    });
});
