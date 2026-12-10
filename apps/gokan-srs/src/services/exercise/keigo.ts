// src/services/exercise/keigo.ts
//
// gokan-srs's one reader of the dataset's keigo map (Vocabulary.keigo, Vocabulary.keigoForms:
// enforced by check:conventions, one-keigo-reader), over @gokan/dataset-schema's keigo.ts, which
// the dictionary reads too. A word page's lines and table and the intro card's line read it here,
// and grading's register check (#316) will, so a page and a quiz cannot disagree on a word's kind.
import { hasKeigoTable, keigoIntroLines, keigoLinesOf, keigoTableOf, type KeigoLine, type KeigoLines, type KeigoRank, type KeigoTable, type Vocabulary } from '@gokan/dataset-schema';

/** Where a word page puts its keigo lines: once atop its meanings, or under each sense they cover. */
export function wordKeigoLines(vocab: Vocabulary): KeigoLines {
    return keigoLinesOf(vocab, vocab.senses.length);
}

/** The intro card's lines: each distinct one once, with no sense number. */
export function introKeigoLines(vocab: Vocabulary): KeigoLine[] {
    return keigoIntroLines(vocab);
}

/** Whether a word page shows an In keigo table: most words have none, and only one with a table loads the frequency index. */
export function wordHasKeigoTable(vocab: Vocabulary): boolean {
    return hasKeigoTable(vocab);
}

/** The set (or the pair) a word belongs to, as its page's In keigo table shows it. */
export function wordKeigoTable(vocab: Vocabulary, rankOf: KeigoRank): KeigoTable | null {
    return keigoTableOf(vocab, rankOf);
}
