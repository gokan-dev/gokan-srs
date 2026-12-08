import { describe, expect, it } from 'vitest';
import { hasKanji, isKanaOnly, kanjiRunCount, kanjiSkeleton } from './kanji.utils';

describe('kanji.utils', () => {
    it('detects kanji, including the iteration mark', () => {
        expect(hasKanji('食べる')).toBe(true);
        expect(hasKanji('々')).toBe(true);
        expect(hasKanji('たべる')).toBe(false);
    });

    it('counts the runs of kanji in a text, an iteration mark within its run', () => {
        expect(kanjiRunCount('日本の首都')).toBe(2);
        expect(kanjiRunCount('日々の生活')).toBe(2);
        expect(kanjiRunCount('ひらがな')).toBe(0);
    });

    it('keeps only the kanji of a form, in order', () => {
        expect(kanjiSkeleton('食べさせる')).toBe('食');
        expect(kanjiSkeleton('日々')).toBe('日々');
        expect(kanjiSkeleton('かな')).toBe('');
    });

    it('recognises a string made only of kana', () => {
        expect(isKanaOnly('たべる')).toBe(true);
        expect(isKanaOnly('テレビ')).toBe(true);
        expect(isKanaOnly('食べる')).toBe(false);
        expect(isKanaOnly('')).toBe(false);
    });
});
