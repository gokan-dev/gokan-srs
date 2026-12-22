import { CONSTANTS } from '../commons/constants';

/**
 * What the shell does before its first paint, while the app's bundle is still loading. The app
 * applies the theme only once it runs (ThemeContext), and `/`'s own file (home.html, issue #351)
 * draws the welcome hero's <h1> for crawlers: without this, a learner on a dark theme saw the page
 * light first, and a learner who has finished setup saw the welcome heading before their dashboard
 * replaced it (review of 1.84.0-rc.16).
 */

/** On a public page's static frame that a set-up learner never sees rendered (`/`'s welcome hero). */
export const STATIC_FRAME_ATTRIBUTE = 'data-static-frame';

/** On <html> when this device has stored progress: a learner past setup, as far as a synchronous read can tell. */
export const RETURNING_LEARNER_CLASS = 'returning-learner';

const { themeStorageKey, progressInIndexedDbKey, progressStorageKey } = CONSTANTS.storage;

/**
 * The keys that mark a learner who has stored progress: IndexedDB's marker, and progress itself in
 * localStorage where IndexedDB is unavailable. Not the settings key: QuizProvider saves the
 * default settings on a first visit, before setup.
 */
export const PROGRESS_KEYS: readonly string[] = [progressInIndexedDbKey, progressStorageKey];

/**
 * The shell's inline script, first in <head>: the theme class ThemeContext will set (the stored
 * choice, or the system's for `system` or none), and RETURNING_LEARNER_CLASS when progress is
 * stored. Each storage read is guarded: a blocked localStorage throws, and the page still paints
 * in the system's theme. Read here rather than through StorageService, which loads with the
 * bundle this runs before.
 */
export function prePaintScript(): string {
    const read = `function g(k){try{return localStorage.getItem(k)}catch(e){return null}}`;
    const theme = `var t=g(${JSON.stringify(themeStorageKey)});d.classList.add(t==='dark'||t==='light'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');`;
    const learner = `if(${PROGRESS_KEYS.map(key => `g(${JSON.stringify(key)})!==null`).join('||')})d.classList.add('${RETURNING_LEARNER_CLASS}');`;
    return `(function(){${read}var d=document.documentElement;${theme}${learner}})()`;
}

/** The rule that hides, for a returning learner, the static frame they would never see rendered. */
export const PRE_PAINT_STYLE = `.${RETURNING_LEARNER_CLASS} [${STATIC_FRAME_ATTRIBUTE}]{display:none}`;
