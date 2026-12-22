import type { GrammarPoint } from './grammar';
import type { HighlightRange } from './interactiveSentence';

/**
 * How a grammar point is headed in a lesson (issue #361): a point with a `name` ("Potential
 * form") has it as its title and its pattern under it; any other point has its pattern alone.
 * The English title of a named point carries both ("Potential form: Verb える／られる", the
 * dataset's `NAMED_TITLE`), so the pattern is the title past the name.
 */
export function grammarHeading(point: Pick<GrammarPoint, 'title' | 'name'>): { title: string; pattern?: string } {
    const prefix = point.name ? `${point.name}: ` : undefined;
    if (!prefix || !point.title.startsWith(prefix)) return { title: point.title };
    return { title: point.name ?? point.title, pattern: point.title.slice(prefix.length) };
}

/**
 * A construction's plain formation, one line per way to form it: the dataset writes them as one
 * string, joined by ", " or " / " ("Verb (casual form) + かどうか, Noun + かどうか"). A separator
 * inside parentheses is the text's own ("(reason/potential negative, etc.)") and never splits.
 */
export function plainFormationLines(text: string): string[] {
    const lines: string[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '(' || c === '（') depth++;
        else if ((c === ')' || c === '）') && depth > 0) depth--;
        else if (depth === 0 && (text.startsWith(', ', i) || text.startsWith(' / ', i))) {
            lines.push(text.slice(start, i));
            start = i + (c === ',' ? 2 : 3);
        }
    }
    lines.push(text.slice(start));
    return lines.map(line => line.trim()).filter(line => line.length > 0);
}

/**
 * Every place `target` occurs in `text`, not overlapping: a reference card's `choose` row
 * highlights each (both うと of 行こうと行くまいと).
 */
export function targetRanges(text: string, target: string): HighlightRange[] {
    const ranges: HighlightRange[] = [];
    if (!target) return ranges;
    for (let at = text.indexOf(target); at >= 0; at = text.indexOf(target, at + target.length)) {
        ranges.push({ start: at, length: target.length });
    }
    return ranges;
}
