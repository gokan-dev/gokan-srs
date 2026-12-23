import { describe, expect, it } from 'vitest';
import { markupTextsOn } from './markupText';

describe('markupTextsOn', () => {
    it('reads the text between tags', () => {
        expect(markupTextsOn('<p>It is godan</p>', 'a.tsx')).toEqual(['It is godan']);
    });

    it('reads a sentence that runs on after a closing tag, and a bare text line', () => {
        expect(markupTextsOn('<span>x</span> card: = and ≈ are accepted.', 'a.tsx')).toContain(' card: = and ≈ are accepted.');
        expect(markupTextsOn('        Verbs like this are godan', 'a.svelte')).toEqual(['Verbs like this are godan']);
    });

    it('reads no code as text, and nothing outside markup files', () => {
        expect(markupTextsOn('<code>width = 4 (px)</code>', 'a.tsx')).toEqual([]);
        expect(markupTextsOn('<Row onClick={() => go(1)}>', 'a.tsx')).toEqual([]);
        expect(markupTextsOn('<p>It is godan</p>', 'a.ts')).toEqual([]);
    });
});
