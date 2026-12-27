// src/services/exercise/formChoice.ts
//
// The form choice card (issue #358): an inflection point's sentence with its form blanked,
// picked among the same word in the forms a learner confuses with it (読めない among 読まない,
// 読まれない, 読ませない). Every option is built from the conjugation rule table both apps share
// (`conjugate`, @gokan/dataset-schema), so the card needs no data of its own and every
// inflection point has one. Which forms are offered is a fixed table (CONFUSABLE), a judgement
// call recorded with it in docs/ARCHITECTURE.md (Exercise engine).
import { conjugate, derivedClassOf, FORM_LABELS, isRareSense, leadGloss } from '@gokan/dataset-schema';
import type { ConjugationClass, ConjugationForm, FormLabel, GrammarConjugationIndex, GrammarExample, Vocabulary } from '@gokan/dataset-schema';
import { adverbOf, bareGloss, pastParticiple, pastTense, presentParticiple, thirdPerson } from '../../utils/englishVerb.utils';

/** What the asked word is: its forms, its names and its meanings follow from it. */
export type FormWordKind = 'verb' | 'i-adjective' | 'na-adjective';

/** A form an option can be in: one of the rule table's, or one the lessons teach on top of it. */
export type FormKey = FormLabel | 'zu' | 'chatta' | 'toku' | 'prohibitive' | 'negative-te';

/**
 * The inflection that follows a derived form inside the blank (食べられ|ました: the potential, then
 * the polite past), read off the rule table again with the derived form as the word. `plain`: none.
 */
export type FormTail = 'plain' | 'polite' | 'negative' | 'polite-negative' | 'past' | 'polite-past' | 'past-negative' | 'polite-past-negative' | 'te';

const TAILS: readonly FormTail[] = ['plain', 'polite', 'negative', 'polite-negative', 'past', 'polite-past', 'past-negative', 'polite-past-negative', 'te'];

/** Whether a label is one of the inflections that can follow a derived form (FormTail). */
export const isFormTail = (label: string): label is FormTail => TAILS.some(tail => tail === label);

/** Every inflection point's form, as the word it is made of and the form it asks. A Record, so a new form fails to compile until it has its place. */
const ASKED: Record<ConjugationForm, { kind: FormWordKind; key: FormKey }> = {
    te: { kind: 'verb', key: 'te' },
    tai: { kind: 'verb', key: 'tai' },
    zu: { kind: 'verb', key: 'zu' },
    chatta: { kind: 'verb', key: 'chatta' },
    toku: { kind: 'verb', key: 'toku' },
    causative: { kind: 'verb', key: 'causative' },
    'causative-passive': { kind: 'verb', key: 'causative-passive' },
    passive: { kind: 'verb', key: 'passive' },
    potential: { kind: 'verb', key: 'potential' },
    'plain-past': { kind: 'verb', key: 'past' },
    'plain-negative': { kind: 'verb', key: 'negative' },
    'plain-past-negative': { kind: 'verb', key: 'past-negative' },
    masu: { kind: 'verb', key: 'polite' },
    'masu-past': { kind: 'verb', key: 'polite-past' },
    'masu-negative': { kind: 'verb', key: 'polite-negative' },
    'masu-past-negative': { kind: 'verb', key: 'polite-past-negative' },
    volitional: { kind: 'verb', key: 'volitional' },
    imperative: { kind: 'verb', key: 'imperative' },
    prohibitive: { kind: 'verb', key: 'prohibitive' },
    ba: { kind: 'verb', key: 'ba' },
    'negative-te': { kind: 'verb', key: 'negative-te' },
    'i-adj-adverbial': { kind: 'i-adjective', key: 'adverbial' },
    'i-adj-te': { kind: 'i-adjective', key: 'te' },
    'i-adj-negative-polite': { kind: 'i-adjective', key: 'polite-negative' },
    'i-adj-negative': { kind: 'i-adjective', key: 'negative' },
    'i-adj-past': { kind: 'i-adjective', key: 'past' },
    'i-adj-past-negative': { kind: 'i-adjective', key: 'past-negative' },
    'i-adj-ba': { kind: 'i-adjective', key: 'ba' },
    'i-adj-negative-te': { kind: 'i-adjective', key: 'negative-te' },
    'na-adj-adverbial': { kind: 'na-adjective', key: 'adverbial' },
    'na-adj': { kind: 'na-adjective', key: 'plain' },
    'na-adj-past': { kind: 'na-adjective', key: 'past' },
    'na-adj-negative': { kind: 'na-adjective', key: 'negative' },
    'na-adj-past-negative': { kind: 'na-adjective', key: 'past-negative' },
    'na-adj-polite': { kind: 'na-adjective', key: 'polite' },
    'na-adj-past-polite': { kind: 'na-adjective', key: 'polite-past' },
    'na-adj-negative-polite': { kind: 'na-adjective', key: 'polite-negative' },
    'na-adj-te': { kind: 'na-adjective', key: 'te' },
    'na-adj-negative-te': { kind: 'na-adjective', key: 'negative-te' },
};

/**
 * The forms offered beside each asked one, most confused first; the first three that are
 * not the answer's own string are kept. A judgement call (no study measures it): the pairs
 * learners mix up on the JLPT's grammar section (negative and potential, the voices, ば and
 * the potential, the て-forms), within the asked form's register, so the English decides
 * and never the politeness. A form that would also be right in the sentence is never listed:
 * たら beside ば, ないで beside ずに, the て-form's request beside the imperative.
 */
const CONFUSABLE: Record<ConjugationForm, readonly FormKey[]> = {
    te: ['past', 'negative-te', 'ba', 'volitional'],
    tai: ['plain', 'negative', 'potential', 'volitional'],
    zu: ['te', 'negative-te', 'ba', 'past'],
    chatta: ['toku', 'past', 'teiru', 'te'],
    toku: ['chatta', 'teiru', 'te', 'past'],
    causative: ['passive', 'causative-passive', 'potential', 'plain'],
    'causative-passive': ['causative', 'passive', 'potential', 'plain'],
    passive: ['causative', 'causative-passive', 'potential', 'plain'],
    potential: ['passive', 'causative', 'plain', 'causative-passive', 'teiru'],
    'plain-past': ['plain', 'negative', 'past-negative', 'teiru'],
    'plain-negative': ['plain', 'past', 'past-negative', 'potential'],
    'plain-past-negative': ['past', 'negative', 'plain', 'potential'],
    masu: ['polite-past', 'polite-negative', 'polite-past-negative'],
    'masu-past': ['polite', 'polite-past-negative', 'polite-negative'],
    'masu-negative': ['polite', 'polite-past-negative', 'polite-past'],
    'masu-past-negative': ['polite-past', 'polite-negative', 'polite'],
    volitional: ['imperative', 'tai', 'ba', 'plain'],
    imperative: ['prohibitive', 'volitional', 'ba', 'plain'],
    prohibitive: ['imperative', 'volitional', 'tai', 'ba'],
    ba: ['potential', 'te', 'volitional', 'past'],
    'negative-te': ['te', 'negative', 'past-negative', 'ba'],
    'i-adj-adverbial': ['te', 'plain', 'negative', 'past'],
    'i-adj-te': ['adverbial', 'past', 'negative-te', 'ba'],
    'i-adj-negative-polite': ['polite', 'polite-past', 'polite-past-negative'],
    'i-adj-negative': ['plain', 'past', 'past-negative'],
    'i-adj-past': ['plain', 'negative', 'past-negative'],
    'i-adj-past-negative': ['past', 'negative', 'plain'],
    'i-adj-ba': ['te', 'past', 'negative', 'adverbial'],
    'i-adj-negative-te': ['te', 'negative', 'adverbial', 'past-negative'],
    'na-adj-adverbial': ['te', 'plain', 'negative'],
    'na-adj': ['past', 'negative', 'past-negative'],
    'na-adj-past': ['plain', 'past-negative', 'negative'],
    'na-adj-negative': ['plain', 'past', 'past-negative'],
    'na-adj-past-negative': ['past', 'negative', 'plain'],
    'na-adj-polite': ['polite-past', 'polite-negative', 'polite-past-negative'],
    'na-adj-past-polite': ['polite', 'polite-past-negative', 'polite-negative'],
    'na-adj-negative-polite': ['polite', 'polite-past', 'polite-past-negative'],
    'na-adj-te': ['adverbial', 'negative-te', 'past'],
    'na-adj-negative-te': ['te', 'negative', 'past-negative'],
};

const CLASSES: Record<FormWordKind, readonly ConjugationClass[]> = {
    verb: ['ichidan', 'godan', 'godan-iku', 'godan-tou', 'godan-aru', 'suru', 'kuru'],
    'i-adjective': ['i-adj', 'i-adj-ii'],
    'na-adjective': ['na-adj'],
};

/**
 * The class a derived form conjugates as, for what follows it in the blank (derivedClassOf, the rule
 * table's); absent: nothing follows it. The ない-form's own inflections are forms of their own
 * (past-negative), so nothing follows it here.
 */
function derivedClass(key: FormKey, wordClass: ConjugationClass): ConjugationClass | null {
    if (key === 'plain') return wordClass;
    if (key === 'negative' || !isFormLabel(key)) return null;
    return derivedClassOf(key) ?? null;
}

const isFormLabel = (key: FormKey): key is FormLabel => key in FORM_LABELS;

/** `word` in the form `key`, from the rule table; null when its class has no such form. */
export function formOf(word: string, wordClass: ConjugationClass, key: FormKey): string | null {
    const table = new Map(conjugate(word, wordClass).map(f => [f.label, f.form]));
    if (table.size === 0) return null;
    const te = table.get('te');
    const negative = table.get('negative');
    switch (key) {
        // The lessons teach じゃないです for a な-adjective, where the table writes ではありません.
        case 'polite-negative': return wordClass === 'na-adj' && negative ? `${negative}です` : table.get(key) ?? null;
        case 'polite-past-negative': {
            const pastNegative = table.get('past-negative');
            return wordClass === 'na-adj' && pastNegative ? `${pastNegative}です` : table.get(key) ?? null;
        }
        case 'negative-te': return negative?.endsWith('い') ? `${negative.slice(0, -1)}くて` : null;
        case 'prohibitive': return CLASSES.verb.includes(wordClass) ? `${word}な` : null;
        case 'zu': {
            if (!CLASSES.verb.includes(wordClass) || !negative?.endsWith('ない')) return null;
            // する is せずに, not しずに.
            return wordClass === 'suru' ? `${word.slice(0, -2)}せずに` : `${negative.slice(0, -2)}ずに`;
        }
        case 'chatta': return CLASSES.verb.includes(wordClass) && te ? swapTe(te, 'ちゃった', 'じゃった') : null;
        case 'toku': return CLASSES.verb.includes(wordClass) && te ? swapTe(te, 'とく', 'どく') : null;
        default: return isFormLabel(key) ? table.get(key) ?? null : null;
    }
}

/** A て-form's ending swapped for a contraction made on it: 食べて is 食べちゃった, 読んで 読んじゃった. */
function swapTe(te: string, afterTe: string, afterDe: string): string | null {
    if (te.endsWith('て')) return te.slice(0, -1) + afterTe;
    if (te.endsWith('で')) return te.slice(0, -1) + afterDe;
    return null;
}

/** `word` in `key`, then `tail` on the form that makes; null when either has no such form. */
function formWithTail(word: string, wordClass: ConjugationClass, key: FormKey, tail: FormTail): string | null {
    const form = formOf(word, wordClass, key);
    if (!form || tail === 'plain') return form;
    const derived = derivedClass(key, wordClass);
    return derived ? formOf(form, derived, tail) : null;
}

/** One option of a form choice: its text, and what it is (its form, and what follows it). */
export interface FormOption {
    text: string;
    key: FormKey;
    tail: FormTail;
}

export interface FormChoice {
    /** The blanked words: the host and the pattern, and the inflection after them that belongs to the form. */
    span: number[];
    kind: FormWordKind;
    answer: FormOption;
    /** The wrong options, most confused first. */
    distractors: FormOption[];
}

/**
 * The form choice for one example of an inflection point asking `form`, or null when the example
 * cannot carry one: no host, a host the rule table does not make the sentence's form from (a
 * spelling it does not know, another form than the one taught), a word whose class is
 * ambiguous and would change the options, or fewer than `min` wrong options left.
 *
 * The blank is the host and pattern words, widened over the words after them while they still
 * inflect the derived form (食べられ + まし + た is one form): the options carry the same
 * inflection (食べさせました), and an option that would read the same as the answer is left out.
 */
export function formChoiceOf(example: GrammarExample, form: ConjugationForm, { min, max }: { min: number; max: number }): FormChoice | null {
    const host = example.host;
    if (!host || example.patternWordIndices.length === 0) return null;
    const asked = Array.from(new Set([...host.wordIndices, ...example.patternWordIndices])).sort((a, b) => a - b);
    if (asked.some((index, i) => i > 0 && index !== asked[i - 1] + 1)) return null;
    const { kind, key } = ASKED[form];

    for (let extra = 0; extra <= 3; extra++) {
        const last = asked[asked.length - 1] + extra;
        if (last >= example.words.length) break;
        const span = [...asked, ...Array.from({ length: extra }, (_, k) => asked[asked.length - 1] + k + 1)];
        const surface = span.map(i => example.words[i].surface).join('');
        const readings = CLASSES[kind].flatMap(wordClass => {
            const tail = TAILS.find(t => formWithTail(host.lemma, wordClass, key, t) === surface);
            return tail ? [{ wordClass, tail }] : [];
        });
        if (readings.length === 0) continue;
        const choices = readings.map(({ wordClass, tail }) => optionsOf(host.lemma, wordClass, form, key, tail, surface, max));
        // Two classes reading the sentence alike but offering other options: no card rather than a wrong one.
        const texts = choices.map(c => c.map(o => o.text).join('|'));
        if (texts.some(t => t !== texts[0]) || choices[0].length < min) return null;
        return { span, kind, answer: { text: surface, key, tail: readings[0].tail }, distractors: choices[0] };
    }
    return null;
}

function optionsOf(word: string, wordClass: ConjugationClass, form: ConjugationForm, askedKey: FormKey, tail: FormTail, answer: string, max: number): FormOption[] {
    const options: FormOption[] = [];
    for (const confused of CONFUSABLE[form]) {
        // The word itself under the same inflection is that inflection's form: 読む + negative is 読まない.
        const option = confused === 'plain' && tail !== 'plain' ? { key: tail, tail: 'plain' as const } : { key: confused, tail };
        if (option.key === askedKey && option.tail === tail) continue;
        // A negative under a negative inflection says nothing a learner meets.
        if (option.key === 'negative' && option.tail !== 'plain') continue;
        const text = formWithTail(word, wordClass, option.key, option.tail);
        if (!text || text === answer || options.some(o => o.text === text)) continue;
        options.push({ text, ...option });
        if (options.length === max) break;
    }
    return options;
}

/** Verbs a host often is with no word of its own in the sentence (させ, 来られ). */
const HOST_GLOSS: Record<string, string> = { する: 'do', 来る: 'come', くる: 'come' };

/** A noun before the host: kanji or katakana (熱狂, コピー), where a particle or an adverb is kana. */
const NOUN_BEFORE = /[\p{Script=Han}\p{Script=Katakana}]/u;

/**
 * What follows a て-form to make one phrase of it, by its first kana: an auxiliary (読んでいる,
 * 作っておく, 食べてしまう, 見てみる, 持ってくる, 歩いていく), or は and も (読んではいけない,
 * 読んでもいい). The options' "reads, and" would misdescribe it. Broad on purpose (く also takes
 * ください): a match only drops the meanings, which is never wrong.
 */
const AUXILIARY_AFTER_TE = /^(い|あ|お|しま|み|く|き|こ|来|行|は|も)/;

/**
 * Where the host's meaning comes from, for the options' notes: a gloss of its own (`HOST_GLOSS`),
 * or its word: the one the example links (null when unlinked), with its lemma. The link can be
 * another entry (話せる's own, beside the lemma 話す), so `hostVocabIdOf` adds the conjugation
 * index's id for the lemma after it. Null when the notes name the forms only: no host, a する
 * joined to the noun before it (熱狂して: "do" would contradict the sentence), or, on a form
 * choice, a て-form an auxiliary follows (読んでいる is not "reads, and"). `choice` is null for a
 * typed sentence blank (the mistake note, issue #359), which asks the same question.
 */
export function hostWordOf(example: GrammarExample, choice: FormChoice | null): { gloss: string } | { vocabId: string | null; lemma: string } | null {
    const host = example.host;
    if (!host) return null;
    if (choice) {
        const isTe = choice.answer.key === 'te' || choice.answer.key === 'negative-te' || choice.answer.tail === 'te';
        const after = example.words[choice.span[choice.span.length - 1] + 1]?.surface ?? '';
        if (isTe && AUXILIARY_AFTER_TE.test(after)) return null;
    }
    const first = host.wordIndices[0];
    if (host.lemma === 'する' && NOUN_BEFORE.test(example.words[first - 1]?.surface ?? '')) return null;
    if (HOST_GLOSS[host.lemma]) return { gloss: HOST_GLOSS[host.lemma] };
    return { vocabId: example.words[first]?.vocabId ?? null, lemma: host.lemma };
}

/**
 * The words whose gloss the notes may read, in the order to try them, without loading any:
 * `hostWordOf`'s own gloss, or word ids. The example's link comes first, since only its loaded
 * entry can say whether it is the lemma's own (hostGlossOf checks): a correct link is never
 * overridden. After it, when it differs, the conjugation index's id for the lemma (the drill items
 * of every point, already loaded for the card's names): the one distinct id its items give the
 * lemma, narrowed when several to those that read as the sentence does (入る: はいる or いる). Null
 * when no word is known: the options are named only, never with another word's meaning (いる, 居る
 * or 要る, with no link).
 */
export function hostVocabIdOf(example: GrammarExample, choice: FormChoice | null, conjugations: GrammarConjugationIndex): { gloss: string } | { vocabIds: string[] } | null {
    const word = hostWordOf(example, choice);
    if (!word) return null;
    if ('gloss' in word) return word;
    const items = Object.values(conjugations).flatMap(entry => entry.items).filter(item => item.lemma === word.lemma);
    let ids = [...new Set(items.map(item => item.vocabId))];
    const reading = example.host?.reading;
    if (ids.length > 1 && reading) {
        // The sentence reads the inflected word (はいって): the lemma's reading without its last kana
        // leads it. That holds for godan and ichidan verbs only: an irregular one (くる, read きた or
        // こない) narrows to nothing, and the card falls back to the link, or to names only.
        ids = [...new Set(items.filter(item => reading.startsWith(item.lemmaReading.slice(0, -1))).map(item => item.vocabId))];
    }
    const vocabIds = [...new Set([...(word.vocabId ? [word.vocabId] : []), ...(ids.length === 1 ? ids : [])])];
    return vocabIds.length > 0 ? { vocabIds } : null;
}

/**
 * The host's meaning, bare ("read", "quiet"), from its word, when the word is the lemma itself
 * (話せる has an entry of its own, which is not 話す), else null. The gloss the card's translation
 * uses when one of the common senses' does ("It wasn't easy" picks 簡単's "easy" over "simple"),
 * else its lead gloss.
 */
export function hostGlossOf(vocab: Pick<Vocabulary, 'writtenForm' | 'reading' | 'senses'>, lemma: string, kind: FormWordKind, english = ''): string | null {
    const forms = [vocab.writtenForm.kanji, ...vocab.writtenForm.alternatives, vocab.reading.primary, ...vocab.reading.alternatives];
    if (!forms.includes(lemma)) return null;
    const of = kind === 'verb' ? 'verb' : 'adjective';
    const inEnglish = vocab.senses.filter(sense => !isRareSense(sense)).flatMap(sense => sense.glosses)
        .map(gloss => bareGloss(gloss, of))
        .find(bare => bare !== null && wholeWordIn(bare, english));
    if (inEnglish) return inEnglish;
    const gloss = leadGloss(vocab.senses);
    return gloss ? bareGloss(gloss, of) : null;
}

/** Whether `phrase` stands as whole words in `text`, whatever the case ("easy" in "It wasn't easy."). */
function wholeWordIn(phrase: string, text: string): boolean {
    const escaped = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z])${escaped}($|[^a-z])`).test(text.toLowerCase());
}

/** The inflection point that teaches a form of a kind of word, whose name names it. */
function formTaughtBy(kind: FormWordKind, key: FormKey): ConjugationForm | null {
    const entry = (Object.entries(ASKED) as [ConjugationForm, { kind: FormWordKind; key: FormKey }][])
        .find(([, asked]) => asked.kind === kind && asked.key === key);
    return entry?.[0] ?? null;
}

/** The form's name: its lesson's (`names`, by the form it teaches), else the rule table's. */
function nameOf(kind: FormWordKind, key: FormKey, names: (form: ConjugationForm) => string | undefined): string {
    const taught = formTaughtBy(kind, key);
    const named = taught ? names(taught) : undefined;
    if (named) return named;
    if (key === 'plain' && kind !== 'na-adjective') return 'Dictionary form';
    return isFormLabel(key) ? FORM_LABELS[key] : key;
}

type Tense = { past: boolean; negative: boolean };

const TENSE: Record<FormTail, Tense & { and?: true }> = {
    plain: { past: false, negative: false },
    polite: { past: false, negative: false },
    negative: { past: false, negative: true },
    'polite-negative': { past: false, negative: true },
    past: { past: true, negative: false },
    'polite-past': { past: true, negative: false },
    'past-negative': { past: true, negative: true },
    'polite-past-negative': { past: true, negative: true },
    te: { past: false, negative: false, and: true },
};

/** A verb phrase led by `head` ("can", "be", or a verb), in a tense: "can't read", "was read", "made someone read". */
function inTense(head: string, rest: string, { past, negative }: Tense): string {
    const lead = head === 'can'
        ? (past ? (negative ? "couldn't" : 'could') : (negative ? "can't" : 'can'))
        : head === 'be'
            ? (past ? (negative ? "wasn't" : 'was') : (negative ? "isn't" : 'is'))
            : negative ? `${past ? "didn't" : "doesn't"} ${head}` : (past ? pastTense(head) : thirdPerson(head));
    return rest ? `${lead} ${rest}` : lead;
}

/**
 * What a verb `verb` says in a form: "can read", "is read", "makes someone read". A "be ..." gloss
 * ("be born") inflects its "be" ("isn't born", "wasn't born"); its passive and causative-passive
 * have no English worth reading ("is been born"), so they are null and the note names the form only.
 */
export function verbMeaning(verb: string, key: FormKey, tail: FormTail): string | null {
    const tense = TENSE[tail];
    const and = tense.and ? ', and' : '';
    const phrase = (head: string, rest: string, t: Tense = tense) => `${inTense(head, rest, t)}${and}`;
    const be = verb.startsWith('be ') ? verb.slice(3) : null;
    /** The verb itself in a tense: "doesn't read", or a "be ..." gloss's "isn't born". */
    const own = (t: Tense) => (be === null ? inTense(verb, '', t) : inTense('be', be, t));
    switch (key) {
        case 'plain': return `${own(tense)}${and}`;
        case 'potential': return phrase('can', verb);
        case 'passive': return be === null ? phrase('be', pastParticiple(verb)) : null;
        case 'causative': return phrase('make', `someone ${verb}`);
        case 'causative-passive': return be === null ? phrase('be', `made to ${verb}`) : null;
        case 'teiru': case 'teru': return phrase('be', presentParticiple(verb));
        case 'tai': return phrase('want', `to ${verb}`);
        case 'negative': return `${own({ ...tense, negative: true })}${and}`;
        case 'polite': return own(TENSE.plain);
        case 'past': case 'polite-past': return own(TENSE.past);
        case 'polite-negative': return own(TENSE.negative);
        case 'past-negative': case 'polite-past-negative': return own(TENSE['past-negative']);
        case 'te': return `${own(TENSE.plain)}, and`;
        case 'negative-te': return `${own(TENSE.negative)}, and`;
        case 'ba': return be === null ? `if you ${verb}` : `if you are ${be}`;
        case 'tara': return be === null ? `if or when you ${verb}` : `if or when you are ${be}`;
        case 'volitional': return `let's ${verb}`;
        case 'imperative': return `${verb} (an order)`;
        case 'prohibitive': return `don't ${verb}`;
        case 'zu': return `without ${presentParticiple(verb)}`;
        case 'chatta': return `ended up ${presentParticiple(verb)}`;
        case 'toku': return `${thirdPerson(verb)} ahead of time`;
        case 'adverbial': case 'nara': return verb;
    }
}

/** What an adjective `adjective` says in a form: "isn't expensive", "quietly". */
function adjectiveMeaning(adjective: string, key: FormKey): string {
    switch (key) {
        case 'plain': case 'polite': return `is ${adjective}`;
        case 'negative': case 'polite-negative': return `isn't ${adjective}`;
        case 'past': case 'polite-past': return `was ${adjective}`;
        case 'past-negative': case 'polite-past-negative': return `wasn't ${adjective}`;
        case 'te': return `is ${adjective}, and`;
        case 'negative-te': return `isn't ${adjective}, and`;
        case 'adverbial': return adverbOf(adjective);
        case 'ba': case 'tara': case 'nara': return `if it is ${adjective}`;
        default: return adjective;
    }
}

/**
 * An option's line in the feedback: its form's name, then, when the word's meaning is known
 * (`gloss`, bare: "read", "quiet"), what the option says ("Potential form, negative: can't read").
 * The tail is named after the form only when it is not the form's own lesson's.
 */
export function formOptionNote(option: FormOption, kind: FormWordKind, names: (form: ConjugationForm) => string | undefined, gloss: string | null): string {
    const name = nameOf(kind, option.key, names);
    const named = option.tail === 'plain' ? name : `${name}, ${FORM_LABELS[option.tail].toLowerCase()}`;
    if (!gloss) return named;
    const meaning = kind === 'verb' ? verbMeaning(gloss, option.key, option.tail) : adjectiveMeaning(gloss, option.key);
    return meaning ? `${named}: ${meaning}` : named;
}
