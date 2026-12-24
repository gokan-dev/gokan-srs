import React, { useCallback, useEffect, useReducer, useState } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_SETTINGS } from '../../models/user.model';
import type { VocabProgress } from '../../models/vocabulary.model';
import type { GrammarProgress } from '../../models/grammar.model';
import { ProgressUnavailableError, StorageService } from '../../services/storage.service';
import type { SessionState } from '../../models/state.model';
import { QuizContext } from '../useQuiz';
import { initialState, quizReducer } from './quizReducer';
import type { QuizState } from './quizReducer';
import type { SessionStats, NextSessionPreview } from './quizSelectors';
import { useQuizOrchestration, type QuizActions } from './useQuizOrchestration';
import { useGrammarOrchestration } from './useGrammarOrchestration';
import { useDrillOrchestration } from './useDrillOrchestration';
import type { DrillActions } from './useDrillOrchestration';
import type { GrammarActions, PendingGrammarChapterLesson } from './useGrammarOrchestration';
import type { ExerciseTurnApi } from './useExerciseTurn';
import type { ExerciseHost } from './exerciseReducer';
import type { GrammarStage } from './grammarStageSelectors';
import type { GrammarSessionState, NextGrammarSessionPreview, GrammarSessionStats, HubChapterStatus } from './grammarSelectors';

export interface QuizContextValue {
    state: QuizState;
    sessionState: SessionState;
    nextReviewAt: Date | null;
    currentProgress: VocabProgress | null;
    /** True when the currently-loaded vocab hasn't been introduced yet and should show the intro card. */
    shouldShowIntro: boolean;
    isSetupComplete: boolean;
    /** Progress counter for the active study session (done/total, retries, waiting). */
    sessionStats: SessionStats;
    /** Preview of what the next study session will contain (review/new/retries), shown on the Main hub. */
    nextSessionPreview: NextSessionPreview;

    actions: QuizActions;
    /** The exercise on screen in each activity, and how to answer it (useExerciseTurn). */
    exercises: Record<ExerciseHost, ExerciseTurnApi>;

    /* ---------- Grammar activity (see useGrammarOrchestration.ts) ---------- */
    grammarSessionState: GrammarSessionState;
    grammarNextReviewAt: Date | null;
    currentGrammarProgress: GrammarProgress | null;
    shouldShowGrammarIntro: boolean;
    nextGrammarSessionPreview: NextGrammarSessionPreview;
    /** Progress counter for the active grammar study session (done/total, retries, waiting) - mirrors sessionStats. */
    grammarSessionStats: GrammarSessionStats;
    /** The hub's grammar chapter status (current/next/complete) plus that chapter's (or the whole curriculum's) three-way progress tally - undefined until it has loaded, null when the teaching order failed to load. Always shown, independent of nextGrammarSessionPreview.new - see grammarSelectors.ts's describeHubChapter. */
    grammarHubChapter: HubChapterStatus | null | undefined;
    /** The end-of-chapter review step, when a chapter has just completed and has anchored contrast lessons - null otherwise. */
    pendingGrammarChapterLesson: PendingGrammarChapterLesson | null;
    /** Where the grammar session stands among its stages (issue #354): the mix, a chapter's block, or the pause between. Null without stages. */
    grammarStage: GrammarStage | null;
    grammarActions: GrammarActions;
    /** The contrast drill on screen, if any (state.drill; its card is exercises.drill). */
    drillActions: DrillActions;
    /** Called by PageRenderedSignal once the first page has rendered; starts the study flow's background loads. */
    markPageRendered: () => void;
}

export const QuizProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [state, dispatch] = useReducer(quizReducer, {
        ...initialState,
        settings: StorageService.loadSettings() ?? DEFAULT_SETTINGS,
    });

    // Progress is read asynchronously (IndexedDB); App shows a loading state until it is in.
    useEffect(() => {
        StorageService.loadProgress().then(
            progress => dispatch({ type: 'PROGRESS_LOADED', payload: { progress } }),
            (error: unknown) => {
                console.error('[QuizProvider] Could not read progress', error);
                const message = error instanceof ProgressUnavailableError
                    ? error.message
                    : 'Your saved progress could not be read. Reload the page to try again.';
                dispatch({ type: 'PROGRESS_LOAD_FAILED', payload: { message } });
            },
        );
    }, []);

    const [pageRendered, setPageRendered] = useState(false);
    const markPageRendered = useCallback(() => setPageRendered(true), []);

    const { actions, exercise, nextView, currentProgress, sessionStats, nextSessionPreview } = useQuizOrchestration(state, dispatch, pageRendered);
    const {
        grammarActions,
        grammarExercise,
        grammarNextView,
        currentGrammarProgress,
        nextGrammarSessionPreview,
        grammarSessionStats,
        grammarHubChapter,
        pendingGrammarChapterLesson,
        grammarStage,
    } = useGrammarOrchestration(state, dispatch, pageRendered);
    const { drillExercise, drillActions } = useDrillOrchestration(state, dispatch);

    return (
        <QuizContext.Provider
            value={{
                state,
                sessionState: nextView.sessionState,
                nextReviewAt: nextView.nextReviewAt,
                currentProgress,
                shouldShowIntro: nextView.shouldShowIntro,
                isSetupComplete: !!state.progress,
                sessionStats,
                nextSessionPreview,
                actions,
                exercises: { vocab: exercise, grammar: grammarExercise, drill: drillExercise },
                grammarSessionState: grammarNextView.sessionState,
                grammarNextReviewAt: grammarNextView.nextReviewAt,
                currentGrammarProgress,
                shouldShowGrammarIntro: grammarNextView.shouldShowIntro,
                nextGrammarSessionPreview,
                grammarSessionStats,
                grammarHubChapter,
                pendingGrammarChapterLesson,
                grammarStage,
                grammarActions,
                drillActions,
                markPageRendered,
            }}
        >
            {children}
        </QuizContext.Provider>
    );
};
