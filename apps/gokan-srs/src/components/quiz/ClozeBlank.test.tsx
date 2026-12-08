import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ClozeBlank } from './ClozeBlank';

/** A blank asking a form of する, asked or answered (feedback shown, or the answer revealed). */
function blankOf({ feedbackShown = false, hintLevel = 0 } = {}): string {
    return renderToStaticMarkup(
        <ClozeBlank
            value=""
            onChange={() => undefined}
            convertsRomaji
            borderClass="border-divider"
            feedbackShown={feedbackShown}
            hintLevel={hintLevel}
            onHint={() => undefined}
            gloss=""
            given="する"
        />,
    );
}

const inputOf = (html: string) => /<input[^>]*>/.exec(html)?.[0] ?? '';

describe('ClozeBlank with a given word (issue 279)', () => {
    it('starts from the given word, drawn in a Japanese face', () => {
        const input = inputOf(blankOf());
        expect(input).toContain('placeholder="する"');
        expect(input).toContain('placeholder:font-gothic');
        expect(input).not.toContain('placeholder:font-sans');
    });

    it('drops the placeholder once answered or revealed, so the blank never reads as holding the given word', () => {
        expect(inputOf(blankOf({ feedbackShown: true }))).not.toContain('placeholder=');
        expect(inputOf(blankOf({ hintLevel: 2 }))).not.toContain('placeholder=');
    });

    it('carries only the given word and the arrow over the blank, never the form\'s name', () => {
        const label = /<span data-given[^>]*>([\s\S]*?)<\/svg><\/span>/.exec(blankOf())?.[1] ?? '';
        expect(label).toContain('lucide-arrow-down');
        expect(label.replace(/<[^>]*>/g, '')).toBe('する');
    });
});
