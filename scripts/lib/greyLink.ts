/**
 * A link drawn in grey (rc.26 review): docs/DESIGN_SYSTEM.md section 2 never uses `secondary` or
 * `tertiary` for a link or anything clickable, since grey reads as metadata. A `<Link`, `<NavLink`
 * or `<a` whose own className holds `text-secondary` or `text-tertiary` (not a variant such as
 * `hover:text-secondary`) is refused. The opening tag is matched across an arrow function's `=>`, as
 * handDrillLink.ts does; a class held in a variable is not seen.
 */
const LINK_TAG = /<(?:Link|NavLink|a)\b(?:[^>=]|=>?)*>/g;
const GREY_TEXT = /(?<![\w:-])text-(?:secondary|tertiary)(?![\w-])/;
const CLASS_NAME = /\bclassName=(?:"([^"]*)"|\{`([^`]*)`\}|\{"([^"]*)"\})/;

/** The 1-based lines of a source's links drawn in grey. */
export function greyLinkLines(text: string): number[] {
    return [...text.matchAll(LINK_TAG)].flatMap(m => {
        const classes = CLASS_NAME.exec(m[0]);
        const value = classes ? classes[1] ?? classes[2] ?? classes[3] ?? '' : '';
        return GREY_TEXT.test(value) ? [text.slice(0, m.index).split('\n').length] : [];
    });
}
