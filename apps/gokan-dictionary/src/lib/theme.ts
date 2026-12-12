// The dictionary's theme choice (#331): light or dark, kept in localStorage, applied to <html> as
// data-theme before the stylesheet paints. A first visit, and a reader whose choice is the system's
// own theme, stores nothing and follows the system (prefers-color-scheme): there is no third state
// to pick. The stylesheet reads data-theme (_tokens.scss, dark-theme); the header's button
// (pages/ThemeToggle.svelte) is wired by the page-wide script (client/search.ts).

export type Theme = 'light' | 'dark';

/** The dictionary's own key, beside the furigana toggle's. */
export const THEME_KEY = 'gokan-dictionary:theme';

/**
 * The pre-paint class the head's inline line sets on <html> (as the player's `playable`): the theme
 * button shows only under it, so a page without scripts shows no button that does nothing.
 */
export const THEME_PRE_PAINT_CLASS = 'themeable';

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
 * script's name for <html>): data-theme from storage, nothing when no choice is stored. Storage may
 * be blocked (a private window, a policy): the page then follows the system.
 */
export function storedThemeLine(root: string): string {
    return `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')${root}.dataset.theme=t}catch(e){}`;
}
