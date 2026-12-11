// src/services/exercise/keigo.ts
//
// gokan-srs's one reader of the dataset's keigo map (Vocabulary.keigo, Vocabulary.keigoForms:
// enforced by check:conventions, one-keigo-reader), over @gokan/dataset-schema's keigo.ts, which
// the dictionary reads too. A word page's lines and table, the intro card's line, a quiz card's
// register and grading's register check (#316) all read it here, so a page and a quiz cannot
// disagree on a word's kind.
import { KEIGO_KIND_LABEL, KEIGO_WORDS, hasKeigoTable, headwordOf, keigoIntroLines, keigoLinesOf, keigoListJoin, keigoSideOf, keigoTableOf } from '@gokan/dataset-schema';
import type { KeigoEntry, KeigoKind, KeigoLine, KeigoLines, KeigoRank, KeigoSide, KeigoTable, Sense, Vocabulary } from '@gokan/dataset-schema';
import { readingMatchesWord, wordClassesOf } from '../../utils/inflection.utils';
import { glossSpanIn } from '../../utils/synonymContext.utils';
import type { ProductionCue } from '../../utils/synonymContext.utils';
import { embeddedWordForms } from './wordRelation';
import type { ExerciseRegister, RegisterCandidate, RegisterOf, SlotRegister, WordForms } from './types';

/** Where a word page puts its keigo lines: once atop its meanings, or under each sense they cover. */
export function wordKeigoLines(vocab: Vocabulary): KeigoLines {
    return keigoLinesOf(vocab, vocab.senses.length);
}

/** The intro card's lines: each distinct one once, with no sense number. */
export function introKeigoLines(vocab: Vocabulary): KeigoLine[] {
    return keigoIntroLines(vocab);
}

/** Whether a word page shows an In keigo table: most words have none, and only one with a table loads the frequency index. */
export function wordHasKeigoTable(vocab: Vocabulary): boolean {
    return hasKeigoTable(vocab);
}

/** The set (or the pair) a word belongs to, as its page's In keigo table shows it. */
export function wordKeigoTable(vocab: Vocabulary, rankOf: KeigoRank): KeigoTable | null {
    return keigoTableOf(vocab, rankOf);
}

type QuizWord = Pick<Vocabulary, 'id' | 'senses' | 'keigo'>;

/**
 * The senses a production card asks, by their index (`asked`), and those its register is graded
 * against (`graded`):
 * - on a cloze, those whose glosses its English sentence uses. A sense that applies only to other
 *   readings than the one the cloze blanks is never asked: 見える's merged 謁える sense ("to see",
 *   read まみえる) is not the みえない of "I can't see either one". When the sentence uses no gloss
 *   ("Is your mother at home?" says no "to be"), every sense the blanked reading has, if each is
 *   keigo (いらっしゃる is honorific whichever it is). Else the card asks none, since the sentence
 *   fixes a sense it does not name: 参りました as "I give up" is not the humble "to go", and おる's
 *   "I'm looking forward to it." (楽しみにしております) could be its humble "to be ...-ing" or its
 *   fourth sense, the contemptuous "to (have the audacity to) do", which is not keigo. Such a card
 *   still grades a keigo set's word as another register (いる for おる is no typo) when the first
 *   sense the reading has, the one the gloss card asks, is keigo: through every keigo sense of the
 *   reading, claiming no register for the card (見える, whose first sense is plain, grades none);
 * - on the gloss card, the first, which it prints in full above the others' leading glosses.
 * 見える asked as "to be seen" is not the honorific "to come".
 * A family word on any cloze asks none of its senses: お母さん is also how you speak to your own
 * mother (お母さん、おはよう。, ただいま、お母さん。) or of her within the family (お父さん、お母さんは
 * いつ帰るのですか。), and neither a sentence nor the data says whose family is meant. So the card
 * claims no side, and 母 is graded with no register claimed. Only the gloss card claims one.
 */
function sensesOf(vocab: Pick<Vocabulary, 'senses' | 'keigo'>, cue: ProductionCue): { asked: number[]; graded: number[] } {
    const senses = clozeSenses(vocab, cue);
    if (!cue.sentence) return senses;
    // On a cloze, a family word may be your own family's (お母さん said to or of your mother): the
    // card claims no side, and the other side's word is graded as on a card that asks none.
    const picked = senses.asked.length > 0 ? senses.asked : senses.graded;
    const pairs = (vocab.keigo ?? []).some(entry => (entry.pair ?? []).length > 0 && entry.senses.some(sense => picked.includes(sense)));
    return pairs ? { asked: [], graded: picked } : senses;
}

function clozeSenses(vocab: Pick<Vocabulary, 'senses' | 'keigo'>, cue: ProductionCue): { asked: number[]; graded: number[] } {
    const { sentence, reading } = cue;
    if (!sentence) return { asked: [0], graded: [0] };
    const classes = wordClassesOf(vocab);
    const readAs = (sense: Sense) => !reading || !sense.appliesToReadings
        || readingMatchesWord(reading, { written: [], readings: sense.appliesToReadings, classes });
    const read = vocab.senses.flatMap((sense, index) => readAs(sense) ? [index] : []);
    const used = read.filter(index => vocab.senses[index].glosses.some(gloss => glossSpanIn(sentence, gloss) !== null));
    if (used.length > 0) return { asked: used, graded: used };
    const keigo = new Set((vocab.keigo ?? []).flatMap(entry => entry.senses));
    if (read.every(index => keigo.has(index))) return { asked: read, graded: read };
    return { asked: [], graded: read.length > 0 && keigo.has(read[0]) ? read.filter(index => keigo.has(index)) : [] };
}

/** The keigo entries of these senses. */
function entriesOf(vocab: QuizWord, senses: number[]): KeigoEntry[] {
    return (vocab.keigo ?? []).filter(entry => entry.senses.some(sense => senses.includes(sense)));
}

/** The keigo entries of the senses a production card asks. */
function askedEntries(vocab: QuizWord, cue: ProductionCue): KeigoEntry[] {
    return entriesOf(vocab, sensesOf(vocab, cue).asked);
}

/** The lines of the senses a production card asks, each once. */
function askedLines(vocab: QuizWord, cue: ProductionCue): KeigoLine[] {
    return keigoIntroLines({ keigo: askedEntries(vocab, cue) });
}

/** A shared label inside a sentence: its first letter lower-cased ("Humble form of " to "humble form of "). */
const inSentence = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

/** A kind in the middle of a sentence: "humble". */
const kindWord = (kind: KeigoKind) => inSentence(KEIGO_KIND_LABEL[kind].name);

/** Whose family a side is, in a sentence: "your own", "someone else's". */
const sideWord = (side: KeigoSide) => inSentence(KEIGO_WORDS[side]);

/** A line as one sentence of feedback, after the word's own name: "is the humble form of いる". */
function lineSentence(line: KeigoLine): string {
    switch (line.type) {
        case 'form': return `is the ${inSentence(KEIGO_WORDS.formOf(line.kind))}${line.plain.map((word, at) => keigoListJoin(at, line.plain.length) + headwordOf(word.forms)).join('')}`;
        case 'pair': return `is ${inSentence(KEIGO_WORDS.saidOf[line.side])}`;
        case 'word': return `is ${KEIGO_WORDS.aWord(line.kind)}`;
    }
}

/**
 * The lines, what a production card writes out of them, and the feedback's sentence over the rest:
 * a production card says nothing its prompt already showed ("Humble form of いる" is still on
 * screen), only the lines it hid: a beautified noun's (茶 answers お茶) and one naming only the kind
 * ("Honorific word", which the chip above it already says).
 */
function registerOf(lines: KeigoLine[], label: string, production: boolean): ExerciseRegister | undefined {
    if (lines.length === 0) return undefined;
    const prompt = lines.filter(line => line.type !== 'word' && !(line.type === 'form' && line.kind === 'bikago'));
    const unsaid = production ? lines.filter(line => !prompt.includes(line)) : lines;
    return { lines, prompt, ...(unsaid.length > 0 ? { note: unsaid.map(line => `${label} ${lineSentence(line)}.`).join(' ') } : {}) };
}

/**
 * A vocab exercise's keigo: on the production card and cloze, the lines of the sense asked (shown
 * before answering: none when that sense is not keigo); on the reading and meaning cards, every line
 * of the word, said in the feedback only.
 */
export function exerciseRegister(vocab: QuizWord & Pick<Vocabulary, 'writtenForm' | 'reading' | 'usuallyKana'>, cue: ProductionCue | null): ExerciseRegister | undefined {
    return registerOf(cue ? askedLines(vocab, cue) : keigoIntroLines(vocab), headwordOf(vocab), cue !== null);
}

/**
 * The asked word's keigo as its production slot grades it, in the senses the card asks, or
 * undefined when the word is not keigo there:
 * - its plain words, a register miss (いる for おる), except a beautified word's, which is the word
 *   itself (茶 for お茶: bikago is optional in most speech) and accepted;
 * - each plain word's other keigo forms in another kind (いらっしゃる for おる);
 * - a family word's other side (母 for お母さん).
 * A word is listed once, by the first register that names it. On a cloze that fixes no sense
 * (sensesOf), its `kind` is null: the same words are graded, and no register is claimed.
 */
export function slotRegister(vocab: QuizWord, cue: ProductionCue): SlotRegister | undefined {
    const { asked, graded } = sensesOf(vocab, cue);
    const entries = entriesOf(vocab, asked.length > 0 ? asked : graded);
    const [first] = entries;
    if (!first) return undefined;
    const kinds = new Set(entries.map(entry => entry.kind));
    const candidates: RegisterCandidate[] = [];
    const optional: WordForms[] = [];
    const seen = new Set([vocab.id]);
    const add = (link: Parameters<typeof embeddedWordForms>[0] & { id: string }, register: RegisterOf) => {
        if (seen.has(link.id)) return;
        seen.add(link.id);
        candidates.push({ vocabId: link.id, vocab: embeddedWordForms(link), register });
    };
    for (const entry of entries) {
        for (const plain of entry.plain ?? []) {
            if (entry.kind === 'bikago') {
                seen.add(plain.id);
                optional.push(embeddedWordForms(plain));
            } else add(plain, { type: 'plain' });
        }
        for (const pair of entry.pair ?? []) add(pair, { type: 'pair', kind: pair.kind });
    }
    // Another form in the asked kind is the same register (伺う for 参る): not this rule's.
    for (const other of entries.flatMap(entry => (entry.plain ?? []).flatMap(plain => plain.others ?? []))) {
        if (!kinds.has(other.kind)) add(other, { type: 'form', kind: other.kind });
    }
    if (candidates.length === 0 && optional.length === 0) return undefined;
    if (asked.length === 0) return { kind: null, side: null, candidates, optional };
    return { kind: first.kind, side: entries.some(entry => (entry.pair ?? []).length > 0) ? keigoSideOf(first.kind) : null, candidates, optional };
}

/**
 * A register miss's feedback, naming both words' registers:
 * - "いる is the plain form. This card asks for the humble one.";
 * - "いらっしゃる is honorific, おる is humble. Humble: what you do." (the kind's use, as a keigo table's row says it);
 * - "母 is said of your own family or group, お母さん of someone else's. This card asks for someone else's."
 * On a card that asks no register (`kind` null), only what the typed word is: "いる is the plain form of おる."
 */
export function registerNote(register: RegisterOf, typed: string, asked: string, slot: Pick<SlotRegister, 'kind' | 'side'>): string {
    if (slot.kind === null) return unaskedNote(register, typed, asked);
    const askedKind = kindWord(slot.kind);
    switch (register.type) {
        case 'plain': return `${typed} is the plain form. This card asks for the ${askedKind} one.`;
        case 'pair': {
            const typedSide = keigoSideOf(register.kind);
            if (slot.side && typedSide && typedSide !== slot.side) {
                return `${typed} is ${inSentence(KEIGO_WORDS.saidOf[typedSide])}, ${asked} of ${sideWord(slot.side)}. This card asks for ${sideWord(slot.side)}.`;
            }
            return formNote(register.kind, typed, asked, slot.kind);
        }
        case 'form': return formNote(register.kind, typed, asked, slot.kind);
    }
}

/** The typed word's register alone, for a card whose sentence does not say which sense it asks. */
function unaskedNote(register: RegisterOf, typed: string, asked: string): string {
    switch (register.type) {
        case 'plain': return `${typed} is the plain form of ${asked}.`;
        case 'pair': {
            const side = keigoSideOf(register.kind);
            return side ? `${typed} is ${inSentence(KEIGO_WORDS.saidOf[side])}.` : `${typed} is ${KEIGO_WORDS.aWord(register.kind)}.`;
        }
        case 'form': return `${typed} is ${KEIGO_WORDS.aWord(register.kind)}.`;
    }
}

function formNote(typedKind: KeigoKind, typed: string, asked: string, askedKind: KeigoKind): string {
    const { name, use } = KEIGO_KIND_LABEL[askedKind];
    return `${typed} is ${kindWord(typedKind)}, ${asked} is ${kindWord(askedKind)}. ${name}: ${use}.`;
}
