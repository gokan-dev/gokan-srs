import { describe, expect, it } from 'vitest';
import { looksIchidanLabel, looksIchidanPhrase, wordClassLabel } from './grammarWordClass.utils';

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
