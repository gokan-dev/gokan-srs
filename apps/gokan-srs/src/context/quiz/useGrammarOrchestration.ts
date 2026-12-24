import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { DEFAULT_SETTINGS } from '../../models/user.model';
import type { Dispatch } from 'react';
import { useLocation } from 'react-router-dom';
import type { GrammarPoint } from '@gokan/dataset-schema';
import { GrammarService } from '../../services/grammar.service';
import { GrammarSRSService } from '../../services/grammarSrs.service';
import { clearStaleGrammarNeedsRetry, isGrammarDue } from '../../services/grammarScheduling';
import { firstStepOf } from '../../utils/firstStep.utils';
import { isSeasoned, trackEvent } from '../../services/analytics';
import { CONSTANTS } from '../../commons/constants';
import type { QuizState, QuizAction } from './quizReducer';
import {
    selectNextGrammarView,
    selectCurrentGrammarProgress,
    selectNextGrammarSessionPreview,
    selectGrammarSessionStats,
    selectChapterEndFocusIds,
    selectNewlyCompletedChapterIds,
    describeHubChapter,
    type HubChapterStatus,
    computeBlankPlan,
} from './grammarSelectors';
import { chapterOnScreen, collectActionableGrammarIds, planGrammarSessionAt, selectGrammarStage, stageChapterOf, type GrammarCurriculum, type GrammarStage } from './grammarStageSelectors';
import { grammarExercise } from '../../services/exercise/builders';
import { useExerciseTurn } from './useExerciseTurn';
import { useSessionLifecycle } from './useSessionLifecycle';
import { sessionRouteRole } from './sessionRoutes';
import { refillCandidates } from './refillCandidates';

export interface GrammarActions {
    advanceGrammarQueue: () => Promise<void>;
    saveGrammarIntroChoice: (grammarPoint: GrammarPoint, choice: 'learn' | 'skip') => void;
    /** Acknowledges the shown end-of-chapter review step, so it doesn't re-fire. */
    dismissGrammarChapterLesson: (chapterId: string) => void;
    /** Continues past the pause between the mix and the chapter blocks (issue #354). */
    continueGrammarStage: () => void;
    /** Past a chapter's reference card, at the start of its block (issue #361). */
    continueGrammarChapterCard: (chapterId: string) => void;
}

/** The end-of-chapter review step's content, once a chapter completes and has anchored lessons - see selectChapterEndFocusIds. */
export interface PendingGrammarChapterLesson {
    chapterId: string;
    chapterTitle: string;
    focusPointIds: string[];
}

/**
 * Grammar's equivalent of useQuizOrchestration: loading, the session lifecycle,
 * and the advance/intro actions for the Grammar activity. Answering is the shared
 * exercise turn (useExerciseTurn).
 * Deliberately does NOT duplicate persistence or Drive-sync wiring - those
 * effects in useQuizOrchestration already key off `state.progress` generically
 * (any dispatch that changes it gets saved/synced), and grammarQueue lives on
 * that same UserProgress object, so dispatching through the shared reducer
 * gets this for free. Its background loads wait for `pageRendered`, as useQuizOrchestration's do.
 */
export function useGrammarOrchestration(state: QuizState, dispatch: Dispatch<QuizAction>, pageRendered: boolean) {
    const location = useLocation();

    const loadingKeyRef = useRef<string | null>(null);

    const [hasMoreLearnableGrammar, setHasMoreLearnableGrammar] = useState(false);

    useEffect(() => {
        if (!pageRendered || !state.progress) return;
        void GrammarSRSService.hasMoreLearnableGrammar(state.progress.grammarQueue).then(setHasMoreLearnableGrammar);
    }, [pageRendered, state.progress]);

    // The hub's chapter status (current/next/complete) plus its progress bar
    // counts (issue #87) - shown on the Main hub's grammar card unconditionally,
    // not gated on preview.new (which only counts queued-but-never-reviewed
    // points and reads 0 for the ordinary state BETWEEN chapters, once every
    // introduced point has been reviewed at least once). Always re-derived,
    // never stored - see GrammarSRSService.getCurrentChapter's own doc comment
    // for why (the dataset can re-cut chapters at any time). Stays null when
    // the teaching order itself fails to load, which `describeHubChapter`
    // cannot distinguish from "curriculum complete" on its own - loadTeachingOrder
    // is checked here first specifically so that distinction is made once, at
    // the one place with the information to make it. Undefined until the first load settles,
    // so the hub can hold the line's place meanwhile.
    const [hubChapterStatus, setHubChapterStatus] = useState<HubChapterStatus | null | undefined>(undefined);

    useEffect(() => {
        if (!pageRendered || !state.progress) return;
        let cancelled = false;
        void (async () => {
            const teachingOrder = await GrammarService.loadTeachingOrder();
            if (cancelled) return;
            if (!teachingOrder) {
                setHubChapterStatus(null);
                return;
            }
            const currentChapter = await GrammarSRSService.getCurrentChapter(state.progress!.grammarQueue);
            if (cancelled) return;
            setHubChapterStatus(describeHubChapter(teachingOrder.chapters, currentChapter, state.progress!.grammarQueue));
        })();
        return () => { cancelled = true; };
    }, [pageRendered, state.progress]);

    // The chapters a session is staged by (issue #354): loaded once, before a session starts,
    // so the session and the hub preview plan the same stages. Null when the teaching order
    // cannot be loaded (the session is then one interleaved review), undefined until known.
    const [curriculum, setCurriculum] = useState<GrammarCurriculum | null | undefined>(undefined);

    useEffect(() => {
        if (!pageRendered) return;
        let cancelled = false;
        void (async () => {
            const teachingOrder = await GrammarService.loadTeachingOrder();
            const isTeachable = teachingOrder ? await GrammarSRSService.buildTeachabilityFilter() : null;
            if (cancelled) return;
            setCurriculum(teachingOrder && isTeachable ? { chapters: teachingOrder.chapters, isTeachable } : null);
        })();
        return () => { cancelled = true; };
    }, [pageRendered]);

    // The chapters with a reference card (issue #361), each shown at the start of its block in a
    // review. Loaded once with the page; until then (or when the file fails) no block opens on one.
    const [cardChapters, setCardChapters] = useState<ReadonlySet<string>>(new Set());

    // A list that arrives while a chapter block's card is already on screen (before its first
    // answer is graded) begins that block without its card: the card never replaces what the
    // learner is answering. Blocks not reached yet still open on theirs.
    const beginBlockOnScreen = useEffectEvent((chapters: ReadonlySet<string>) => {
        if (!state.progress || !state.grammarSession) return;
        const actionable = new Set(collectActionableGrammarIds(state.progress.grammarQueue, state.settings, new Date()));
        const chapterId = chapterOnScreen(state.grammarSession, actionable);
        if (chapterId && chapters.has(chapterId)) dispatch({ type: 'GRAMMAR_CHAPTER_CARD_SEEN', payload: { chapterId, shown: false } });
    });

    useEffect(() => {
        if (!pageRendered) return;
        let cancelled = false;
        void GrammarService.loadReferenceCards().then(cards => {
            if (cancelled) return;
            const chapters = new Set(Object.keys(cards));
            beginBlockOnScreen(chapters);
            setCardChapters(chapters);
        });
        return () => { cancelled = true; };
    }, [pageRendered]);

    // End-of-chapter review step: once every teachable point in a chapter has
    // been introduced, its anchored contrast lessons (lesson.taughtInChapterId)
    // surface once as a consolidated recap - see GrammarChapterLessonCard. A
    // chapter with no anchored lessons is acknowledged silently (no step shown)
    // the same way, so it never re-checks true again.
    const [pendingChapterLesson, setPendingChapterLesson] = useState<PendingGrammarChapterLesson | null>(null);

    useEffect(() => {
        if (!pageRendered || !state.progress) return;
        let cancelled = false;

        void (async () => {
            const teachingOrder = await GrammarService.loadTeachingOrder();
            if (!teachingOrder || cancelled) return;

            const isTeachable = await GrammarSRSService.buildTeachabilityFilter();
            const newlyCompleted = selectNewlyCompletedChapterIds(
                teachingOrder.chapters,
                state.progress!.grammarQueue,
                state.progress!.completedChapters ?? [],
                isTeachable
            );
            if (newlyCompleted.length === 0 || cancelled) return;

            const contrasts = await GrammarService.loadContrasts();
            if (cancelled) return;

            for (const chapterId of newlyCompleted) {
                const focusPointIds = selectChapterEndFocusIds(contrasts, chapterId);
                if (focusPointIds.length === 0) {
                    // Nothing to review - acknowledge immediately, no step shown.
                    dispatch({ type: 'GRAMMAR_CHAPTER_COMPLETE', payload: { chapterId } });
                    continue;
                }
                const chapter = teachingOrder.chapters.find(c => c.id === chapterId);
                if (chapter && !cancelled) {
                    setPendingChapterLesson({ chapterId, chapterTitle: chapter.title, focusPointIds });
                }
                // Show one at a time - the rest (if any) are picked up once this
                // one is dismissed and the effect re-runs against the updated
                // completedChapters.
                break;
            }
        })();

        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- recomputed only when the queue or completed chapters change; the rest of progress is irrelevant here
    }, [pageRendered, state.progress?.grammarQueue, state.progress?.completedChapters]);

    // The selectors are pure: each memo hands them exactly the state it depends on, and the
    // current time as of that state change (the orchestration layer owns the clock).
    const { progress, settings, grammarIntroCandidates, currentGrammarPoint, grammarSession } = state;

    const grammarNextView = useMemo(
        () => selectNextGrammarView({ progress, settings, grammarIntroCandidates, currentGrammarPoint, grammarSession }, hasMoreLearnableGrammar, new Date()),
        [progress, settings, grammarIntroCandidates, currentGrammarPoint, grammarSession, hasMoreLearnableGrammar]
    );

    // Where the session stands among its stages: the line over the card, or the pause after the mix.
    const grammarStage = useMemo<GrammarStage | null>(
        () => progress && grammarSession
            ? selectGrammarStage(grammarSession, new Set(collectActionableGrammarIds(progress.grammarQueue, settings, new Date())), id => cardChapters.has(id))
            : null,
        [progress, settings, grammarSession, cardChapters]
    );

    const currentGrammarProgress = useMemo(
        () => selectCurrentGrammarProgress({ progress, currentGrammarPoint }),
        [currentGrammarPoint, progress]
    );

    const nextGrammarSessionPreview = useMemo(
        () => selectNextGrammarSessionPreview({ progress, settings }, new Date(), curriculum ?? null),
        [progress, settings, curriculum]
    );

    const grammarSessionStats = useMemo(
        () => selectGrammarSessionStats({ progress, settings, grammarSession }, hasMoreLearnableGrammar, new Date()),
        [progress, settings, grammarSession, hasMoreLearnableGrammar]
    );

    /* ---------- Session lifecycle ---------- */

    // Mirrors useQuizOrchestration's vocab session lifecycle (see its doc comment
    // for the full rationale), sharing the generic edge-detection via
    // useSessionLifecycle: a grammar session runs while the user is on /grammar
    // AND there is review/learn work, pauses on a consult page (sessionRoutes.ts)
    // and ends anywhere else.
    const grammarSessionRole = sessionRouteRole(location.pathname, 'grammar');
    // Answering, hints, submit and Continue: the flow every exercise shares.
    const { api: exercise, restartClock } = useExerciseTurn({
        host: 'grammar',
        turn: state.turns.grammar,
        dispatch,
        active: grammarSessionRole === 'activity',
        loading: state.isLoadingGrammar,
        romajiInput: state.settings?.romajiInput ?? DEFAULT_SETTINGS.romajiInput,
        seasoned: isSeasoned(state.progress),
    });

    // A session waits for the chapters it is staged by (curriculum), so it plans what the hub showed.
    const grammarSessionHasWork = curriculum !== undefined &&
        (grammarNextView.sessionState === 'review' || grammarNextView.sessionState === 'learn');

    useSessionLifecycle({
        role: grammarSessionRole,
        hasWork: grammarSessionHasWork,
        session: state.grammarSession,
        onStart: (now) => {
            if (!state.progress) return;

            // Clear a needsRetry flag inherited from a previous session that now
            // collides with this point's regular due review (issue #36) - see
            // clearStaleGrammarNeedsRetry's doc comment for why, mirroring the
            // vocab fix in useQuizOrchestration.
            const clearedQueue = clearStaleGrammarNeedsRetry(state.progress.grammarQueue, now, state.settings);
            const progress = clearedQueue === state.progress.grammarQueue
                ? state.progress
                : { ...state.progress, grammarQueue: clearedQueue };

            // The plan the hub preview counted: the mix, then each unsettled chapter's block, capped.
            const plan = planGrammarSessionAt(progress.grammarQueue, state.settings, curriculum ?? null, now);
            dispatch({
                type: 'GRAMMAR_SESSION_START',
                payload: { grammarIds: plan.ids, blocks: plan.blocks, progress: progress === state.progress ? undefined : progress },
            });
            trackEvent({ name: 'session_started', data: { activity: 'grammar' } });
        },
        onEnd: () => dispatch({ type: 'GRAMMAR_SESSION_END' }),
        onSuspend: (now) => dispatch({ type: 'GRAMMAR_SESSION_SUSPEND', payload: { now: now.getTime() } }),
        onResume: () => {
            restartClock();
            dispatch({ type: 'GRAMMAR_SESSION_RESUME' });
        },
    });

    /* =========================
       ACTIONS
       ========================= */

    const grammarActions: GrammarActions = {
        async advanceGrammarQueue() {
            if (!state.progress) return;
            const updatedQueue = state.progress.grammarQueue;
            const now = new Date();

            const nowDueCount = updatedQueue.filter(g => isGrammarDue(g, now, state.settings)).length;
            const canAddNew = nowDueCount === 0 && grammarNextView.sessionState !== 'waiting';
            // Before the first words, nothing is introduced: the hub shows grammar shut (firstStepOf).
            const needsCandidates = canAddNew && state.grammarIntroCandidates.length === 0 && firstStepOf(state.progress).grammarOpen;

            let newCandidates: GrammarPoint[] = [];

            if (needsCandidates) {
                // Introduce the WHOLE current chapter in one advance, not a fixed
                // batch. getNextCandidates already stops at the chapter boundary, so
                // sizing the ceiling to the chapter's own length yields every
                // remaining teachable point of it at once. Chapters are authored as
                // units meant to be met together, so splitting one across several
                // advances (the old newBatchSize ceiling) hid that grouping - the
                // learner still saw a few points at a time. Falls back to
                // newBatchSize when there's no chapter to size against (the
                // JLPT-fallback path, i.e. no teaching order available).
                const currentChapter = await GrammarSRSService.getCurrentChapter(updatedQueue);
                const chapterCeiling = currentChapter?.points.length ?? CONSTANTS.srs.grammar.newBatchSize;

                const { newCandidates: loaded, criticalErrorId } = await refillCandidates<GrammarPoint>({
                    existing: state.grammarIntroCandidates,
                    batchSize: chapterCeiling,
                    getNextIds: (maxToFind, ignored) => GrammarSRSService.getNextCandidates(updatedQueue, maxToFind, ignored),
                    loadItem: (id) => GrammarService.loadGrammarPoint(id),
                    logLabel: 'useGrammarOrchestration',
                });

                if (criticalErrorId) {
                    dispatch({
                        type: 'GRAMMAR_LOAD_ERROR',
                        payload: { grammarId: criticalErrorId, error: new Error('Candidate grammar files could not be loaded. Data might be corrupted or out-of-sync.') },
                    });
                    return;
                }
                newCandidates = loaded;
            }

            dispatch({
                type: 'GRAMMAR_ADVANCE_QUEUE',
                payload: {
                    progress: { ...state.progress, grammarQueue: updatedQueue },
                    candidates: newCandidates.length > 0 ? [...state.grammarIntroCandidates, ...newCandidates] : undefined,
                },
            });
        },

        saveGrammarIntroChoice(grammarPoint, choice) {
            if (!state.progress) return;
            // The first-day path: the learner's first grammar point, met once the first words opened
            // grammar. Sent once: after this choice a point is introduced, and grammar is under way.
            if (firstStepOf(state.progress).grammarUnstarted) trackEvent({ name: 'grammar_opened', data: {} });
            dispatch({
                type: 'GRAMMAR_INTRO_CHOICE', choice, grammarId: grammarPoint.id, grammarPoint, insertionFraction: Math.random(),
                chapter: curriculum ? stageChapterOf(curriculum.chapters, grammarPoint.id) : undefined,
            });
        },

        dismissGrammarChapterLesson(chapterId) {
            setPendingChapterLesson(null);
            dispatch({ type: 'GRAMMAR_CHAPTER_COMPLETE', payload: { chapterId } });
        },

        continueGrammarStage() {
            dispatch({ type: 'GRAMMAR_STAGE_CONTINUE' });
        },

        continueGrammarChapterCard(chapterId) {
            dispatch({ type: 'GRAMMAR_CHAPTER_CARD_SEEN', payload: { chapterId } });
        },
    };

    /* ---------- Load grammar point ---------- */

    useEffect(() => {
        // Route-gated exactly like vocab's /quiz effect - browsing anywhere else
        // must not keep fetching grammar JSON or silently advancing the queue.
        if (location.pathname !== '/grammar') return;

        const queueItem = grammarNextView.queueItem;

        if (!queueItem) {
            dispatch({ type: 'GRAMMAR_LOAD_SUCCESS', payload: { point: null, exercise: null } });

            if (state.progress && (grammarNextView.sessionState === 'learn' || grammarNextView.sessionState === 'exhausted')) {
                void grammarActions.advanceGrammarQueue();
            }
            return;
        }

        // Already loaded or currently loading exactly this grammar point -
        // GRAMMAR_LOAD_START sets currentGrammarQuizItem synchronously, so this
        // single comparison covers both cases (see useQuizOrchestration's
        // equivalent guard for why currentGrammarPoint alone can't detect the
        // in-flight case).
        if (state.currentGrammarQuizItem?.grammarId === queueItem.grammarId) {
            return;
        }

        dispatch({ type: 'GRAMMAR_LOAD_START', payload: queueItem });

        const loadKey = queueItem.grammarId;
        loadingKeyRef.current = loadKey;

        GrammarService.loadGrammarPoint(queueItem.grammarId).then(async point => {
            if (loadingKeyRef.current !== loadKey) return; // superseded by a newer target

            const existing = state.progress?.grammarQueue.find(g => g.grammarId === point.id);
            const blankPlan = await computeBlankPlan(point, state.progress, existing?.totalReviews ?? 0);
            if (loadingKeyRef.current !== loadKey) return; // superseded while awaiting the blank plan's vocab fetches

            dispatch({ type: 'GRAMMAR_LOAD_SUCCESS', payload: { point, exercise: blankPlan ? grammarExercise(point, blankPlan) : null } });
        }).catch(err => {
            if (loadingKeyRef.current !== loadKey) return;
            console.error('[useGrammarOrchestration] Failed to load grammar point', err);
            dispatch({ type: 'GRAMMAR_LOAD_ERROR', payload: { grammarId: queueItem.grammarId, error: err as unknown } });
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the next item and route; the load guard compares currentGrammarQuizItem, so actions and dispatch are stable inputs
    }, [grammarNextView.queueItem, state.progress, grammarNextView.sessionState, location.pathname]);

    return {
        grammarActions,
        grammarExercise: exercise,
        grammarNextView,
        currentGrammarProgress,
        nextGrammarSessionPreview,
        grammarSessionStats,
        grammarHubChapter: hubChapterStatus,
        pendingGrammarChapterLesson: pendingChapterLesson,
        grammarStage,
    };
}
