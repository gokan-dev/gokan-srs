import { describe, expect, it } from 'vitest';
import { ENGLISH_TEXT, leadingTextOf } from './leadingText';

/** The leading text of a snippet's first element, as english-face reads it. */
const leading = (snippet: string) => leadingTextOf(snippet, snippet.indexOf('>') + 1);

describe('leadingTextOf', () => {
    it('reads the static text before the first child element', () => {
        expect(leading('<p className="x">Show answer<span>a</span></p>')).toBe('Show answer');
    });

    it('reads the single-quoted literals inside braces', () => {
        expect(leading("<p>{done ? 'Show answer' : 'Hide'}</p>")).toBe('Show answerHide');
    });

    it('reads the double-quoted literals inside braces', () => {
        expect(leading('<p>{done ? "Show answer" : "Hide"}</p>')).toBe('Show answerHide');
    });

    it('keeps the text around an expression', () => {
        expect(leading('<p>{a} of {b} distinct words known</p>').trim()).toBe('of  distinct words known');
    });
});

describe('ENGLISH_TEXT', () => {
    it('accepts English with its typographic marks and refuses Japanese', () => {
        expect(ENGLISH_TEXT.test('Translate into Japanese · causative')).toBe(true);
        expect(ENGLISH_TEXT.test('飲む')).toBe(false);
    });
});
