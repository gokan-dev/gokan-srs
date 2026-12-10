// src/services/exercise/keigo.ts
//
// gokan-srs's one reader of the dataset's keigo map (Vocabulary.keigo, Vocabulary.keigoForms:
// enforced by check:conventions, one-keigo-reader), over @gokan/dataset-schema's keigo.ts, which
// the dictionary reads too. A word page's lines and table, the intro card's line, a quiz card's
// register and grading's register check (#316) all read it here, so a page and a quiz cannot
// disagree on a word's kind.
import { KEIGO_KIND_LABEL, hasKeigoTable, headwordOf, keigoIntroLines, keigoLinesOf, keigoListJoin, keigoTableOf } from '@gokan/dataset-schema';
import type { KeigoEntry, KeigoKind, KeigoLine, KeigoLines, KeigoRank, KeigoSide, KeigoTable, Vocabulary } from '@gokan/dataset-schema';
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
 * The senses a production card asks, by their index: those whose glosses the cloze's sentence
 * uses, else the first, which the gloss card prints in full above the others' leading glosses.
 * 見える asked as "to be seen" is not the honorific "to come".
 */
function askedSenses(vocab: Pick<Vocabulary, 'senses'>, cue: ProductionCue): number[] {
    const { sentence } = cue;
    if (sentence) {
        const used = vocab.senses.flatMap((sense, index) => (sense.glosses.some(gloss => glossSpanIn(sentence, gloss) !== null) ? [index] : []));
        if (used.length > 0) return used;
    }
    return [0];
}

/** The keigo entries of the senses a production card asks. */
function askedEntries(vocab: QuizWord, cue: ProductionCue): KeigoEntry[] {
    const senses = askedSenses(vocab, cue);
    return (vocab.keigo ?? []).filter(entry => entry.senses.some(sense => senses.includes(sense)));
}

/** The lines of the senses a production card asks, each once. */
function askedLines(vocab: QuizWord, cue: ProductionCue): KeigoLine[] {
    return keigoIntroLines({ keigo: askedEntries(vocab, cue) });
}

/** A kind in the middle of a sentence: "humble". */
const kindWord = (kind: KeigoKind) => KEIGO_KIND_LABEL[kind].name.toLowerCase();

/** What a kind is for, ending a register miss's note: "humble is for what you do". */
const KIND_FOR: Readonly<Record<KeigoKind, string>> = {
    sonkeigo: 'for what others do',
    kenjougo: 'for what you do',
    teineigo: 'for the listener',
    bikago: 'for anyone\'s',
};

/** A kind after "is", before "word": "an honorific word". */
const A_KIND: Readonly<Record<KeigoKind, string>> = { sonkeigo: 'an honorific', kenjougo: 'a humble', teineigo: 'a polite', bikago: 'a beautified' };

/** Whose a pair word is said of, in a sentence. */
const SIDE_WORD: Readonly<Record<KeigoSide, string>> = { own: 'your own', others: 'someone else\'s' };

/** A line as one sentence of feedback, after the word's own name: "is the humble form of いる". */
function lineSentence(line: KeigoLine): string {
    switch (line.type) {
        case 'form': return `is the ${kindWord(line.kind)} form of ${line.plain.map((word, at) => keigoListJoin(at, line.plain.length) + headwordOf(word.forms)).join('')}`;
        case 'pair': return `is said of ${SIDE_WORD[line.side]} family or group`;
        case 'word': return `is ${A_KIND[line.kind]} word`;
    }
}

function registerOf(lines: KeigoLine[], label: string): ExerciseRegister | undefined {
    if (lines.length === 0) return undefined;
    return {
        lines,
        prompt: lines.filter(line => !(line.type === 'form' && line.kind === 'bikago')),
        note: lines.map(line => `${label} ${lineSentence(line)}.`).join(' '),
    };
}

/**
 * A vocab exercise's keigo: on the production card and cloze, the lines of the sense asked (shown
 * before answering: none when that sense is not keigo); on the reading and meaning cards, every line
 * of the word, said in the feedback only.
 */
export function exerciseRegister(vocab: QuizWord & Pick<Vocabulary, 'writtenForm' | 'reading' | 'usuallyKana'>, cue: ProductionCue | null): ExerciseRegister | undefined {
    return registerOf(cue ? askedLines(vocab, cue) : keigoIntroLines(vocab), headwordOf(vocab));
}

/** The side a pair word's kind says it is of: a humble one your own, an honorific one someone else's. */
function sideOf(kind: KeigoKind): KeigoSide | null {
    switch (kind) {
        case 'kenjougo': return 'own';
        case 'sonkeigo': return 'others';
        case 'teineigo':
        case 'bikago': return null;
    }
}

/**
 * The asked word's keigo as its production slot grades it, in the senses the card asks, or
 * undefined when the word is not keigo there:
 * - its plain words, a register miss (いる for おる), except a beautified word's, which is the word
 *   itself (茶 for お茶: bikago is optional in most speech) and accepted;
 * - each plain word's other keigo forms in another kind (いらっしゃる for おる);
 * - a family word's other side (母 for お母さん).
 * A word is listed once, by the first register that names it.
 */
export function slotRegister(vocab: QuizWord, cue: ProductionCue): SlotRegister | undefined {
    const entries = askedEntries(vocab, cue);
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
    return { kind: first.kind, side: entries.some(entry => (entry.pair ?? []).length > 0) ? sideOf(first.kind) : null, candidates, optional };
}

/**
 * A register miss's feedback, naming both words' registers:
 * - "いる is the plain form. This card asks for the humble one.";
 * - "いらっしゃる is honorific, おる is humble: humble is for what you do.";
 * - "母 is said of your own family or group, お母さん of someone else's. This card asks for someone else's."
 */
export function registerNote(register: RegisterOf, typed: string, asked: string, slot: Pick<SlotRegister, 'kind' | 'side'>): string {
    const askedKind = kindWord(slot.kind);
    switch (register.type) {
        case 'plain': return `${typed} is the plain form. This card asks for the ${askedKind} one.`;
        case 'pair': {
            const typedSide = sideOf(register.kind);
            if (slot.side && typedSide && typedSide !== slot.side) {
                return `${typed} is said of ${SIDE_WORD[typedSide]} family or group, ${asked} of ${SIDE_WORD[slot.side]}. This card asks for ${SIDE_WORD[slot.side]}.`;
            }
            return formNote(register.kind, typed, asked, slot.kind);
        }
        case 'form': return formNote(register.kind, typed, asked, slot.kind);
    }
}

function formNote(typedKind: KeigoKind, typed: string, asked: string, askedKind: KeigoKind): string {
    return `${typed} is ${kindWord(typedKind)}, ${asked} is ${kindWord(askedKind)}: ${kindWord(askedKind)} is ${KIND_FOR[askedKind]}.`;
}
