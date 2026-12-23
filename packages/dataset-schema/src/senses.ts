import { isTag, RARE_SENSE_TAGS } from './tags';
import type { Sense } from './vocabulary';

/**
 * An archaic, obsolete, rare or dated sense: listed apart on a word page (both apps), and given
 * no Synonyms section unless every sense is. gokan-dataset's synonym build hides the same ones.
 */
export function isRareSense(sense: Pick<Sense, 'misc'>): boolean {
    return sense.misc.isArchaic === true
        || sense.misc.isRare === true
        || sense.misc.rawTags.some(tag => isTag(tag) && RARE_SENSE_TAGS.includes(tag));
}

/**
 * A word page header's one-line answer: the first four distinct glosses of the common senses
 * (ここ lists "here" twice across its senses; the summary says it once), rare senses only after.
 */
export function summaryGloss(senses: readonly Sense[]): string {
    const seen = new Set<string>();
    const glosses: string[] = [];
    for (const gloss of orderedGlosses(senses)) {
        const key = gloss.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        glosses.push(gloss);
        if (glosses.length === 4) break;
    }
    return glosses.join('; ');
}

/** Every gloss, the common senses' first and the rare senses' after: the order a word is summed up in. */
function orderedGlosses(senses: readonly Sense[]): string[] {
    return [...senses.filter(sense => !isRareSense(sense)), ...senses.filter(isRareSense)].flatMap(sense => sense.glosses);
}

/**
 * The one gloss that sums a word up ("to read"), the first of summaryGloss's order: a common
 * sense's, else a rare one's. Null for a word with no gloss.
 */
export function leadGloss(senses: readonly Sense[]): string | null {
    return orderedGlosses(senses)[0] ?? null;
}
