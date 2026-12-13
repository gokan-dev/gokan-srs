/** A page sheet's rules (apps/gokan-dictionary/src/styles/pages/*.scss), read for check-conventions. */

export interface LeafRule {
    /** The rule's nesting path and declarations (`.kanji-rows > li { gap: 0 }`): two sheets with the same key repeat a rule. */
    key: string;
    /** The line its block opens on. */
    line: number;
    path: string[];
    declarations: string[];
}

/**
 * Each innermost rule of a sheet that declares something (an `@include` counts), keyed by its
 * nesting path (`.kanji-rows > li`, `@include wide .x`) and its declarations, with the line its
 * block opens on. Comments and `#{...}` interpolation are skipped, so a brace inside either opens
 * no block.
 */
export function leafRules(scss: string): LeafRule[] {
    const rules: LeafRule[] = [];
    const stack: { selector: string; line: number; hasChild: boolean; body: string }[] = [];
    let buffer = '';
    let line = 1;
    for (let i = 0; i < scss.length; i++) {
        const c = scss[i];
        if (c === '\n') line++;
        if (c === '/' && scss[i + 1] === '/') {
            const end = scss.indexOf('\n', i);
            i = (end === -1 ? scss.length : end) - 1;
            continue;
        }
        if (c === '/' && scss[i + 1] === '*') {
            const end = scss.indexOf('*/', i + 2);
            const stop = end === -1 ? scss.length : end + 2;
            line += scss.slice(i, stop).split('\n').length - 1;
            i = stop - 1;
            continue;
        }
        if (c === '#' && scss[i + 1] === '{') {
            const end = scss.indexOf('}', i);
            buffer += scss.slice(i, end + 1);
            i = end;
            continue;
        }
        if (c === '{') {
            const top = stack.at(-1);
            if (top) top.hasChild = true;
            const statements = buffer.split(';');
            const selector = (statements.pop() ?? '').trim().replace(/\s+/g, ' ');
            if (top) top.body += statements.join(';') + ';';
            stack.push({ selector, line, hasChild: false, body: '' });
            buffer = '';
        } else if (c === '}') {
            const block = stack.pop();
            if (!block) continue;
            block.body += buffer;
            buffer = '';
            const declarations = block.body.split(';').map(d => d.trim().replace(/\s+/g, ' ')).filter(Boolean);
            if (!block.hasChild && declarations.length > 0) {
                const path = [...stack.map(b => b.selector), block.selector];
                rules.push({ key: `${path.join(' ')} { ${declarations.join('; ')} }`, line: block.line, path, declarations });
            }
        } else {
            buffer += c;
        }
    }
    return rules;
}

/**
 * The shared components' own classes (pages/Tiles.svelte, Chip.svelte, Pager.svelte), their
 * modifiers (`.tiles--wide`) and the tile's parts included, styled in app.scss only. A page sheet
 * places one (its margin) but never restyles it: a page's own grid for `.tiles` (#327's home page)
 * forks the piece, and every other page keeps the bug it worked around.
 */
const SHARED_COMPONENT_CLASS = /\.(?:tiles|tile|chip|pager)(?:--[\w-]+|-(?:title|meta|blurb))?(?![\w-])/;

/** A declaration that only places a component: a margin. An `@include` may restyle it, so it is not one. */
const PLACEMENT = /^margin(?:-[\w-]+)?\s*:/;

/** Each rule of a page sheet that restyles a shared component's class, with what it sets beyond a margin. */
export function sharedComponentRestyles(scss: string): { line: number; shared: string; restyled: string[] }[] {
    const found: { line: number; shared: string; restyled: string[] }[] = [];
    for (const { path, declarations, line } of leafRules(scss)) {
        const shared = path.filter(selector => !selector.startsWith('@')).map(selector => SHARED_COMPONENT_CLASS.exec(selector)?.[0]).find(Boolean);
        const restyled = declarations.filter(d => !PLACEMENT.test(d));
        if (shared !== undefined && restyled.length > 0) found.push({ line, shared, restyled });
    }
    return found;
}
