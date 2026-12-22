// A verb's polite form, as its word page's description names it (#349): learners search a verb by
// its polite form in romaji ("modorimasu in english", "narimasu te form"), so the description
// carries 戻ります and modorimasu beside the dictionary form. From the shared rule table
// (@gokan/dataset-schema's conjugate), by the class the Forms table conjugates by (formsClassOf),
// so the description and the table never name two different forms.

import { conjugate, formsClassOf, headwordOf, isAdjectiveClass } from '@gokan/dataset-schema';
import type { Vocabulary } from '@gokan/dataset-schema';
import { formRomajiParts } from './romaji';

export interface PoliteForm {
    /** As the headword is written: 食べます, or のみます for a word learned in kana. */
    written: string;
    /** Its romaji, as the Forms table writes it: tabemasu. */
    romaji: string;
}

/** A verb's polite form (ます), or null for a word that is not a verb the Forms table conjugates. */
export function politeFormOf(vocab: Vocabulary): PoliteForm | null {
    const headword = headwordOf(vocab);
    const wordClass = formsClassOf(headword, vocab.senses.flatMap(sense => sense.pos));
    if (wordClass === null || isAdjectiveClass(wordClass)) return null;
    const polite = (word: string) => conjugate(word, wordClass).find(form => form.label === 'polite')?.form;
    const written = polite(headword);
    const kana = polite(vocab.reading.primary);
    if (written === undefined || kana === undefined) return null;
    return { written, romaji: formRomajiParts(kana).join('') };
}
