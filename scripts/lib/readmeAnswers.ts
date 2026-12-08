/**
 * What the README's review GIFs type on a vocabulary card (scripts/readme-screenshots.ts): pure, so
 * a test holds it apart from the browser.
 */

/** A studied word's two answers: its reading in kana, and a meaning in English. */
export interface WordAnswer {
    reading: string;
    meaning: string;
}

/** A gloss to type: the shortest of the first sense's, without its parenthesised notes (all of it when it is only a note). */
export function typedGloss(glosses: readonly string[]): string {
    const plain = glosses.map(gloss => gloss.replace(/\s*\([^)]*\)\s*/g, ' ').trim()).filter(Boolean);
    return (plain.length > 0 ? plain : glosses).reduce((shortest, gloss) => (gloss.length < shortest.length ? gloss : shortest));
}

/**
 * What to type on a card, among the studied words written with its headword. One word, or several
 * that agree on what is asked, answer at once; otherwise the one whose other side the card shows
 * (a meaning card's reading, a reading card's meaning) is the card's word, and with none or several
 * the answer is not known (undefined), rather than a guess the GIF would show graded wrong.
 */
export function pickAnswer(candidates: readonly WordAnswer[], asks: 'reading' | 'meaning', cardText: string): string | undefined {
    const typed = new Set(candidates.map(word => word[asks]));
    if (typed.size <= 1) return [...typed][0];
    const other = asks === 'reading' ? 'meaning' : 'reading';
    const shown = new Set(candidates.filter(word => cardText.includes(word[other])).map(word => word[asks]));
    return shown.size === 1 ? [...shown][0] : undefined;
}
