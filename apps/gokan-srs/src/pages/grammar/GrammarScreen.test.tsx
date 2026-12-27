import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ZERO_SESSION_GAINS } from '../../context/quiz/quizReducer';
import type { GrammarStage } from '../../context/quiz/grammarStageSelectors';
import { GrammarScreen } from './GrammarScreen';

const stage: GrammarStage = {
    kind: 'stage-change',
    upcoming: [{ chapter: { id: 'n5-c02', number: 4, title: 'Existence and place' }, cards: 3 }],
};

vi.mock('../../context/Responsive/useResponsive', () => ({ useResponsive: () => ({ isMobile: false }) }));
vi.mock('../../context/useQuiz', () => ({
    useQuiz: () => ({
        state: { progress: null, grammarSessionHistory: [], grammarSessionGains: ZERO_SESSION_GAINS, isLoadingGrammar: true, currentGrammarPoint: null },
        exercises: {},
        grammarSessionState: 'review',
        grammarNextReviewAt: null,
        shouldShowGrammarIntro: false,
        grammarActions: { continueGrammarStage: () => {} },
        grammarSessionStats: { done: 3, total: 6, retriesPending: 0, waiting: 0, moreNew: false },
        pendingGrammarChapterLesson: null,
        nextGrammarSessionPreview: {},
        grammarStage: stage,
    }),
}));

describe('GrammarScreen', () => {
    // rc.2: the pause returned before the session frame, so the bar and "3 / 6" went away and the card jumped up.
    it('keeps the session\'s bar and counter over the pause between the stages', () => {
        const html = renderToStaticMarkup(<MemoryRouter><GrammarScreen onVocabClick={() => {}} /></MemoryRouter>);
        expect(html).toContain('data-upcoming-chapters');
        expect(html).toContain('role="progressbar"');
        expect(html.replace(/<[^>]+>/g, '')).toContain('3 / 6');
    });
});
