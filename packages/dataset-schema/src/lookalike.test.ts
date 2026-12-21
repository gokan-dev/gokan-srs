import { describe, expect, it } from 'vitest';
import { kanjiLookalikeReason, lookalikeEnglishRuns, lookalikeLine, wordLookalikeReason, type KanjiLookalike, type LookalikeKanji, type VocabLookalike } from './lookalike';

const 検: LookalikeKanji = { readings: { on: ['ケン'], kun: ['しら.べる'], nanori: [] }, radical: { number: 75, character: '木' } };

function kanjiEntry(overrides: Partial<KanjiLookalike> = {}): KanjiLookalike {
    return { character: '権', look: 0.6, mixup: 0.7, route: 'reading', ...overrides };
}

function wordEntry(overrides: Partial<VocabLookalike> = {}): VocabLookalike {
    return { id: '1156610', w: '意思', r: 'いし', look: 0.7, mixup: 0.86, route: 'reading', kanji: ['志', '思'], f: 1888, ...overrides };
}

describe('kanjiLookalikeReason', () => {
    it('names the reading and the radical the two share, from the other kanji\'s file', () => {
        const 権: LookalikeKanji = { readings: { on: ['ケン', 'ゴン'], kun: [], nanori: [] }, radical: { number: 75, character: '木' } };
        expect(kanjiLookalikeReason(検, kanjiEntry({ sharedReading: true, radicalOnly: true }), 権)).toEqual([
            { kind: 'reading', readings: ['ケン'] },
            { kind: 'radical', radical: '木' },
        ]);
    });

    it('leads with the route that says something, and ends with the meaning from its flag', () => {
        const 験: LookalikeKanji = { readings: { on: ['ケン', 'ゲン'], kun: [], nanori: [] } };
        expect(kanjiLookalikeReason(検, kanjiEntry({ character: '験', route: 'sharedPart', sharedReading: true, sharedMeaning: true }), 験)).toEqual([
            { kind: 'shape', route: 'sharedPart' },
            { kind: 'reading', readings: ['ケン'] },
            { kind: 'closeMeaning' },
        ]);
        expect(kanjiLookalikeReason(検, kanjiEntry({ route: 'visual' }))).toEqual([{ kind: 'shape', route: 'visual' }]);
        expect(kanjiLookalikeReason(検, kanjiEntry())).toEqual([]);
    });

    it('keeps the flags without what they share before the other kanji is known', () => {
        expect(kanjiLookalikeReason(検, kanjiEntry({ sharedReading: true, radicalOnly: true }), null)).toEqual([
            { kind: 'reading', readings: [] },
            { kind: 'radical', radical: null },
        ]);
    });
});

describe('wordLookalikeReason', () => {
    it('names the kanji that differs, then the sound, and the meaning when the words are listed synonyms', () => {
        expect(wordLookalikeReason(wordEntry({ homophone: true }), new Set(['1156610']))).toEqual([
            { kind: 'kanji', other: '思', own: '志' },
            { kind: 'sameSound', reading: 'いし' },
            { kind: 'closeMeaning' },
        ]);
    });

    it('says a close reading without naming it, and reads the meaning from the synonyms, not the entry\'s flag', () => {
        expect(wordLookalikeReason(wordEntry({ w: '聞ける', r: 'きける', kanji: ['開', '聞'], closeReading: true, synonyms: true }), new Set())).toEqual([
            { kind: 'kanji', other: '聞', own: '開' },
            { kind: 'closeSound' },
        ]);
    });
});

describe('lookalikeEnglishRuns', () => {
    it('words every part, joined by a middle dot, the first word capitalized', () => {
        expect(lookalikeEnglishRuns([{ kind: 'shape', route: 'visual' }, { kind: 'reading', readings: ['ケン', 'ゴン'] }, { kind: 'radical', radical: '木' }, { kind: 'closeMeaning' }])).toEqual([
            { text: 'Similar shape · same reading ' },
            { text: 'ケン、ゴン', ja: true },
            { text: ' · same radical ' },
            { text: '木', ja: true },
            { text: ' · close in meaning' },
        ]);
        expect(lookalikeEnglishRuns([{ kind: 'shape', route: 'identical' }, { kind: 'reading', readings: [] }, { kind: 'radical', radical: null }]))
            .toEqual([{ text: 'Same strokes · same reading · same radical' }]);
        expect(lookalikeEnglishRuns([{ kind: 'shape', route: 'sharedPart' }, { kind: 'closeSound' }])).toEqual([{ text: 'Shared part · similar sound' }]);
    });

    it('marks every Japanese run of a word pair, leaving a line that opens on a kanji as it is', () => {
        expect(lookalikeEnglishRuns([{ kind: 'kanji', other: '思', own: '志' }, { kind: 'sameSound', reading: 'いし' }, { kind: 'closeMeaning' }])).toEqual([
            { text: '思', ja: true },
            { text: ' instead of ' },
            { text: '志', ja: true },
            { text: ' · same sound ' },
            { text: 'いし', ja: true },
            { text: ' · close in meaning' },
        ]);
    });

    it('says nothing for a reason with no parts', () => {
        expect(lookalikeEnglishRuns([])).toEqual([]);
    });
});

describe('lookalikeLine', () => {
    it("joins any catalog's worded parts with a middle dot, keeping each Japanese run apart and joining the plain ones", () => {
        expect(lookalikeLine([{ kind: 'kanji', other: '志', own: '思' }, { kind: 'closeMeaning' }], part => (part.kind === 'kanji' ? [{ text: part.other, ja: true }, { text: ' for ' }, { text: part.own, ja: true }] : [{ text: 'close' }])))
            .toEqual([{ text: '志', ja: true }, { text: ' for ' }, { text: '思', ja: true }, { text: ' · close' }]);
    });

    it('says nothing for a reason with no parts', () => {
        expect(lookalikeLine([], () => [{ text: 'never' }])).toEqual([]);
    });
});
