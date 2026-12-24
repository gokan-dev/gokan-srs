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

const VERB_CLASSES: ReadonlySet<GrammarWordClass> = new Set(['godan', 'ichidan', 'irregular']);

/**
 * The kind of word a form is made from, named once: a single kind by its name ("い-adjective"),
 * verbs of any kind together as "Verb"; null for no kind or a mix of verbs and adjectives.
 */
export function formWordClassLabel(classes: readonly GrammarWordClass[]): string | null {
    const kinds = [...new Set(classes)];
    if (kinds.length === 1 && kinds[0]) return wordClassLabel(kinds[0]);
    return kinds.length > 0 && kinds.every(k => VERB_CLASSES.has(k)) ? 'Verb' : null;
}

/**
 * A form's name with the kind of word it is made from in front, to tell apart two forms that share
 * a name (the verb て-form and the い-adjective て-form, issue #360): "Verb て-form" as a heading,
 * "verb て-form" inside a sentence. The name as it was when the kinds name none.
 */
export function withWordClass(name: string, classes: readonly GrammarWordClass[], inSentence: boolean): string {
    const label = formWordClassLabel(classes);
    if (!label) return name;
    const lead = inSentence ? lowerFirst(label) : label;
    return `${lead} ${lowerFirst(name)}`;
}

/** An English word's first letter lower-cased ("Casual past" to "casual past"); kana and acronyms kept. */
const lowerFirst = (text: string) => /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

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
