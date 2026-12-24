const MARKUP_TEXT = />([^<>{}\n]*)</g;
/** Markup text after an element's closing tag that runs on to the next line, ended as a sentence is. */
const MARKUP_TAIL = /<\/[\w.]+>([^<>{}\n]*[.?!])\s*$/;

/**
 * The markup text on one line of a .tsx or .svelte file, the copy a learner reads between tags: a
 * run between two tags, a sentence after a closing tag that runs on ("…</span> card: = and ≈ are
 * accepted."), and a line of text on its own between an element's tags. Any other file has none.
 * The copy rules (no-semicolon-copy, one-word-class-label) read it here, so they read the same text.
 */
export function markupTextsOn(line: string, file: string): string[] {
    if (!file.endsWith('.tsx') && !file.endsWith('.svelte')) return [];
    const texts = [...line.matchAll(MARKUP_TEXT)].map(m => m[1] ?? '').filter(t => !/[=(]/.test(t) && !/^\s*[;,]/.test(t));
    // Its "=" is copy, not code: the run ends as a sentence does.
    const tail = MARKUP_TAIL.exec(line);
    if (tail?.[1] !== undefined) texts.push(tail[1]);
    const bare = line.trim();
    if (/^\p{L}/u.test(bare) && !/[=(){}<>]|[;,{]$/.test(bare)) texts.push(bare);
    return texts;
}
