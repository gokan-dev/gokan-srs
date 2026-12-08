import { WaitingScreen } from "../../components/WaitingScreen";
import { ExhaustedScreen } from "../../components/ExhaustedScreen";
import { SessionCompleteScreen } from "../../components/SessionCompleteScreen";
import { SessionProgress } from "../../components/SessionProgress";
import type { SessionHistoryEntry } from "../../components/SessionProgress";
import { ExerciseCard } from "../exercise/ExerciseCard";
import { LoadingScreen } from "../../components/LoadingScreen";
import { useQuiz } from "../../context/useQuiz";
import VocabIntroCard from "../../components/VocabIntroCard";
import { LearnKanjiCard } from "../../components/LearnKanjiCard";
import { vocabPath } from "../../utils/navigation.utils";
import { useNavigate } from "react-router-dom";

interface VocabQuizScreenProps {
    onVocabClick: (vocabId: string) => void;
}

export function VocabQuizScreen({ onVocabClick }: VocabQuizScreenProps) {
    const { state, shouldShowIntro, sessionState, nextReviewAt, actions, exercises, sessionStats, nextGrammarSessionPreview } = useQuiz();
    const navigate = useNavigate();
    const { firstStep } = nextGrammarSessionPreview;
    // Whichever way the session that reached the first words ends, it offers grammar next.
    const grammarOpened = firstStep.grammarUnstarted
        ? { learned: firstStep.learned, onStart: () => void navigate('/grammar') }
        : undefined;

    // Exhaustive switch over every SessionState - this is the single place that
    // decides what the quiz screen shows, replacing what used to be three
    // independent decision points (a queue-level memo, a session-view function,
    // and an ad-hoc currentProgress.introductionAt check here) that could drift
    // out of agreement.
    switch (sessionState) {
        case "waiting":
            return (
                <WaitingScreen
                    nextReviewAt={nextReviewAt!}
                    onLearnMore={actions.overrideDailyLimit}
                    grammarOpened={grammarOpened}
                />
            );

        case "exhausted":
            return <ExhaustedScreen />;

        case "session-complete":
            return (
                <SessionCompleteScreen
                    completed={sessionStats.done}
                    waiting={sessionStats.waiting}
                    onStartAnother={actions.startNewSession}
                    grammarOpened={grammarOpened}
                />
            );

        case "learn-kanji":
            if (!state.nextKanjiToLearn) return <LoadingScreen />;
            return (
                <div className="flex flex-col flex-1 items-center justify-center w-full">
                    <LearnKanjiCard
                        nextKanji={state.nextKanjiToLearn}
                        onUnlock={() => actions.learnNextKanji()}
                    />
                </div>
            );

        case "review":
        case "learn": {
            if (state.isLoadingVocab || !state.currentVocab) {
                return <LoadingScreen />;
            }

            if (shouldShowIntro) {
                return (
                    <VocabIntroCard
                        vocab={state.currentVocab}
                        sentence={state.introSentence}
                        onVocabClick={onVocabClick}
                        onLearn={() => actions.saveVocabIntroChoice(state.currentVocab!, 'learn')}
                        onSkip={() => actions.saveVocabIntroChoice(state.currentVocab!, 'skip')}
                    />
                );
            }

            const history: SessionHistoryEntry[] = state.sessionHistory.map((item, index) => ({
                key: `${item.vocabId}-${index}`,
                href: vocabPath(item.vocabId),
                label: item.writtenForm,
                result: item.result,
                delta: item.delta,
                vocabDelta: item.vocabDelta,
                vocabBreakdown: item.vocabBreakdown,
            }));

            return (
                <div className="flex flex-col flex-1 items-center w-full">
                    <SessionProgress stats={sessionStats} history={history} gains={state.sessionGains} waitingNoun="vocab" />

                    <div className="flex-1 flex items-center justify-center py-6 w-full">
                        <ExerciseCard api={exercises.vocab} onVocabClick={onVocabClick} />
                    </div>
                </div>
            );
        }

        default: {
            // Compile-time exhaustiveness check: if a new SessionState is ever
            // added without handling it above, this line fails to typecheck.
            const _exhaustive: never = sessionState;
            return _exhaustive;
        }
    }
}
