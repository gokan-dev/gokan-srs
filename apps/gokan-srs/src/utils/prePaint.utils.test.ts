// @vitest-environment happy-dom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { CONSTANTS } from '../commons/constants';
import { PRE_PAINT_STYLE, PROGRESS_KEYS, RETURNING_LEARNER_CLASS, STATIC_FRAME_ATTRIBUTE, prePaintScript } from './prePaint.utils';

const { themeStorageKey, progressInIndexedDbKey, progressStorageKey, settingsStorageKey } = CONSTANTS.storage;

/**
 * Runs the shell's pre-paint script on the test document, with storage holding `stored`
 * ('blocked': every read throws) and a system theme, and returns the classes it put on <html>.
 */
function runPrePaint(stored: Record<string, string> | 'blocked', systemDark = false): string[] {
    document.documentElement.className = '';
    localStorage.clear();
    if (stored === 'blocked') {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    } else {
        for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, value);
    }
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: systemDark && query === '(prefers-color-scheme: dark)' }));
    // Indirect eval: run as the browser runs the inline script, in the global scope.
    const evaluate = globalThis.eval;
    evaluate(prePaintScript());
    return [...document.documentElement.classList];
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('prePaintScript', () => {
    it('sets the theme class ThemeContext will set: the stored choice, else the system\'s', () => {
        expect(runPrePaint({ [themeStorageKey]: 'dark' })).toEqual(['dark']);
        expect(runPrePaint({ [themeStorageKey]: 'light' }, true)).toEqual(['light']);
        expect(runPrePaint({ [themeStorageKey]: 'system' }, true)).toEqual(['dark']);
        expect(runPrePaint({}, true)).toEqual(['dark']);
        expect(runPrePaint({})).toEqual(['light']);
    });

    it('marks a learner with stored progress, in IndexedDB or in localStorage', () => {
        expect(PROGRESS_KEYS).toEqual([progressInIndexedDbKey, progressStorageKey]);
        expect(runPrePaint({ [progressInIndexedDbKey]: '1' })).toContain(RETURNING_LEARNER_CLASS);
        expect(runPrePaint({ [progressStorageKey]: '{}' })).toContain(RETURNING_LEARNER_CLASS);
    });

    // QuizProvider saves the default settings on a first visit, before setup.
    it('does not mark a visitor who has only settings stored', () => {
        expect(runPrePaint({ [settingsStorageKey]: '{}' })).toEqual(['light']);
    });

    it('still paints in the system\'s theme when storage is blocked', () => {
        expect(runPrePaint('blocked', true)).toEqual(['dark']);
    });
});

describe('PRE_PAINT_STYLE', () => {
    it('hides the marked static frame only for a returning learner', () => {
        expect(PRE_PAINT_STYLE).toBe(`.${RETURNING_LEARNER_CLASS} [${STATIC_FRAME_ATTRIBUTE}]{display:none}`);
    });
});
