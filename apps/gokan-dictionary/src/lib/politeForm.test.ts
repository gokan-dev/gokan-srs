import { describe, it, expect } from 'vitest';
import { politeFormOf } from './politeForm';
import { vocabulary } from '../test/fixtures';

const verb = (kanji: string, reading: string, pos: string[], usuallyKana = false) => vocabulary({
    writtenForm: { kanji, alternatives: [], containedKanji: [] },
    reading: { primary: reading, alternatives: [] },
    senses: [{ pos, misc: { rawTags: [] }, glosses: ['to do'], related: { compounds: [] } }],
    ...(usuallyKana ? { usuallyKana: true } : {}),
});

describe('politeFormOf', () => {
    it("names a verb's polite form and its romaji, as the Forms table writes them", () => {
        expect(politeFormOf(verb('食べる', 'たべる', ['v1']))).toEqual({ written: '食べます', romaji: 'tabemasu' });
        expect(politeFormOf(verb('戻る', 'もどる', ['v5r']))).toEqual({ written: '戻ります', romaji: 'modorimasu' });
        expect(politeFormOf(verb('来る', 'くる', ['vk']))).toEqual({ written: '来ます', romaji: 'kimasu' });
        // A word learned in kana is named in kana, as its headword is.
        expect(politeFormOf(verb('止める', 'やめる', ['v1'], true))).toEqual({ written: 'やめます', romaji: 'yamemasu' });
    });

    it('has none for an adjective, a noun, or a verb under a spelling its class does not fit', () => {
        expect(politeFormOf(verb('高い', 'たかい', ['adj-i']))).toBeNull();
        expect(politeFormOf(verb('本', 'ほん', ['n']))).toBeNull();
        expect(politeFormOf(verb('食べ', 'たべ', ['v1']))).toBeNull();
    });
});
