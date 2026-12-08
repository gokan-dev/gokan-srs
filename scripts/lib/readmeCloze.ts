/**
 * The README's grammar GIF (scripts/readme-screenshots.ts) answers real cards: it reads a card's
 * fixed text and blanks from the page, finds the example the card was built from (by its English
 * cue), and types what each blank holds. This is the "what each blank holds" part.
 */
import type { GrammarExample } from '@gokan/dataset-schema';

/**
 * A card's blanks in `example`, each as the words it holds, or null when the card's fixed runs
 * (`parts`, a blank as null) are not the example's. Blanks hold whole words. Side by side blanks
 * split where the example's kind of word changes (its grammar pattern's, its host's, any other),
 * as the card blanks them.
 */
export function alignCloze(example: Pick<GrammarExample, 'words' | 'patternWordIndices' | 'host'>, parts: readonly (string | null)[]): string[][] | null {
    const surfaces = example.words.map(word => word.surface);
    const pattern = new Set(example.patternWordIndices);
    const host = new Set(example.host?.wordIndices ?? []);
    const kind = (index: number): string => (pattern.has(index) ? 'pattern' : host.has(index) ? 'host' : 'other');

    // The card as runs: fixed text, or a number of blanks side by side.
    const runs: (string | number)[] = [];
    for (const part of parts) {
        const last = runs[runs.length - 1];
        if (part !== null) runs.push(part);
        else if (typeof last === 'number') runs[runs.length - 1] = last + 1;
        else runs.push(1);
    }

    const split = (from: number, to: number, count: number): string[][] => {
        // The count - 1 cuts, where the kind of word changes first, then the earliest.
        const cuts = Array.from({ length: to - from - 1 }, (_, i) => from + i + 1)
            .sort((a, b) => Number(kind(a - 1) === kind(a)) - Number(kind(b - 1) === kind(b)) || a - b)
            .slice(0, count - 1)
            .sort((a, b) => a - b);
        const edges = [from, ...cuts, to];
        return edges.slice(1).map((end, i) => surfaces.slice(edges[i], end));
    };

    const align = (run: number, word: number): string[][] | null => {
        if (run === runs.length) return word === surfaces.length ? [] : null;
        const current = runs[run];
        if (typeof current === 'string') {
            let text = '';
            let end = word;
            while (end < surfaces.length && text.length < current.length) text += surfaces[end++];
            return text === current ? align(run + 1, end) : null;
        }
        for (let end = word + current; end <= surfaces.length; end++) {
            const rest = align(run + 1, end);
            if (rest) return [...split(word, end, current), ...rest];
        }
        return null;
    };
    return align(0, 0);
}
