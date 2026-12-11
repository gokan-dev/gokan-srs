import { isRareSense, isTag, shortTagLabel } from "@gokan/dataset-schema";
import type { Sense } from "@gokan/dataset-schema";

export interface ShownSense {
    sense: Sense;
    /** Its index in the word's senses: what a keigo entry or a synonym group names it by. */
    index: number;
    /** The sense's part-of-speech line, or null when it repeats the previous sense's. */
    posLabel: string | null;
}

/** The part-of-speech line of a sense: its short labels, joined. */
function posLabelOf(sense: Sense): string {
    return sense.pos.filter(isTag).map(shortTagLabel).join(', ');
}

/** Marks each sense's part-of-speech line, shown only where it changes from the sense before. */
function withPosLabels(senses: { sense: Sense; index: number }[]): ShownSense[] {
    let previous: string | null = null;
    return senses.map(({ sense, index }) => {
        const label = posLabelOf(sense);
        const shown = label !== '' && label !== previous ? label : null;
        previous = label;
        return { sense, index, posLabel: shown };
    });
}

/**
 * A word's meanings as the detail page lists them: the senses a learner meets,
 * then archaic, obsolete and rare ones in a group of their own.
 */
export function organizeSenses(senses: Sense[]): { common: ShownSense[]; rare: ShownSense[] } {
    const indexed = senses.map((sense, index) => ({ sense, index }));
    return {
        common: withPosLabels(indexed.filter(s => !isRareSense(s.sense))),
        rare: withPosLabels(indexed.filter(s => isRareSense(s.sense))),
    };
}

/**
 * Each sense's number as the word's page lists it (organizeSenses: the common senses, then the
 * rare ones), by its index in `senses`: what a synonym group or "For meaning 1" refers to.
 */
export function senseNumbers(senses: readonly Pick<Sense, 'misc'>[]): number[] {
    const commonCount = senses.filter(s => !isRareSense(s)).length;
    let common = 0, rare = 0;
    return senses.map(s => (isRareSense(s) ? commonCount + ++rare : ++common));
}
