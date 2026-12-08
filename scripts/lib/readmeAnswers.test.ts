import { describe, expect, it } from 'vitest';
import { pickAnswer, typedGloss } from './readmeAnswers';

describe('typedGloss', () => {
    it('types the shortest gloss without its notes', () => {
        expect(typedGloss(['person (esp. an adult)', 'human being'])).toBe('person');
    });

    it('keeps a sense that is only a note rather than failing on it', () => {
        expect(typedGloss(['(counter for people)'])).toBe('(counter for people)');
    });
});

describe('pickAnswer', () => {
    const kata = { reading: 'かた', meaning: 'person' };
    const hou = { reading: 'ほう', meaning: 'direction' };

    it('answers a headword one studied word has', () => {
        expect(pickAnswer([kata], 'reading', '')).toBe('かた');
        expect(pickAnswer([], 'reading', '')).toBeUndefined();
    });

    it('tells two words with one headword apart by the side the card shows', () => {
        // The card the GIF would otherwise answer with the last word read: 方 asked for ほう.
        expect(pickAnswer([kata, hou], 'reading', '方\ndirection, way')).toBe('ほう');
        expect(pickAnswer([kata, hou], 'meaning', '方 かた')).toBe('person');
    });

    it('answers at once when the words agree on what is asked', () => {
        expect(pickAnswer([kata, { reading: 'かた', meaning: 'shape' }], 'reading', '')).toBe('かた');
    });

    it('gives no answer when the card does not say which word it is', () => {
        expect(pickAnswer([kata, hou], 'reading', '方')).toBeUndefined();
    });
});
