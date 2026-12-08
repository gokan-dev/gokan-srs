/** Text that reads as English: printable ASCII and the typographic marks English copy uses (·, …, curly quotes). */
export const ENGLISH_TEXT = /^[\x20-\x7e\s·…‘’“”]*$/;

/**
 * The text an opening tag's element starts with, up to its first child element or its close:
 * the static text outside braces, and the string literals inside them, single- or double-quoted
 * (`{a ? 'Play' : "Stop"}`). A brace left open before the next tag (`{cond && (<span>...`) ends it.
 */
export function leadingTextOf(text: string, tagEnd: number): string {
    const next = text.indexOf('<', tagEnd);
    const content = text.slice(tagEnd, next < 0 ? text.length : next);
    const parts: string[] = [];
    let depth = 0;
    let expression = '';
    for (const c of content) {
        if (c === '{') {
            depth++;
            continue;
        }
        if (c === '}') {
            depth--;
            if (depth === 0) {
                for (const m of expression.matchAll(/'([^']*)'|"([^"]*)"/g)) parts.push(m[1] ?? m[2] ?? '');
                expression = '';
            }
            continue;
        }
        if (depth === 0) parts.push(c);
        else expression += c;
    }
    return parts.join('');
}
