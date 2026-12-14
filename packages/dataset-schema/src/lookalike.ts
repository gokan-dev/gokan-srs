/**
 * Look-alikes (gokan-dataset's docs/LOOKALIKES.md): the kanji and words that look like a kanji or
 * word, each with two scores. `look` says how alike they look, `mixup` how likely a learner is to
 * confuse them; rank and filter on `mixup`. A list is sorted by mixup, highest first, symmetric,
 * uncapped (an app shows as many as it wants) and absent when nothing qualifies.
 */

/** The rule that admitted a pair. */
export type LookalikeRoute = 'visual' | 'identical' | 'sharedPart' | 'reading';

interface LookalikeScores {
    /** How alike they look, 0 to 1. */
    look: number;
    /** How likely a learner is to confuse them, 0 to 1. */
    mixup: number;
    route: LookalikeRoute;
    /** The only part they share is the radical: judged less alike by eye, confused more by learners. */
    radicalOnly?: true;
}

export interface KanjiLookalike extends LookalikeScores {
    character: string;
    /** They share an on reading. */
    sharedReading?: true;
    /** They share a KANJIDIC2 English meaning label. */
    sharedMeaning?: true;
    /** The other kanji's newspaper rank, absent past 2,500. */
    newspaperFrequency?: number;
}

export interface VocabLookalike extends LookalikeScores {
    /** The other word's id. */
    id: string;
    /**
     * Its primary written form and reading. No gloss: take it from the word's own file. Unlike
     * `SynonymEntry` and `KeigoLink`, there is no `u` flag and `headwordOf` does not apply: a word
     * learned in kana (`usuallyKana`) is never paired (LOOKALIKES.md, D14), so `w` is always the
     * form to show.
     */
    w: string;
    r: string;
    /** The kanji the two words differ by: this word's, then the other's. */
    kanji: [string, string];
    /** Same reading (意志 / 意思). */
    homophone?: true;
    /** A close reading (開ける / 聞ける). */
    closeReading?: true;
    /** Listed near-synonyms of each other. */
    synonyms?: true;
    /** They share a part of speech. */
    samePos?: true;
    /** The other word's frequency rank. */
    f: number;
}
