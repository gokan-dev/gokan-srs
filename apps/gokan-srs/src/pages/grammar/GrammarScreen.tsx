import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuiz } from "../../context/useQuiz";
import { ActivityStatusCard } from "../../components/ActivityStatusCard";
import { SessionProgress } from "../../components/SessionProgress";
import type { SessionHistoryEntry } from "../../components/SessionProgress";
import { GrammarIntroCard } from "./GrammarIntroCard";
import { ExerciseCard } from "../exercise/ExerciseCard";
import { GrammarChapterLessonCard } from "./GrammarChapterLessonCard";
import { GrammarChapterCard, GrammarStageChange, GrammarStageLine } from "./GrammarStage";
import { useIntroducedGrammarIds } from "../../hooks/useIntroducedGrammarIds";
import { useNow } from "../../hooks/useNow";
import { formatMinutes, minutesUntil } from "../../utils/time.utils";
import { grammarPath } from "../../utils/navigation.utils";

/**
 * Route /grammar - the Grammar activity, alongside the vocab quiz on /quiz.
 * Mirrors VocabQuizScreen's exhaustive switch over session state, minus the
 * 'learn-kanji' case: grammar has no kanji-gated learning step (see
 * GrammarSessionState in grammarSelectors.ts).
 */
interface GrammarScreenProps {
    onVocabClick: (vocabId: string) => void;
}

/**
 * The way on from a status card: one text link on its own line, in the UI sans as all English
 * copy. A block span, not a div: the card sets its message in a paragraph.
 */
function StatusLink({ to, children }: { to: string; children: string }) {
    return (
        <span className="block mt-3">
            <Link to={to} className="text-accent font-sans text-sm hover:underline">{children}</Link>
        </span>
    );
}

export function GrammarScreen({ onVocabClick }: GrammarScreenProps) {
    const {
        state,
        exercises,
        grammarSessionState,
        grammarNextReviewAt,
        shouldShowGrammarIntro,
        grammarActions,
        grammarSessionStats,
        pendingGrammarChapterLesson,
        nextGrammarSessionPreview,
        grammarStage,
    } = useQuiz();

    const knownGrammarIds = useIntroducedGrammarIds();
    const now = useNow();

    switch (grammarSessionState) {
        case "waiting": {
            const minutes = grammarNextReviewAt ? minutesUntil(grammarNextReviewAt, now) : 1;
            return (
                <ActivityStatusCard title="You're done for now">
                    Your next grammar review will be available in{' '}
                    <strong>{formatMinutes(minutes)}</strong>.
                    <StatusLink to="/grammar/browse">Browse all grammar points</StatusLink>
                </ActivityStatusCard>
            );
        }

        case "exhausted": {
            // Reached before the first words (by its tab or a link): grammar is shut, and says how far it is.
            const { firstStep } = nextGrammarSessionPreview;
            if (!firstStep.grammarOpen) {
                return (
                    <ActivityStatusCard title={`Grammar opens at ${firstStep.threshold} words`}>
                        {firstStep.learned} of {firstStep.threshold} learned.
                        <StatusLink to="/quiz">Learn words</StatusLink>
                    </ActivityStatusCard>
                );
            }
            return (
                <ActivityStatusCard title="All caught up">
                    Come back tomorrow.
                    <StatusLink to="/grammar/browse">Browse all grammar points</StatusLink>
                </ActivityStatusCard>
            );
        }

        case "review":
        case "learn": {
            // A finished chapter's review step takes priority over the loading
            // gate and the next intro/quiz card - it is a deliberate pause on a
            // now-complete set, not a card the queue serves.
            if (pendingGrammarChapterLesson) {
                return (
                    <GrammarChapterLessonCard
                        chapterTitle={pendingGrammarChapterLesson.chapterTitle}
                        focusPointIds={pendingGrammarChapterLesson.focusPointIds}
                        knownIds={knownGrammarIds}
                        onContinue={() => grammarActions.dismissGrammarChapterLesson(pendingGrammarChapterLesson.chapterId)}
                    />
                );
            }

            const history: SessionHistoryEntry[] = state.grammarSessionHistory.map((item, index) => ({
                key: `${item.grammarId}-${index}`,
                href: grammarPath(item.grammarId),
                label: item.title,
                result: item.result,
                delta: item.delta,
                vocabDelta: item.vocabDelta,
                vocabBreakdown: item.vocabBreakdown,
            }));

            // The session's bar and counter stay over every card of the session, the pause between stages too.
            const sessionFrame = (card: ReactNode) => (
                <div className="flex flex-col flex-1 items-center w-full">
                    <SessionProgress stats={grammarSessionStats} history={history} gains={state.grammarSessionGains} waitingNoun="grammar points" />

                    <div className="flex-1 flex flex-col items-center justify-center py-6 w-full">
                        {card}
                    </div>
                </div>
            );

            // The mix is done and chapter blocks follow (issue #354): a pause naming them, while the next card loads behind it.
            if (grammarStage?.kind === 'stage-change') {
                return sessionFrame(<GrammarStageChange upcoming={grammarStage.upcoming} onContinue={grammarActions.continueGrammarStage} />);
            }

            // A chapter's block opens on its reference card (issue #361), while its first card loads behind it.
            if (grammarStage?.kind === 'chapter-card') {
                const { chapter } = grammarStage;
                return sessionFrame(<GrammarChapterCard key={chapter.id} chapter={chapter} onContinue={() => grammarActions.continueGrammarChapterCard(chapter.id)} />);
            }

            if (state.isLoadingGrammar || !state.currentGrammarPoint) {
                return (
                    <div className="flex items-center justify-center">
                        <div className="text-secondary">Loading grammar...</div>
                    </div>
                );
            }

            if (shouldShowGrammarIntro) {
                return (
                    <GrammarIntroCard
                        grammarPoint={state.currentGrammarPoint}
                        onLearn={() => grammarActions.saveGrammarIntroChoice(state.currentGrammarPoint!, 'learn')}
                        onSkip={() => grammarActions.saveGrammarIntroChoice(state.currentGrammarPoint!, 'skip')}
                    />
                );
            }

            return sessionFrame(
                <>
                    {grammarStage && <GrammarStageLine stage={grammarStage} />}
                    <ExerciseCard api={exercises.grammar} onVocabClick={onVocabClick} />
                </>,
            );
        }

        default: {
            // Compile-time exhaustiveness check, mirroring VocabQuizScreen.
            const _exhaustive: never = grammarSessionState;
            return _exhaustive;
        }
    }
}
