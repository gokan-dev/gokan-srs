// "Do not confuse with" on a kanji's and a word's page (#352): the dataset's look-alikes, in its
// order (by mixup), as word list rows (VocabEntryList), each with why it is listed. The reason is
// the shared one (@gokan/dataset-schema's kanjiLookalikeReason, wordLookalikeReason, the app's
// too), worded by the page's catalog (messages.lookalikes.reason). Built at render by lib/server/pages.ts.

import { kanjiLookalikeReason, synonymEntriesOf, wordLookalikeReason } from '@gokan/dataset-schema';
import type { Kanji, LookalikeReason, Vocabulary, WithSynonyms } from '@gokan/dataset-schema';
import type { VocabSummary } from './types';

/** A kanji look-alike's meanings on its row: its first few, as a word row's gloss is its first sense's. */
export const LOOKALIKE_MEANINGS = 3;

/** A look-alike as its page lists it: its row, whether it has a page to link, and why it is listed. */
export interface Lookalike {
    /** A kanji's: its glyph as the id and the word, its first meanings (its readings in `readings`). */
    row: VocabSummary;
    /**
     * A kanji's on readings, kept apart so its row shows each whole (KanjiReadingList): joined into
     * one string, 上's ジョウ、ショウ、シャン broke as シャ / ン in a narrow reading column.
     */
    readings?: string[];
    linked: boolean;
    reason: LookalikeReason[];
}

/** A kanji's look-alikes, each named from its own entry in `byCharacter` (every kanji with a page). */
export function kanjiLookalikes(kanji: Pick<Kanji, 'readings' | 'radical' | 'lookalikes'>, byCharacter: ReadonlyMap<string, Kanji>): Lookalike[] {
    return (kanji.lookalikes ?? []).map(entry => {
        const other = byCharacter.get(entry.character);
        const readings = other?.readings.on ?? [];
        const gloss = other?.meanings.slice(0, LOOKALIKE_MEANINGS).join(', ');
        return {
            row: { id: entry.character, word: entry.character, ...(gloss ? { gloss } : {}) },
            ...(readings.length > 0 ? { readings: [...readings] } : {}),
            linked: other !== undefined,
            reason: kanjiLookalikeReason(kanji, entry, other),
        };
    });
}

/**
 * A word's look-alikes, each its row from the summaries index when the dictionary has the word (its
 * embedded form and reading otherwise), linked when `hasPage` says the page can link it. Close in
 * meaning when the word lists the other as a synonym, as its Synonyms section reads a pair.
 */
export function wordLookalikes(vocab: Pick<Vocabulary, 'lookalikes'> & WithSynonyms, summaryById: ReadonlyMap<string, VocabSummary>, hasPage: (id: string) => boolean): Lookalike[] {
    const synonymIds = new Set(synonymEntriesOf(vocab).map(synonym => synonym.vocabId));
    return (vocab.lookalikes ?? []).map(entry => ({
        // `w`, not headwordOf: a word learned in kana is never paired (the dataset's LOOKALIKES.md, D14).
        row: summaryById.get(entry.id) ?? { id: entry.id, word: entry.w, ...(entry.r !== entry.w ? { reading: entry.r } : {}) },
        linked: hasPage(entry.id),
        reason: wordLookalikeReason(entry, synonymIds),
    }));
}
