import type { KanjiOrderId } from '@gokan/dataset-schema';
import { describe, expect, it } from 'vitest';
import { kanji } from '../test/fixtures';
import { KANJI_ROW_WORDS, kanjiByLevel, kanjiLevelRow } from './kanjiLevels';
import type { VocabSummary } from './types';

const glyph = (character: string, jlpt?: number) => kanji({ character, steps: jlpt === undefined ? {} : { jlpt } });

describe('kanjiByLevel', () => {
    const all = [glyph('人', 5), glyph('学', 5), glyph('海', 4), glyph('猫'), glyph('日', 5), glyph('漢', 4)];
    // The JLPT kanji order: 日 and 人 the most common at N5, 漢 left out of it.
    const byLevel = kanjiByLevel(all, ['日', '人', '学', '海']);
    const characters = (level: number) => (byLevel.get(level) ?? []).map(entry => entry.character);

    it('lists each level in the JLPT kanji order, the most common first', () => {
        expect(characters(5)).toEqual(['日', '人', '学']);
    });

    it('puts a kanji the order leaves out after those it lists, so none with a level is dropped', () => {
        expect(characters(4)).toEqual(['海', '漢']);
    });

    it("puts every kanji with a level on exactly one level's list, its own, and none without one", () => {
        const listed = [...byLevel.values()].flat();
        expect(listed.map(entry => entry.character).sort()).toEqual(all.filter(entry => entry.steps.jlpt !== undefined).map(entry => entry.character).sort());
        for (const [level, entries] of byLevel) expect(entries.every(entry => entry.steps.jlpt === level)).toBe(true);
    });
});

describe('kanjiLevelRow', () => {
    const summary = (id: string, word: string): VocabSummary => ({ id, word, reading: 'よみ', gloss: 'gloss' });
    const summaries = new Map([summary('1', '学生'), summary('2', 'まなぶ'), summary('3', '大学'), summary('4', '学校')].map(entry => [entry.id, entry]));
    const lengths = new Map<KanjiOrderId, number>([['kklc', 2300], ['rtk', 3000]]);

    it("shows the kanji's meanings and readings, a kun reading's okurigana in parentheses", () => {
        expect(kanjiLevelRow(kanji(), [], summaries, lengths)).toMatchObject({ character: '学', meanings: ['study', 'learning', 'science'], on: ['ガク'], kun: ['まな(ぶ)'] });
    });

    it('names its most frequent words written with it, passing over one whose headword is kana', () => {
        const row = kanjiLevelRow(kanji(), ['1', '2', '3', '4', 'missing'], summaries, lengths);
        expect(row.words.map(word => word.id)).toEqual(['1', '3']);
        expect(row.words).toHaveLength(KANJI_ROW_WORDS);
        expect(kanjiLevelRow(kanji(), ['missing', '2'], summaries, lengths).words).toEqual([]);
    });

    it('gives its step in KKLC and RTK with the range page that holds it, and no other book', () => {
        const row = kanjiLevelRow(kanji({ steps: { rtk: 1234, henshall: 5, kklc: 99, jlpt: 5 } }), [], summaries, lengths);
        expect(row.books).toEqual([
            { order: 'kklc', label: 'KKLC', position: 99, range: { first: 1, last: 100 } },
            { order: 'rtk', label: 'RTK', position: 1234, range: { first: 1201, last: 1300 } },
        ]);
    });

    it('leaves out a book that does not teach the kanji', () => {
        expect(kanjiLevelRow(kanji({ steps: { rtk: 7 } }), [], summaries, lengths).books.map(book => book.order)).toEqual(['rtk']);
    });
});
