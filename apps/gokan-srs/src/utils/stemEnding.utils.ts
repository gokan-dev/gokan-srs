/**
 * A conjugation told apart (issue #279): the stem a dictionary form and its inflected
 * form keep, and the ending each has (書|く → 書|かない). The stem is what the two
 * share from the start, so an irregular change shows as a whole new ending
 * (する → しない), which is what the learner has to learn there.
 */
export interface StemChange {
    stem: string;
    /** The dictionary form's ending (く). */
    lemmaEnding: string;
    /** The inflected form's ending (かない). */
    formEnding: string;
}

export function stemChange(lemma: string, form: string): StemChange {
    const a = Array.from(lemma);
    const b = Array.from(form);
    let shared = 0;
    while (shared < a.length && shared < b.length && a[shared] === b[shared]) shared++;
    return { stem: a.slice(0, shared).join(''), lemmaEnding: a.slice(shared).join(''), formEnding: b.slice(shared).join('') };
}

/**
 * A written form split at its ending, with the stem's reading for its furigana: the
 * reading minus the ending, when the reading ends with it (飲まない, のまない: の).
 * No reading when it does not (an ending in kanji), so no wrong syllable sits over the stem.
 */
export function splitAtEnding(written: string, reading: string | undefined, ending: string): { stem: string; stemReading?: string; ending: string } {
    // By code points, as stemChange counts them, so a character outside the BMP is never cut in two.
    const chars = Array.from(written);
    const stem = chars.slice(0, chars.length - Array.from(ending).length).join('');
    const stemReading = reading && ending && reading.endsWith(ending) ? reading.slice(0, reading.length - ending.length) : undefined;
    return { stem, ending, ...(stemReading ? { stemReading } : {}) };
}
