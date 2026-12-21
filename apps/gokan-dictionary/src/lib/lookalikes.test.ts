import { describe, expect, it } from 'vitest';
import type { Kanji } from '@gokan/dataset-schema';
import { kanji, vocabulary } from '../test/fixtures';
import { kanjiLookalikes, LOOKALIKE_MEANINGS, wordLookalikes } from './lookalikes';

describe('kanjiLookalikes', () => {
    const 検 = kanji({
        character: '検', readings: { on: ['ケン'], kun: [], nanori: [] }, radical: { number: 75, character: '木' },
        lookalikes: [
            { character: '権', look: 0.6, mixup: 0.8, route: 'reading', sharedReading: true, radicalOnly: true },
            { character: '𣏐', look: 0.9, mixup: 0.5, route: 'visual' },
        ],
    });
    const 権 = kanji({ character: '権', readings: { on: ['ケン', 'ゴン'], kun: [], nanori: [] }, radical: { number: 75, character: '木' }, meanings: ['authority', 'power', 'rights', 'privilege'] });
    const byCharacter = new Map<string, Kanji>([['権', 権]]);

    it('lists each in the dataset\'s order, named from its own entry: its on readings as a list (each shown whole) and first meanings, linked', () => {
        const [first] = kanjiLookalikes(検, byCharacter);
        expect(first).toEqual({
            row: { id: '権', word: '権', gloss: 権.meanings.slice(0, LOOKALIKE_MEANINGS).join(', ') },
            readings: ['ケン', 'ゴン'],
            linked: true,
            reason: [{ kind: 'reading', readings: ['ケン'] }, { kind: 'radical', radical: '木' }],
        });
    });

    it('shows a kanji with no page by its glyph alone, unlinked', () => {
        expect(kanjiLookalikes(検, byCharacter)[1]).toEqual({ row: { id: '𣏐', word: '𣏐' }, linked: false, reason: [{ kind: 'shape', route: 'visual' }] });
    });

    it('lists nothing for a kanji with no look-alikes', () => {
        expect(kanjiLookalikes(kanji(), byCharacter)).toEqual([]);
    });
});

describe('wordLookalikes', () => {
    const 意思 = vocabulary({
        id: '1156610',
        lookalikes: [
            { id: '1156620', w: '意志', r: 'いし', look: 0.8, mixup: 0.9, route: 'reading', kanji: ['思', '志'], homophone: true, f: 2000 },
            { id: '9999999', w: '意味', r: 'いみ', look: 0.7, mixup: 0.6, route: 'reading', kanji: ['思', '味'], closeReading: true, synonyms: true, f: 100 },
        ],
        synonyms: [{ id: '1156620', relation: 'interchangeable', w: ['意志'], r: ['いし'] }],
    });
    const summaries = new Map([['1156620', { id: '1156620', word: '意志', reading: 'いし', gloss: 'will, volition' }]]);

    it('takes a word\'s row from the summaries, and says close in meaning when the Synonyms section lists the pair', () => {
        expect(wordLookalikes(意思, summaries, id => summaries.has(id))[0]).toEqual({
            row: summaries.get('1156620'),
            linked: true,
            reason: [{ kind: 'kanji', other: '志', own: '思' }, { kind: 'sameSound', reading: 'いし' }, { kind: 'closeMeaning' }],
        });
    });

    it('names a word without a page by its embedded form and reading, unlinked, never close in meaning from the entry\'s own flag', () => {
        expect(wordLookalikes(意思, summaries, id => summaries.has(id))[1]).toEqual({
            row: { id: '9999999', word: '意味', reading: 'いみ' },
            linked: false,
            reason: [{ kind: 'kanji', other: '味', own: '思' }, { kind: 'closeSound' }],
        });
    });
});
