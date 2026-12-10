// How a word page presents its senses: numbered, in plain-English labels, the common ones first
// and the rare and archaic ones last, behind a disclosure. A word like 上 has 27 senses; a
// learner should not have to read an archaic "emperor" to find "above".

import { isRareSense, isTag, shortTagLabel } from '@gokan/dataset-schema';
import type { Sense } from '@gokan/dataset-schema';
import { valueText } from '@gokan/dataset-schema/text';
import { truncate } from './seo';
import type { WordText } from './types';

/** Senses shown before the "Show all N meanings" disclosure: three, as on the app's word page. */
export const VISIBLE_SENSES = 3;

export interface SenseView {
    /** 1-based, continuous across the visible, more and rare lists. */
    number: number;
    /** Its index in the word's senses, which the list reorders: what a keigo entry names it by. */
    index: number;
    /** The part of speech ("Ichidan verb, Transitive"), only when it differs from the sense before. */
    pos?: string;
    glosses: string;
    /** Usage labels ("Honorific", "Colloquial"), shown after the glosses. */
    labels: string[];
}

export interface Meanings {
    visible: SenseView[];
    /** The other common senses, behind "All N meanings". */
    more: SenseView[];
    /** Senses `isRareSense` holds rare, behind "Rare and archaic meanings (N)". */
    rare: SenseView[];
}

/** "Usually kana" is said once, in the page header, rather than on each sense. */
const HEADER_TAGS: ReadonlySet<string> = new Set(['uk']);
/** JMdict's register labels a keigo line says better ("Humble form of いる"): dropped where one is shown. */
const KEIGO_TAGS: ReadonlySet<string> = new Set(['hon', 'hum', 'pol']);

function posLabel(sense: Sense): string {
    return sense.pos.filter(isTag).map(shortTagLabel).join(', ');
}

/** `keigoSenses`: the senses a keigo line covers (keigoSenses), whose register label it replaces. */
export function meaningsOf(senses: Sense[], keigoSenses: ReadonlySet<number> = new Set()): Meanings {
    const indexed = senses.map((sense, index) => ({ sense, index }));
    const common = indexed.filter(({ sense }) => !isRareSense(sense));
    const rare = indexed.filter(({ sense }) => isRareSense(sense));

    let previousPos = '';
    const views = [...common, ...rare].map(({ sense, index }, at): SenseView => {
        const pos = posLabel(sense);
        const hidden = (tag: string) => HEADER_TAGS.has(tag) || (keigoSenses.has(index) && KEIGO_TAGS.has(tag));
        const view: SenseView = {
            number: at + 1,
            index,
            glosses: sense.glosses.join('; '),
            labels: sense.misc.rawTags.flatMap(tag => (isTag(tag) && !hidden(tag) ? [shortTagLabel(tag)] : [])),
            ...(pos && pos !== previousPos ? { pos } : {}),
        };
        previousPos = pos;
        return view;
    });

    return {
        visible: views.slice(0, Math.min(VISIBLE_SENSES, common.length)),
        more: views.slice(VISIBLE_SENSES, common.length),
        rare: views.slice(common.length),
    };
}

/**
 * A word's summary gloss on a page in another language (its header line, its title and
 * description): its first two equivalents, else its first definition's first sense. A list of
 * words takes the enumeration comma, one sense's glosses the semicolon, as its Meanings do.
 */
export function wordTextSummary(word: WordText): string {
    const equivalents = word.equivalents.slice(0, 2).map(equivalent => equivalent.text);
    if (equivalents.length > 0) return equivalents.join('、');
    return (word.definitions[0]?.senses[0]?.glosses ?? []).map(valueText).join('；');
}

/**
 * Longest gloss a list row shows on a Chinese page, in characters: about half English's
 * (SHORT_GLOSS_LENGTH), a Chinese character carrying about two Latin ones, so a row and a list's
 * budget stay as English sizes them.
 */
export const LOCAL_GLOSS_LENGTH = 20;

/**
 * A word's summary gloss (wordTextSummary) as a list row shows it: whole glosses up to the last
 * enumeration comma or semicolon inside LOCAL_GLOSS_LENGTH, else cut with an ellipsis.
 */
export function shortWordTextSummary(word: WordText): string {
    const summary = wordTextSummary(word);
    if (summary.length <= LOCAL_GLOSS_LENGTH) return summary;
    const boundary = Math.max(summary.lastIndexOf('、', LOCAL_GLOSS_LENGTH), summary.lastIndexOf('；', LOCAL_GLOSS_LENGTH));
    return boundary > 0 ? summary.slice(0, boundary) : truncate(summary, LOCAL_GLOSS_LENGTH);
}
