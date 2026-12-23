import type { GrammarExampleWord, GrammarPoint } from './grammar';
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

/**
 * A sentence's words cut wherever a highlight starts or ends inside one, so the highlight covers
 * the point and nothing more: a highlight over part of a word marks the whole word
 * (segmentInteractiveSentence keeps a linked word whole), and 書いてください is one word, of which
 * てください is the point. The first piece keeps the word's link, its reading cut to its own
 * (かい for 書い, the reading less the kana cut off, when it ends with them, else none); the
 * pieces cut off are plain text.
 */
export function wordsSplitAt(words: readonly GrammarExampleWord[], ranges: readonly HighlightRange[]): GrammarExampleWord[] {
    const cuts = new Set(ranges.flatMap(r => [r.start, r.start + r.length]));
    const out: GrammarExampleWord[] = [];
    let start = 0;
    for (const word of words) {
        const end = start + word.surface.length;
        const inside = [...cuts].filter(c => c > start && c < end).sort((a, b) => a - b);
        if (inside.length === 0 || !word.vocabId) {
            out.push(...(inside.length === 0 ? [word] : piecesOf(word.surface, start, inside).map(surface => ({ surface, vocabId: null }))));
            start = end;
            continue;
        }
        const [head, ...rest] = piecesOf(word.surface, start, inside);
        const tail = rest.join('');
        const reading = word.reading?.endsWith(tail) ? word.reading.slice(0, word.reading.length - tail.length) : undefined;
        out.push({ surface: head, vocabId: word.vocabId, ...(reading ? { reading } : {}), ...(word.baseForm ? { baseForm: word.baseForm } : {}) });
        out.push(...rest.map(surface => ({ surface, vocabId: null })));
        start = end;
    }
    return out;
}

function piecesOf(surface: string, start: number, cuts: readonly number[]): string[] {
    const bounds = [0, ...cuts.map(c => c - start), surface.length];
    return bounds.slice(1).map((b, i) => surface.slice(bounds[i], b));
}
