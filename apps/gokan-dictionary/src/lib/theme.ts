// The dictionary's theme choice (#331): light or dark, kept in localStorage, applied to <html> as
// data-theme before the stylesheet paints. A first visit, and a reader whose choice is the system's
// own theme, stores nothing and follows the system (prefers-color-scheme): there is no third state
// to pick. The stylesheet reads data-theme (_tokens.scss, dark-theme); the header's button
// (pages/ThemeToggle.svelte) is wired by the page-wide script (client/search.ts).

export type Theme = 'light' | 'dark';

/** The dictionary's own key, beside the furigana toggle's. */
export const THEME_KEY = 'gokan-dictionary:theme';

/** A stored value as a theme: anything else (nothing stored, a value from an older build) is no choice. */
export function themeOf(value: string | null | undefined): Theme | null {
    return value === 'light' || value === 'dark' ? value : null;
}

/**
 * What a click on the button does: the theme shown becomes the other one, stored as the reader's
 * choice, unless it is the system's own theme, when the stored choice is cleared instead (`stored`
 * null), so the page follows the system again with nothing left over.
 */
export function switchTheme(shown: Theme, system: Theme): { theme: Theme; stored: Theme | null } {
    const theme: Theme = shown === 'dark' ? 'light' : 'dark';
    return { theme, stored: theme === system ? null : theme };
}

/**
 * The head's line that applies the stored choice before the stylesheet paints, on `root` (the
 * script's name for <html>): data-theme from storage, nothing when no choice is stored. The key
 * holds only what the button writes, and the stylesheet reads only "light" and "dark", so the line
 * does not check the value: it is on every page, the heaviest kanji page at its budget. Storage may
 * be blocked (a private window, a policy): the page then follows the system.
 */
export function storedThemeLine(root: string): string {
    return `try{var t=localStorage.getItem('${THEME_KEY}');if(t)${root}.dataset.theme=t}catch(e){}`;
}

/**
 * The stored choice applied to a page already shown: data-theme from `stored`, removed when no
 * choice is stored. The rule of storedThemeLine, for a page the back/forward cache restores with
 * the data-theme it had when the reader left it (a switch on a later page changed the choice since).
 */
export function applyStoredTheme(root: { dataset: Record<string, string | undefined> }, stored: string | null): void {
    const theme = themeOf(stored);
    if (theme) root.dataset.theme = theme;
    else delete root.dataset.theme;
}
