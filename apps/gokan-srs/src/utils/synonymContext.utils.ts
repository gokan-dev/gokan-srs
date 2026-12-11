import { normalizeGloss } from '@gokan/dataset-schema';
import type { Sense, Vocabulary } from '@gokan/dataset-schema';
import type { ProductionCloze } from './productionCloze.utils';

/**
 * The text a production card puts in front of the learner, which is what decides
 * whether a near-synonym answers it. A word is a synonym of another only in a given
 * sense: 狭い and 小さい share just "small", so 小さい answers 狭い in "Japan is a
 * small country" but not in a sentence about a narrow street.
 */
export interface ProductionCue {
    /** The cloze card's English sentence. */
    sentence?: string;
    /**
     * The reading the cloze blanks, conjugation included (みえない), else the word's primary
     * reading: which of a merged word's readings the sentence uses, so a sense read only
     * まみえる is not asked by a sentence that says みえない.
     */
    reading?: string;
    /**
     * The cloze's blank opens its Japanese sentence, set off by 、, ！ or 。 (お母さん、おはよう。):
     * the word is said to someone, so a family word there claims no side (you address your own mother
     * as お母さん).
     */
    address?: boolean;
    /** The gloss card's printed glosses. */
    glosses?: string[];
}

/**
 * The lines the gloss-prompt card prints, each a list of glosses: every gloss of the
 * first sense, then the leading gloss of each of the next three senses. A single gloss
 * is often too thin a clue to produce a specific word from, and every sense is too
 * much to read mid-session. The card renders these lines and grading reads them, so
 * grading reads exactly what the learner was shown.
 */
export function glossPromptLines(senses: Pick<Sense, 'glosses'>[]): string[][] {
    const [first, ...rest] = senses;
    return [first?.glosses ?? [], ...rest.slice(0, 3).map(s => s.glosses.slice(0, 1))].filter(line => line.length > 0);
}

/** What sets a word said to someone off from the rest of its sentence. */
const ADDRESS_MARK = /^[、，！!。]/u;

/** True when the blank opens the Japanese sentence and a 、, ！ or 。 follows it: お母さん、おはよう。 */
function opensAsAddress(cloze: ProductionCloze): boolean {
    const { original } = cloze.sentence;
    return original.slice(0, cloze.blankStart).trim() === '' && ADDRESS_MARK.test(original.slice(cloze.blankStart + cloze.blankLength));
}

export function productionCueOf(vocab: { senses: Pick<Sense, 'glosses'>[]; reading: Pick<Vocabulary['reading'], 'primary'> }, cloze: ProductionCloze | null): ProductionCue {
    if (cloze) {
        return {
            sentence: cloze.sentence.en[0]?.text ?? '', reading: cloze.blankReading ?? vocab.reading.primary,
            ...(opensAsAddress(cloze) ? { address: true } : {}),
        };
    }
    return { glosses: glossPromptLines(vocab.senses).flat() };
}

/** The dataset's gloss normalization, shared with the word pages' synonym sections (`synonyms.ts` in @gokan/dataset-schema). */
export { normalizeGloss } from '@gokan/dataset-schema';

/** A word of an English text, lowercased, with where it sits in the original text. */
interface Token { word: string; start: number; end: number }

const tokenize = (text: string): Token[] =>
    [...text.matchAll(/[a-z0-9]+(?:[-'][a-z0-9]+)*/gi)].map(m => ({ word: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length }));

/** Inflected English forms a gloss word may take in a sentence (think: thinks, thinking). */
function englishForms(word: string): Set<string> {
    const forms = new Set([word, word + 's', word + 'es', word + 'ed', word + 'd', word + 'ing']);
    if (word.endsWith('e')) forms.add(word.slice(0, -1) + 'ing');
    if (word.endsWith('y')) { forms.add(word.slice(0, -1) + 'ies'); forms.add(word.slice(0, -1) + 'ied'); }
    return forms;
}

/**
 * Where the sentence uses this gloss as a whole word or phrase, or null. Any word may
 * be inflected: the head of a verb phrase is usually first ("lined up" for "line up").
 */
function glossSpan(tokens: Token[], gloss: string): { start: number; end: number } | null {
    const words = tokenize(gloss).map(t => englishForms(t.word));
    if (words.length === 0) return null;
    for (let i = 0; i + words.length <= tokens.length; i++) {
        if (words.every((forms, j) => forms.has(tokens[i + j].word))) return { start: tokens[i].start, end: tokens[i + words.length - 1].end };
    }
    return null;
}

/**
 * Where an English sentence uses a gloss, matched exactly as grading matches a shared
 * meaning against a cloze card's sentence: the card bolds what grading reads.
 */
export function glossSpanIn(sentence: string, gloss: string): { start: number; end: number } | null {
    return glossSpan(tokenize(sentence), normalizeGloss(gloss));
}

/** True when the card's text uses one of the meanings the two words share. */
export function sharedMeaningInCue(shared: string[], cue: ProductionCue): boolean {
    if (shared.length === 0) return false;
    if (cue.glosses) {
        const printed = new Set(cue.glosses.map(normalizeGloss));
        if (shared.some(g => printed.has(g))) return true;
    }
    if (cue.sentence) {
        const tokens = tokenize(cue.sentence);
        if (shared.some(g => glossSpan(tokens, g) !== null)) return true;
    }
    return false;
}
