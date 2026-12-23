/**
 * One wrong form named on a grammar card (issue #359), stored in `UserProgress.grammarMistakes`.
 * Written by applyEffects from a `mistake` effect, on any slot whose miss was diagnosed
 * (services/exercise/diagnosis.ts): the conjugation drill, an inflection point's sentence blank.
 * The cause is kept as its key and read back into words when shown (causeHeading), so a record
 * keeps no English.
 */
export interface GrammarMistakeRecord {
    /** The grammar point whose card it was on. */
    grammarId: string;
    /** What went wrong, the same for every word it happens on (Diagnosis.cause). */
    cause: string;
    /** The answer as typed. */
    answer: string;
    /** The form asked, as the card showed it. */
    expected: string;
    /** Epoch milliseconds. */
    date: number;
}
