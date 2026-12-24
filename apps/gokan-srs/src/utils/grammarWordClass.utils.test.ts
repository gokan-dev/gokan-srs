import { describe, expect, it } from 'vitest';
import { formWordClassLabel, looksIchidanLabel, looksIchidanPhrase, withWordClass, wordClassLabel } from './grammarWordClass.utils';

describe('wordClassLabel', () => {
    it('names one word of a kind, or the kind in the plural', () => {
        expect(wordClassLabel('godan')).toBe('Godan verb');
        expect(wordClassLabel('godan', true)).toBe('Godan verbs');
        expect(wordClassLabel('i-adjective')).toBe('い-adjective');
        expect(wordClassLabel('na-adjective', true)).toBe('な-adjectives');
    });
});

describe('looksIchidanLabel', () => {
    it('names a godan verb that looks ichidan', () => {
        expect(looksIchidanLabel()).toBe('Godan verb · looks ichidan');
        expect(looksIchidanPhrase()).toBe('godan verbs that look ichidan');
    });
});

describe('withWordClass', () => {
    it('names the kind of word a form is made from: one kind, or verbs of any kind as one', () => {
        expect(formWordClassLabel(['i-adjective', 'i-adjective'])).toBe('い-adjective');
        expect(formWordClassLabel(['godan', 'ichidan', 'irregular'])).toBe('Verb');
        expect(formWordClassLabel(['godan', 'i-adjective'])).toBeNull();
        expect(formWordClassLabel([])).toBeNull();
    });

    it('puts it in front of a form\'s name, as a heading or inside a sentence', () => {
        expect(withWordClass('て-form', ['godan', 'ichidan'], false)).toBe('Verb て-form');
        expect(withWordClass('て-form', ['godan', 'ichidan'], true)).toBe('verb て-form');
        expect(withWordClass('Casual past', ['na-adjective'], false)).toBe('な-adjective casual past');
        expect(withWordClass('て-form', [], false)).toBe('て-form');
    });
});
