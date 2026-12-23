// src/services/exercise/diagnosis.ts
//
// What a wrong form is, when the app can tell (issue #359): on a slot asking one form of one verb
// (the conjugation drill, an inflection point's sentence blank), a wrong typed answer is read
// against the shared rule table (`conjugate`, @gokan/dataset-schema) and named in plain words.
// Pure and synchronous, from what the slot carries (AnswerSlot.asks, built with the exercise).
// It never changes the grade: gradeSlot attaches it to a miss already graded.
//
// Four causes, tried in this order, the first one found named:
// 1. the wrong verb class: a godan verb that looks ichidan (帰る) changed as 食べる is (帰たい);
// 2. two forms stacked: the asked ending after another form, where it takes the place of the
//    base form's ending (書かないずに for 書かずに, 行けたい for 行きたい);
// 3. another form of the same word (書けない, the potential, for 書かない);
// 4. the right ending on the wrong sound (まったない for 待たない).
// Anything else is no diagnosis: a cause is never guessed, and the feedback stays as it was.
import { conjugate } from '@gokan/dataset-schema';
import type { ConjugationClass, ConjugationForm, FormLabel, GrammarWordClass } from '@gokan/dataset-schema';
import { stemChange } from '../../utils/stemEnding.utils';
import { isFormTail, verbMeaning } from './formChoice';
import type { WordClass } from '../../utils/inflection.utils';

/** The verb classes a diagnosis reads. An adjective's forms have other names, so it gets none. */
export type DiagnosedClass = Extract<ConjugationClass, 'ichidan' | 'godan' | 'godan-iku' | 'godan-tou' | 'godan-aru' | 'suru' | 'kuru'>;

/** One spelling of the word and the form asked of it: as written (書く, 書かない) or in kana (かく, かかない). */
interface Spelling {
    lemma: string;
    target: string;
}

/**
 * What a slot asking one form of one verb carries for its diagnosis (AnswerSlot.asks), resolved
 * when the exercise is built.
 */
export interface AskedForm {
    /** The dictionary form, as written and in kana (書く, かく). */
    lemma: string;
    lemmaReading: string;
    wordClass: DiagnosedClass;
    /** A godan verb ending in いる or える (帰る, 切る), which looks ichidan: the dataset marks these. */
    looksIchidan: boolean;
    /** The form asked, as the card shows it and in kana (書かない, かかない). */
    target: string;
    targetReading: string;
    /** Every spelling that answers it (待たせられる and 待たされる): the asked form is read from any. */
    accepted: string[];
    /** What the verb means, bare ("write"), when its word is known: a form named says what it means ("can write"). */
    gloss?: string;
    /**
     * A form built on another's without its ending (ずに on the ない-form, たい on the ます-form): that
     * form of this word, as written and in kana (書かない, かかない).
     */
    base?: { form: string; reading: string };
}

/** A piece of a diagnosis line: English text (Japanese inside it is set in a Japanese face), or a form with its changed ending underlined. */
export type NoteRun = { text: string } | { form: string; ending: string };

export interface Diagnosis {
    /**
     * What went wrong, the same for every word it happens on (`form:potential>negative`,
     * `sound:つ:た:ない`): what UserProgress.grammarMistakes records, so a cause that repeats shows.
     */
    cause: string;
    /** The line the card shows. */
    note: NoteRun[];
}

/**
 * The forms as the lessons call them, for a verb: a lesson's name (GrammarPoint.name), by the
 * form in its brackets when it has one ("Casual negative (ない-form)" is the ない-form), lower-cased
 * inside a sentence. Held equal to the dataset's names by diagnosis.node.test.ts. A label without
 * one is never named, so it is never diagnosed.
 */
const FORM_NAMES: Partial<Record<FormLabel, string>> = {
    plain: 'dictionary form',
    polite: 'ます-form',
    negative: 'ない-form',
    'polite-negative': 'polite negative',
    past: 'た-form',
    'polite-past': 'polite past',
    'past-negative': 'casual past negative',
    'polite-past-negative': 'polite past negative',
    te: 'て-form',
    potential: 'potential form',
    passive: 'passive form',
    causative: 'causative form',
    'causative-passive': 'causative-passive form',
    volitional: 'volitional form',
    imperative: 'imperative form',
    ba: 'ば-form',
    tara: 'たら-form',
    tai: 'たい-form',
};

/** A verb form as the lessons call it, inside a sentence ("ない-form"), or undefined when none does. */
export const formName = (label: FormLabel): string | undefined => FORM_NAMES[label];

/** The forms that are verbs (or adjectives) of their own, and change again: 書ける is ichidan, so 書けない is its ない-form. */
const DERIVED: Partial<Record<FormLabel, ConjugationClass>> = {
    potential: 'ichidan',
    passive: 'ichidan',
    causative: 'ichidan',
    'causative-passive': 'ichidan',
    tai: 'i-adj',
};

/** Godan verbs that look ichidan, the ones a lesson names together. */
const LOOKS_ICHIDAN_EXAMPLES = ['帰る', '入る', '走る', '切る', '知る'];

/** How a form was made: its labels from the dictionary form out (potential, then negative, for 書けない). */
type Chain = FormLabel[];

const isGodan = (c: DiagnosedClass) => c === 'godan' || c === 'godan-iku' || c === 'godan-tou' || c === 'godan-aru';

/** The drill item's class (GrammarWordClass) as the rule table's, or null for an adjective. */
export function diagnosedClassOfDrill(wordClass: GrammarWordClass, lemma: string): DiagnosedClass | null {
    switch (wordClass) {
        case 'godan':
            if (/(行く|いく|ゆく)$/.test(lemma)) return 'godan-iku';
            if (lemma === 'ある') return 'godan-aru';
            if (/(問う|とう|請う|こう)$/.test(lemma)) return 'godan-tou';
            return 'godan';
        case 'ichidan': return 'ichidan';
        case 'irregular': return /(来る|くる)$/.test(lemma) ? 'kuru' : 'suru';
        case 'i-adjective':
        case 'na-adjective':
            return null;
    }
}

/** A word's inflection classes (inflection.utils) as the rule table's verb class, or null when it is no verb or is ambiguous. */
export function diagnosedClassOfWord(classes: readonly WordClass[]): DiagnosedClass | null {
    const verbs = new Set(classes.flatMap((c): DiagnosedClass[] => {
        switch (c) {
            case 'godan': return ['godan'];
            case 'godan-iku': return ['godan-iku'];
            case 'godan-aru': return ['godan-aru'];
            case 'ichidan': return ['ichidan'];
            case 'kuru': return ['kuru'];
            case 'suru':
            case 'suru-s':
                return ['suru'];
            case 'godan-aru-honorific':
            case 'suru-noun':
            case 'i-adj':
            case 'ii':
            case 'na-adj':
            case 'copula':
                return [];
        }
    }));
    return verbs.size === 1 ? [...verbs][0] : null;
}

/** A verb form a drill asks (ConjugationForm) as the rule table labels it; none for an adjective's or one the table has no row for (ずに). */
const DRILL_FORM_LABELS: Partial<Record<ConjugationForm, FormLabel>> = {
    te: 'te', tai: 'tai', causative: 'causative', 'causative-passive': 'causative-passive', passive: 'passive', potential: 'potential',
    'plain-past': 'past', 'plain-negative': 'negative', 'plain-past-negative': 'past-negative',
    masu: 'polite', 'masu-past': 'polite-past', 'masu-negative': 'polite-negative', 'masu-past-negative': 'polite-past-negative',
    volitional: 'volitional', imperative: 'imperative', ba: 'ba',
};

/** A drill's form as the rule table labels it, or undefined when the table has none. */
export const formLabelOfDrill = (form: ConjugationForm): FormLabel | undefined => DRILL_FORM_LABELS[form];

/** The word a slot asks a form of, as its builder knows it. */
export interface AskedWord {
    lemma: string;
    lemmaReading: string;
    wordClass: DiagnosedClass | null;
    looksIchidan: boolean;
}

/**
 * What a slot asking `target` of a verb carries for its diagnosis, or undefined for a word it does
 * not read (an adjective, a word of two classes). `baseLabel`: the form the asked one is built on
 * without its ending (the ない-form, for ずに), when it is.
 */
export function askedFormOf(word: AskedWord, target: { written: string; reading: string; accepted: string[] }, baseLabel?: FormLabel, gloss?: string | null): AskedForm | undefined {
    const { wordClass } = word;
    if (!wordClass) return undefined;
    const formOf = (lemma: string) => (baseLabel ? conjugate(lemma, wordClass).find(f => f.label === baseLabel)?.form : undefined);
    const baseForm = formOf(word.lemma);
    const baseReading = formOf(word.lemmaReading);
    return {
        lemma: word.lemma,
        lemmaReading: word.lemmaReading,
        wordClass,
        looksIchidan: word.looksIchidan,
        target: target.written,
        targetReading: target.reading,
        accepted: target.accepted,
        ...(gloss ? { gloss } : {}),
        ...(baseForm && baseReading ? { base: { form: baseForm, reading: baseReading } } : {}),
    };
}

/** A godan verb whose kana ends in いる or える (帰る, 切る): the shape that makes it look ichidan. */
export function looksIchidanByShape(reading: string, wordClass: DiagnosedClass): boolean {
    return wordClass === 'godan' && /[いきしちにひみりぎじびぴえけせてねへめれげぜべぺ]る$/.test(reading);
}

/** Every form of a word with how it was made, one step or two (書けない: potential, then negative). */
function formsOf(word: string, wordClass: ConjugationClass): { form: string; chain: Chain }[] {
    return conjugate(word, wordClass).flatMap(({ label, form }) => {
        const derived = DERIVED[label];
        const further = derived
            ? conjugate(form, derived).filter(f => f.label !== 'plain').map(f => ({ form: f.form, chain: [label, f.label] }))
            : [];
        return [{ form, chain: [label] }, ...further];
    });
}

/**
 * The one way `text` was made from the word, or null when it is none of its forms, or more than
 * one at the shortest (食べられる is both the potential and the passive: which was meant is a guess).
 */
function chainOf(text: string, word: string, wordClass: ConjugationClass): Chain | null {
    const found = formsOf(word, wordClass).filter(f => f.form === text);
    if (found.length === 0) return null;
    const shortest = Math.min(...found.map(f => f.chain.length));
    const keys = new Set(found.filter(f => f.chain.length === shortest).map(f => f.chain.join('+')));
    return keys.size === 1 ? found.find(f => f.chain.length === shortest)?.chain ?? null : null;
}

/** The word in the form a chain makes, or null when the table has none. */
function formByChain(word: string, wordClass: ConjugationClass, chain: Chain): string | null {
    const key = chain.join('+');
    return formsOf(word, wordClass).find(f => f.chain.join('+') === key)?.form ?? null;
}

const chainKey = (chain: Chain) => chain.join('+');

/** A chain named: "ない-form", or "ない-form of the potential form". Null when a step has no name. */
function chainName(chain: Chain): string | null {
    const names = chain.map(label => FORM_NAMES[label]);
    if (names.length === 0 || names.some(n => n === undefined)) return null;
    const [first, second] = names;
    return second ? `${second} of the ${first}` : first ?? null;
}

/** What a form of the verb says ("can write"), when its meaning is known and the form has one. */
function meaningOf(gloss: string | undefined, chain: Chain): string | null {
    const [key, tail = 'plain'] = chain;
    if (!gloss || !key || chain.length > 2 || !isFormTail(tail)) return null;
    return verbMeaning(gloss, key, tail);
}

/** A form named in a note, with what it means after it when known: 書ける, can write. */
function namedForm(asks: AskedForm, form: string, chain: Chain | null): NoteRun[] {
    const meaning = chain ? meaningOf(asks.gloss, chain) : null;
    return [formRun(asks.lemma, form), ...(meaning ? [{ text: `, ${meaning}` }] : [])];
}

/** A form shown with what changed from the dictionary form underlined (書|かない). */
function formRun(lemma: string, form: string): NoteRun {
    return { form, ending: stemChange(lemma, form).formEnding };
}

const spellingsOf = (asks: AskedForm): Spelling[] => [
    { lemma: asks.lemma, target: asks.target },
    ...(asks.lemmaReading !== asks.lemma ? [{ lemma: asks.lemmaReading, target: asks.targetReading }] : []),
];

/** A godan verb's sounds, by what follows (か, き, く, け, こ and いて / いた for 書く), from the rule table. */
function godanSounds(lemma: string, wordClass: DiagnosedClass): { stem: string; u: string; sounds: string[]; te: string; ta: string } | null {
    if (!isGodan(wordClass)) return null;
    const forms = new Map(conjugate(lemma, wordClass).map(f => [f.label, f.form]));
    const stem = lemma.slice(0, -1);
    const after = (label: FormLabel, ending: string) => {
        const form = forms.get(label);
        return form?.startsWith(stem) && form.endsWith(ending) ? form.slice(stem.length, form.length - ending.length) : null;
    };
    const te = after('te', '');
    const ta = after('past', '');
    const row = [after('negative', 'ない'), after('polite', 'ます'), after('imperative', ''), after('volitional', 'う')];
    if (!te || !ta || row.some(s => !s)) return null;
    return { stem, u: lemma.slice(-1), sounds: [...row.filter((s): s is string => !!s), lemma.slice(-1)], te, ta };
}

/** 1. A godan verb that looks ichidan, changed as an ichidan verb: 帰たい for 帰りたい. */
function wrongClass(asks: AskedForm, input: string): Diagnosis | null {
    if (!asks.looksIchidan || !isGodan(asks.wordClass)) return null;
    for (const { lemma, target } of spellingsOf(asks)) {
        // A form of the verb as it is (帰られる, its passive, is also 帰る's form as 食べる's potential): another form, not this.
        if (formsOf(lemma, asks.wordClass).some(f => f.form === input)) return null;
        const chain = chainOf(target, lemma, asks.wordClass);
        const ichidan = chain ? formByChain(lemma, 'ichidan', chain) : null;
        // A form the table does not list (ずに): the same ending straight after the stem, as on 食べる.
        const sounds = godanSounds(lemma, asks.wordClass);
        const bare = sounds && target.startsWith(sounds.stem)
            ? [...sounds.sounds, sounds.te, sounds.ta].filter(s => target.startsWith(sounds.stem + s)).map(s => {
                const rest = target.slice(sounds.stem.length + s.length);
                return sounds.stem + (s === sounds.te ? 'て' : s === sounds.ta ? 'た' : '') + rest;
            })
            : [];
        if (input !== ichidan && !bare.includes(input)) continue;
        const polite = conjugate(asks.lemma, asks.wordClass).find(f => f.label === 'polite')?.form;
        const others = LOOKS_ICHIDAN_EXAMPLES.filter(v => v !== asks.lemma).slice(0, 2);
        const shown = [polite, asks.target].filter((f, i, all): f is string => !!f && all.indexOf(f) === i);
        return {
            cause: 'class:looks-ichidan',
            note: [
                { form: asks.lemma, ending: '' },
                { text: ' looks like 食べる, but it is godan: ' },
                ...shown.flatMap((f, i) => [...(i > 0 ? [{ text: ', ' }] : []), formRun(asks.lemma, f)]),
                { text: `. ${others.join(' and ')} are the same.` },
            ],
        };
    }
    return null;
}

/**
 * 2. The asked ending after another form, where it takes the place of the base form's ending:
 * 書かないずに, 書けないずに, 行けたい. The text before the ending is a form of the word, or the
 * part of one before its る (行け of 行ける), never the dictionary form itself.
 */
function stacked(asks: AskedForm, input: string): Diagnosis | null {
    const { base } = asks;
    if (!base) return null;
    const pairs: [Spelling, string][] = [[{ lemma: asks.lemma, target: asks.target }, base.form], [{ lemma: asks.lemmaReading, target: asks.targetReading }, base.reading]];
    for (const [{ lemma, target }, baseForm] of pairs) {
        const { stem, lemmaEnding: baseEnding, formEnding: marker } = stemChange(baseForm, target);
        if (!marker || !baseEnding || !input.endsWith(marker) || input === target) continue;
        const before = input.slice(0, input.length - marker.length);
        if (before === stem) continue;
        const forms = formsOf(lemma, asks.wordClass).filter(f => chainKey(f.chain) !== 'plain').map(f => f.form);
        if (!forms.includes(before) && !forms.includes(`${before}る`)) continue;
        return {
            cause: `stack:${marker}:${baseEnding}`,
            note: [
                { text: `${marker} takes the place of ${baseEnding}` },
                { text: before.endsWith(baseEnding) ? ', so the two are never together: ' : ': ' },
                formRun(asks.lemma, base.form),
                { text: ' becomes ' },
                formRun(asks.lemma, asks.target),
                { text: '.' },
            ],
        };
    }
    return null;
}

/** 3. Another form of the same word: 書けない (the potential) for 書かない, 待たれる (the passive) for 待たされる. */
function anotherForm(asks: AskedForm, input: string): Diagnosis | null {
    for (const { lemma } of spellingsOf(asks)) {
        const wrote = chainOf(input, lemma, asks.wordClass);
        if (!wrote) continue;
        const asked = asks.accepted.map(a => chainOf(a, asks.lemma, asks.wordClass) ?? chainOf(a, asks.lemmaReading, asks.wordClass)).find(c => c !== null);
        if (!asked || chainKey(asked) === chainKey(wrote)) return null;
        // One step too many (書けない where 書かない is asked): the step added is the mistake.
        const extra = wrote.length === asked.length + 1 && chainKey(wrote.slice(1)) === chainKey(asked) ? [wrote[0]] : null;
        const named = extra ?? wrote;
        const wroteName = chainName(named);
        const askedName = chainName(asked);
        const shown = formByChain(asks.lemma, asks.wordClass, named);
        if (!wroteName || !askedName || !shown) return null;
        return {
            cause: `form:${chainKey(named)}>${chainKey(asked)}`,
            note: [
                { text: `You wrote the ${wroteName} (` },
                ...namedForm(asks, shown, named),
                { text: `). This asks for the ${askedName} (` },
                ...namedForm(asks, asks.target, asked),
                { text: ').' },
            ],
        };
    }
    return null;
}

/** 4. The asked ending on another sound of a godan verb: まったない or 待ちない for 待たない, 書けたい for 書きたい. */
function wrongSound(asks: AskedForm, input: string): Diagnosis | null {
    for (const { lemma, target } of spellingsOf(asks)) {
        const sounds = godanSounds(lemma, asks.wordClass);
        if (!sounds) continue;
        const { stem, u, te, ta } = sounds;
        // The sound the form takes: one of the row, never the て-form's own (its change is the form).
        const correct = sounds.sounds.find(s => s !== u && target.startsWith(stem + s));
        if (!correct || target.startsWith(stem + te) || target.startsWith(stem + ta)) continue;
        const ending = target.slice(stem.length + correct.length);
        if (!ending || !input.startsWith(stem) || !input.endsWith(ending)) continue;
        const typed = input.slice(stem.length, input.length - ending.length);
        if (!typed || typed === correct || ![...sounds.sounds, te, ta, te.slice(0, 1)].includes(typed)) continue;
        const teForm = conjugate(asks.lemma, asks.wordClass).find(f => f.label === 'te')?.form;
        const taForm = conjugate(asks.lemma, asks.wordClass).find(f => f.label === 'past')?.form;
        const smallTsu: NoteRun[] = typed.includes('っ') && teForm && taForm
            ? [{ text: ' The small っ is only in the て-form and the た-form (' }, { form: teForm, ending: '' }, { text: ', ' }, { form: taForm, ending: '' }, { text: ').' }]
            : [];
        return {
            cause: `sound:${u}:${correct}:${ending}`,
            note: [
                { text: `Before ${ending}, ${u} becomes ${correct}: ` },
                formRun(asks.lemma, asks.target),
                { text: '.' },
                ...smallTsu,
            ],
        };
    }
    return null;
}

/** What a wrong answer to a slot asking one form is, or null when the app cannot tell. */
export function diagnoseForm(asks: AskedForm, typed: string): Diagnosis | null {
    const input = typed.trim();
    if (!input) return null;
    return wrongClass(asks, input) ?? stacked(asks, input) ?? anotherForm(asks, input) ?? wrongSound(asks, input);
}

/**
 * A cause as a heading, as the card said it, for the point page's repeated mistakes ("The potential
 * form where the ない-form was asked", "Before ない, つ becomes た"). Null for a cause this build does
 * not know (one recorded by a newer one), which is then not shown.
 */
export function causeHeading(cause: string): string | null {
    const [kind, ...rest] = cause.split(':');
    switch (kind) {
        case 'form': {
            const [wrote, asked] = (rest[0] ?? '').split('>');
            const wroteName = wrote ? chainName(labelsOf(wrote)) : null;
            const askedName = asked ? chainName(labelsOf(asked)) : null;
            return wroteName && askedName ? `The ${wroteName} where the ${askedName} was asked` : null;
        }
        case 'sound': {
            const [u, correct, ending] = rest;
            return u && correct && ending ? `Before ${ending}, ${u} becomes ${correct}` : null;
        }
        case 'stack': {
            const [marker, baseEnding] = rest;
            return marker && baseEnding ? `${marker} takes the place of ${baseEnding}` : null;
        }
        case 'class':
            return rest[0] === 'looks-ichidan' ? 'Verbs like 帰る look like 食べる, but are godan' : null;
        default:
            return null;
    }
}

/** A recorded chain's labels, or none when one is not a form this build names (chainName is then null). */
function labelsOf(key: string): Chain {
    const labels = key.split('+');
    return labels.every((label): label is FormLabel => label in FORM_NAMES) ? labels : [];
}
