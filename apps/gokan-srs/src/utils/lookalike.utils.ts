import { LOOKALIKE_WORDS as WORDS, LOOKALIKES_SHOWN, type LookalikeReason } from "@gokan/dataset-schema";

/**
 * Why a look-alike is listed, in a few words (issue #338): the reason's parts, decided by
 * `kanjiLookalikeReason` / `wordLookalikeReason` (`@gokan/dataset-schema`, shared with the
 * dictionary), worded here. Neutral metadata, drawn in `type-meta`, its Japanese runs set by `MixedText`.
 */

function partText(part: LookalikeReason): string {
    switch (part.kind) {
        case 'shape': return WORDS.shape[part.route];
        case 'reading': return part.readings.length > 0 ? `${WORDS.reading} ${part.readings.join('、')}` : WORDS.reading;
        case 'radical': return part.radical ? `${WORDS.radical} ${part.radical}` : WORDS.radical;
        case 'kanji': return `${part.other} ${WORDS.insteadOf} ${part.own}`;
        case 'sameSound': return `${WORDS.sameSound} ${part.reading}`;
        case 'closeSound': return WORDS.closeSound;
        case 'closeMeaning': return WORDS.closeMeaning;
    }
}

/** "Same reading ケン · same radical 木", "思 instead of 志 · same sound いし · close in meaning". */
export function lookalikeReasonText(reason: readonly LookalikeReason[]): string {
    const text = reason.map(partText).join(' · ');
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * How a list of `length` look-alikes shows, before (`all` false) and after "Show N more": how many
 * rows, the count beside the title (only while some are hidden: "Show N more" says the rest), and
 * how many are hidden.
 */
export function firstFew(length: number, all: boolean): { shown: number; count: number | undefined; hidden: number } {
    const hidden = all ? 0 : Math.max(0, length - LOOKALIKES_SHOWN);
    return { shown: length - hidden, count: hidden > 0 ? length : undefined, hidden };
}
