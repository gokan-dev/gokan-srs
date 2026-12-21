import type { Kanji } from './kanji';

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
     * `VocabSynonym` and `KeigoLink`, there is no `u` flag and `headwordOf` does not apply: a word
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

/**
 * Why a look-alike is listed (issue #338, shared with the dictionary in #352): what to watch for
 * when telling the two apart, as parts each app words in its own language (gokan-srs's
 * `utils/lookalike.utils.ts`, the dictionary's catalogs), in the order a line says them.
 */
export type LookalikeReason =
    /** How the pair was admitted, when that says something (`reading` says nothing its flag does not). */
    | { kind: 'shape'; route: Exclude<LookalikeRoute, 'reading'> }
    /** A kanji pair shares an on reading: the shared ones, when the other kanji's readings are known. */
    | { kind: 'reading'; readings: string[] }
    /** The only part a kanji pair shares is the radical: which one, when the other kanji's is known. */
    | { kind: 'radical'; radical: string | null }
    /** A word pair differs by one kanji: the other word's, in place of this word's. */
    | { kind: 'kanji'; other: string; own: string }
    /** The two words are read the same. */
    | { kind: 'sameSound'; reading: string }
    /** The two words are read alike. */
    | { kind: 'closeSound' }
    | { kind: 'closeMeaning' };

/** The parts of a kanji a kanji look-alike's reason reads. */
export type LookalikeKanji = Pick<Kanji, 'readings' | 'radical'>;

/**
 * A kanji look-alike's reason on `kanji`'s page. `other` is the look-alike's own file, when loaded:
 * it names the reading and the radical the two share (the entry carries only flags).
 */
export function kanjiLookalikeReason(kanji: LookalikeKanji, entry: KanjiLookalike, other?: LookalikeKanji | null): LookalikeReason[] {
    const readings = other ? kanji.readings.on.filter(reading => other.readings.on.includes(reading)) : [];
    const radical = kanji.radical && other?.radical?.character === kanji.radical.character ? kanji.radical.character : null;
    const reason: LookalikeReason[] = [];
    if (entry.route !== 'reading') reason.push({ kind: 'shape', route: entry.route });
    if (entry.sharedReading === true) reason.push({ kind: 'reading', readings });
    if (entry.radicalOnly === true) reason.push({ kind: 'radical', radical });
    if (entry.sharedMeaning === true) reason.push({ kind: 'closeMeaning' });
    return reason;
}

/**
 * A word look-alike's reason: the kanji that differs, the sound, the meaning. `synonymIds` are the
 * page's word's synonyms (`synonymEntriesOf`): a pair is close in meaning when the Synonyms section
 * lists it, not from the entry's own copy of that flag.
 */
export function wordLookalikeReason(entry: VocabLookalike, synonymIds: ReadonlySet<string>): LookalikeReason[] {
    const [own, other] = entry.kanji;
    const reason: LookalikeReason[] = [{ kind: 'kanji', other, own }];
    if (entry.homophone === true) reason.push({ kind: 'sameSound', reading: entry.r });
    else if (entry.closeReading === true) reason.push({ kind: 'closeSound' });
    if (synonymIds.has(entry.id)) reason.push({ kind: 'closeMeaning' });
    return reason;
}

/** The English words for each part: a route that says something, then a part's words before what it names. */
const LOOKALIKE_WORDS = {
    shape: { visual: 'similar shape', identical: 'same strokes', sharedPart: 'shared part' } satisfies Record<Exclude<LookalikeRoute, 'reading'>, string>,
    reading: 'same reading',
    radical: 'same radical',
    insteadOf: 'instead of',
    sameSound: 'same sound',
    closeSound: 'similar sound',
    closeMeaning: 'close in meaning',
};

/** A run of an English reason line: its text, and whether it is Japanese (a kanji, a reading). */
export interface LookalikeRun {
    text: string;
    ja?: true;
}

function englishPart(part: LookalikeReason): LookalikeRun[] {
    switch (part.kind) {
        case 'shape': return [{ text: LOOKALIKE_WORDS.shape[part.route] }];
        case 'reading': return part.readings.length > 0 ? [{ text: `${LOOKALIKE_WORDS.reading} ` }, { text: part.readings.join('、'), ja: true }] : [{ text: LOOKALIKE_WORDS.reading }];
        case 'radical': return part.radical ? [{ text: `${LOOKALIKE_WORDS.radical} ` }, { text: part.radical, ja: true }] : [{ text: LOOKALIKE_WORDS.radical }];
        case 'kanji': return [{ text: part.other, ja: true }, { text: ` ${LOOKALIKE_WORDS.insteadOf} ` }, { text: part.own, ja: true }];
        case 'sameSound': return [{ text: `${LOOKALIKE_WORDS.sameSound} ` }, { text: part.reading, ja: true }];
        case 'closeSound': return [{ text: LOOKALIKE_WORDS.closeSound }];
        case 'closeMeaning': return [{ text: LOOKALIKE_WORDS.closeMeaning }];
    }
}

/**
 * A look-alike's reason line in any language, from each part's words (`word`): the parts joined by a
 * middle dot, the plain runs next to each other joined into one. The English line below and the
 * dictionary's other catalogs (#352 review: each joined its own) share it, so the line is built alike.
 */
export function lookalikeLine(reason: readonly LookalikeReason[], word: (part: LookalikeReason) => LookalikeRun[]): LookalikeRun[] {
    const runs: LookalikeRun[] = [];
    for (const run of reason.flatMap((part, index) => [...(index === 0 ? [] : [{ text: ' · ' }]), ...word(part)])) {
        const last = runs.at(-1);
        if (last && !last.ja && !run.ja) runs[runs.length - 1] = { text: last.text + run.text };
        else runs.push(run);
    }
    return runs;
}

/**
 * A look-alike's reason line in English, gokan-srs's and the dictionary's English catalog's alike
 * (#352 review: the two each wrote it, so its order and joiners could drift): `lookalikeLine` over the
 * English words, its first word capitalized ("Similar shape · same reading ケン", "思 instead of 志 ·
 * same sound いし"), each Japanese run marked `ja`.
 */
export function lookalikeEnglishRuns(reason: readonly LookalikeReason[]): LookalikeRun[] {
    const runs = lookalikeLine(reason, englishPart);
    const [first] = runs;
    // A line opening on a kanji ("志 instead of 思") has no first word to capitalize.
    if (first && !first.ja) runs[0] = { text: first.text.charAt(0).toUpperCase() + first.text.slice(1) };
    return runs;
}

/** Shown before "Show N more", in both apps: a list runs to 23, and the first few are the likeliest mix-ups. */
export const LOOKALIKES_SHOWN = 3;
