import type { GrammarWordClass } from "@gokan/dataset-schema";

/**
 * A kind of word as the learner meets it elsewhere (a word's page says "Godan verb"): one
 * name, with its plural, so the conjugation card ("Godan verb") and a lesson's steps
 * ("Godan verbs") never drift apart.
 */
const WORD_CLASS_LABEL: Record<GrammarWordClass, { one: string; many: string }> = {
    'godan': { one: 'Godan verb', many: 'Godan verbs' },
    'ichidan': { one: 'Ichidan verb', many: 'Ichidan verbs' },
    'irregular': { one: 'Irregular verb', many: 'Irregular verbs' },
    'i-adjective': { one: 'い-adjective', many: 'い-adjectives' },
    'na-adjective': { one: 'な-adjective', many: 'な-adjectives' },
};

/** A kind of word's name: one word of it ("Godan verb"), or, `plural`, the kind ("Godan verbs"). */
export function wordClassLabel(wordClass: GrammarWordClass, plural = false): string {
    const label = WORD_CLASS_LABEL[wordClass];
    return plural ? label.many : label.one;
}

/**
 * A godan verb that looks ichidan (帰る, 知る), named as a base-form drill names it once answered
 * (issue #360): "Godan verb · looks ichidan", the second word the ichidan class's own.
 */
export function looksIchidanLabel(): string {
    return `${wordClassLabel('godan')} · looks ${ichidanWord()}`;
}

/** The same verbs inside a sentence, as the Base forms tab names them: "godan verbs that look ichidan". */
export function looksIchidanPhrase(): string {
    return `${wordClassLabel('godan', true).toLowerCase()} that look ${ichidanWord()}`;
}

/** "ichidan", the ichidan class's name without its noun. */
const ichidanWord = () => wordClassLabel('ichidan').split(' ')[0]?.toLowerCase() ?? '';
