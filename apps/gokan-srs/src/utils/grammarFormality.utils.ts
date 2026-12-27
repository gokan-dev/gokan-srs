import type { GrammarPoint } from "@gokan/dataset-schema";

export type GrammarFormality = NonNullable<GrammarPoint['formalityLevel']>;

/** Casual -> literary: how formal a grammar point sounds, in order. */
export const FORMALITY_ORDER: readonly GrammarFormality[] = ['casual', 'neutral', 'polite', 'formal', 'very-formal-literary'];

/** How formal a point sounds, in a word: every screen that names it says the same. */
export const FORMALITY_LABEL: Record<GrammarFormality, string> = {
    'casual': 'Casual',
    'neutral': 'Neutral',
    'polite': 'Polite',
    'formal': 'Formal',
    'very-formal-literary': 'Literary',
};

/** Points ordered casual -> literary, a point with no formality last, the order given kept among equals. */
export function byFormality<T extends Pick<GrammarPoint, 'formalityLevel'>>(points: readonly T[]): T[] {
    const rank = (p: T) => (p.formalityLevel ? FORMALITY_ORDER.indexOf(p.formalityLevel) : FORMALITY_ORDER.length);
    return [...points].sort((a, b) => rank(a) - rank(b));
}

/** Whether how formal they sound tells the points apart: two or more formalities among them, every one known. */
export function formalitiesDiffer(points: readonly Pick<GrammarPoint, 'formalityLevel'>[]): boolean {
    return points.every(p => p.formalityLevel) && new Set(points.map(p => p.formalityLevel)).size > 1;
}
