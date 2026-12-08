import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { firstStepOf } from '../../utils/firstStep.utils';
import { CONSTANTS } from '../../commons/constants';
import { userProgress, vocabProgress } from '../../test/fixtures';
import { VocabQuizScreen } from './VocabQuizScreen';

/** The quiz as the screen reads it: a session ended on `sessionState`, with `learned` words introduced. */
const quiz = vi.hoisted(() => ({ sessionState: 'session-complete', learned: 0 }));

vi.mock('../../context/useQuiz', () => ({
    useQuiz: () => ({
        state: {},
        sessionState: quiz.sessionState,
        nextReviewAt: new Date(Date.UTC(2026, 11, 8, 12)),
        actions: { overrideDailyLimit: () => undefined, startNewSession: () => undefined },
        sessionStats: { done: 12, waiting: 4 },
        nextGrammarSessionPreview: {
            firstStep: firstStepOf(userProgress({
                learningQueue: Array.from({ length: quiz.learned }, (_, i) => vocabProgress({ vocabId: `v${i}`, introductionAt: new Date(Date.UTC(2026, 11, 1)) })),
                grammarQueue: [],
            })),
        },
    }),
}));

function screenAt(sessionState: string, learned: number): string {
    quiz.sessionState = sessionState;
    quiz.learned = learned;
    return renderToStaticMarkup(<MemoryRouter><VocabQuizScreen onVocabClick={() => undefined} /></MemoryRouter>);
}

describe('VocabQuizScreen: the session end that opens grammar (issue 279)', () => {
    const opening = CONSTANTS.srs.grammar.wordsBeforeGrammar;

    it.each(['session-complete', 'waiting'])('offers "Start grammar" on %s once the words open it', state => {
        const html = screenAt(state, opening);
        expect(html).toContain('Start grammar');
        expect(html).toContain('Grammar is open.');
    });

    it('drops "start another session" from the cleared line once grammar opens, so it points at the primary button', () => {
        expect(screenAt('session-complete', opening)).not.toContain('Take a break, or start another session now.');
        expect(screenAt('session-complete', opening - 1)).toContain('Take a break, or start another session now.');
    });

    it.each(['session-complete', 'waiting'])('offers no grammar on %s short of the words', state => {
        expect(screenAt(state, opening - 1)).not.toContain('Start grammar');
    });
});
