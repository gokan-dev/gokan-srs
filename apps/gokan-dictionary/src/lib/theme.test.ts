import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from 'sass';
import { describe, expect, it } from 'vitest';
import { applyStoredTheme, storedThemeLine, switchTheme, THEME_KEY, themeOf } from './theme';

describe('switchTheme', () => {
    it('stores the other theme when it is not the system\'s', () => {
        expect(switchTheme('light', 'light')).toEqual({ theme: 'dark', stored: 'dark' });
        expect(switchTheme('dark', 'dark')).toEqual({ theme: 'light', stored: 'light' });
    });

    it('clears the stored choice when the theme it switches to is the system\'s: nothing is left over', () => {
        expect(switchTheme('dark', 'light')).toEqual({ theme: 'light', stored: null });
        expect(switchTheme('light', 'dark')).toEqual({ theme: 'dark', stored: null });
    });
});

describe('themeOf', () => {
    it('reads light and dark, and anything else as no choice', () => {
        expect(themeOf('light')).toBe('light');
        expect(themeOf('dark')).toBe('dark');
        expect(themeOf(null)).toBeNull();
        expect(themeOf(undefined)).toBeNull();
        expect(themeOf('system')).toBeNull();
    });
});

describe('applyStoredTheme', () => {
    it('applies the stored choice to a page that showed the other theme, and removes it when none is stored', () => {
        const root: { dataset: Record<string, string | undefined> } = { dataset: { theme: 'light' } };
        applyStoredTheme(root, 'dark');
        expect(root.dataset.theme).toBe('dark');
        applyStoredTheme(root, 'light');
        expect(root.dataset.theme).toBe('light');
        applyStoredTheme(root, null);
        expect('theme' in root.dataset).toBe(false);
        root.dataset.theme = 'dark';
        applyStoredTheme(root, 'system');
        expect('theme' in root.dataset).toBe(false);
    });
});

describe('storedThemeLine', () => {
    it('reads the dictionary\'s own key, beside the furigana toggle\'s, and sets data-theme on the root it is given', () => {
        expect(THEME_KEY).toBe('gokan-dictionary:theme');
        expect(storedThemeLine('d')).toContain(`localStorage.getItem('${THEME_KEY}')`);
        expect(storedThemeLine('d')).toContain('d.dataset.theme=t');
    });
});

/** Where the dark theme applies: the system's scheme unless the reader chose light, and the reader's choice (as Sass writes them, unquoted). */
const SYSTEM_DARK = ':root:not([data-theme=light])';
const CHOSEN_DARK = ':root[data-theme=dark]';

/** Every rule of a compiled stylesheet: its selector, its declarations and the @media it is in, if any. */
function rulesOf(css: string): { selector: string; body: string; media: string }[] {
    const rules: { selector: string; body: string; media: string }[] = [];
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const before = css.slice(0, match.index);
        const wrapping = [...before.matchAll(/@media[^{]*\{/g)].filter(at => {
            const after = before.slice((at.index ?? 0) + at[0].length);
            return (after.match(/\{/g) ?? []).length <= (after.match(/\}/g) ?? []).length;
        });
        rules.push({ selector: match[1].trim(), body: match[2].replace(/\s+/g, ' ').trim(), media: wrapping.at(-1)?.[0] ?? '' });
    }
    return rules;
}

const STYLES = join(import.meta.dirname, '../styles');
const SHEETS = [
    ...readdirSync(STYLES).filter(name => name.endsWith('.scss') && !name.startsWith('_')),
    ...readdirSync(join(STYLES, 'pages')).filter(name => name.endsWith('.scss') && !name.startsWith('_')).map(name => `pages/${name}`),
];

describe('the compiled stylesheets\' dark theme (#331)', () => {
    const app = compile(join(STYLES, 'app.scss')).css;

    it('holds the dark colours under the system\'s scheme and under the reader\'s choice, the same block from one source', () => {
        const rules = rulesOf(app);
        const system = rules.find(rule => rule.selector === SYSTEM_DARK);
        const chosen = rules.find(rule => rule.selector === CHOSEN_DARK);
        expect(system?.body).toContain('--background:');
        expect(system?.body).toContain('color-scheme: dark');
        expect(chosen?.body).toBe(system?.body);
        expect(system?.media).toMatch(/@media screen and \(prefers-color-scheme: dark\)/);
        expect(chosen?.media).toMatch(/@media screen\s*\{/);
    });

    it('keeps the light theme\'s color-scheme on :root, so a reader\'s light choice on a dark system has light controls', () => {
        expect(rulesOf(app).find(rule => rule.selector === ':root')?.body).toContain('color-scheme: light');
    });

    it.each(SHEETS)('%s: every dark rule under one selector has its twin under the other, and none follows the system alone', sheet => {
        const rules = rulesOf(compile(join(STYLES, sheet)).css);
        const under = (prefix: string) => rules.filter(rule => rule.selector.startsWith(prefix)).map(rule => `${rule.selector.slice(prefix.length)} { ${rule.body} }`);
        expect(under(CHOSEN_DARK)).toEqual(under(SYSTEM_DARK));
        // A rule written straight under prefers-color-scheme would ignore the reader's choice.
        const bare = rules.filter(rule => /prefers-color-scheme/.test(rule.media) && !rule.selector.startsWith(SYSTEM_DARK));
        expect(bare.map(rule => rule.selector)).toEqual([]);
    });
});
