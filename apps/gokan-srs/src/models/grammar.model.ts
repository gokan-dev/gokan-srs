import { DEFAULT_SRS_ENTRY } from './vocabulary.model';
import type { SRSEntry } from './vocabulary.model';
import type { GrammarContrastCase, GrammarPoint } from '@gokan/dataset-schema';

/*
 * Grammar types the SRS app derives for itself. The dataset's grammar files (GrammarPoint,
 * the indexes, ...) are typed in @gokan/dataset-schema.
 */

/**
 * One point's interchangeable siblings, flattened with the family context, for
 * lookup by point id. `siblings` excludes the point itself.
 */
export interface GrammarInterchangeableForPoint {
    familyId: string;
    familyName: string;
    siblings: string[];
}

/** A contrast case flattened with the family/lesson context it came from, keyed for lookup by its focus point. */
export interface GrammarContrastForFocus {
    familyId: string;
    familyName: string;
    lessonId: string;
    lessonTitle: string;
    case: GrammarContrastCase;
}

/**
 * User's SRS progress for one grammar point. Mirrors VocabProgress but with a
 * single SRSEntry (no reading/meaning split) - a grammar quiz has exactly one
 * quiz type, the fill-in-the-blank translation exercise.
 */
export interface GrammarProgress {
    grammarId: string;
    stage: 'learning' | 'graduated';
    introductionAt: Date | null;
    /**
     * The earliest stored due date, cached at write time. Never read for "is it
     * due": that is derived under the current pacing (services/scheduling.ts).
     */
    nextReviewAt: Date | null;
    lastReviewedAt: Date | null;
    totalReviews: number;
    consecutiveFailures: number;
    entry: SRSEntry;
    /** Immediate-retry flag, mirroring VocabProgress.needsRetry but a single boolean (only one quiz type here). */
    needsRetry?: boolean;
}

export const DEFAULT_GRAMMAR_PROGRESS: GrammarProgress = {
    grammarId: '',
    stage: 'learning',
    introductionAt: null,
    nextReviewAt: null,
    lastReviewedAt: null,
    totalReviews: 0,
    consecutiveFailures: 0,
    entry: { ...DEFAULT_SRS_ENTRY },
};

/**
 * What a contrast drill (issue #249) covers: a lesson (the set meant for it), a whole family, a chapter, or a point against its siblings.
 * `practice` is a chapter practised by choice (issue #354): each of its points asked as its review would ask it, outside the SRS.
 * `base` is one base form (issue #360), a conjugation point other points are built on: its conjugation card over every verb of its drill set.
 */
export type DrillSet =
    | { kind: 'lesson'; familyId: string; lessonId: string }
    | { kind: 'family'; familyId: string }
    | { kind: 'chapter'; chapterId: string }
    | { kind: 'point'; grammarId: string }
    | { kind: 'practice'; chapterId: string }
    | { kind: 'base'; grammarId: string };

/** A point of a contrast drill, as its cards and its summary name it. */
export interface DrillPointInfo extends Pick<GrammarPoint, 'id' | 'title' | 'jlptLevel' | 'usageNote' | 'formalityLevel'> {
    /** The point as its options write it (から, not ～から、～), for the summary. */
    marker: string;
    /** The family page that compares it, when its family has lessons there; null otherwise. */
    comparedOn: string | null;
}
