import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ClozeBlank } from './ClozeBlank';

/** A blank asking a form of する, asked or answered (feedback shown, or the answer revealed). */
function blankOf({ feedbackShown = false, hintLevel = 0, value = '' } = {}): string {
    return renderToStaticMarkup(
        <ClozeBlank
            value={value}
            onChange={() => undefined}
            convertsRomaji
            borderClass="border-divider"
            feedbackShown={feedbackShown}
            hintLevel={hintLevel}
            onHint={() => undefined}
            gloss=""
            given="する"
            reveal={<span data-reveal>させられる</span>}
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
        expect(inputOf(blankOf({ feedbackShown: true, value: 'させる' }))).not.toContain('placeholder=');
        expect(inputOf(blankOf({ hintLevel: 2, value: 'させられる' }))).not.toContain('placeholder=');
    });

    it('once answered empty, leaves only the revealed form inline: no given word, no empty field', () => {
        const html = blankOf({ feedbackShown: true });
        expect(html).not.toContain('data-given');
        expect(html).not.toContain('<input');
        expect(html).toContain('data-reveal');
    });

    it('once answered wrong, keeps the typed answer and the reveal, without the given word over them', () => {
        const html = blankOf({ feedbackShown: true, value: 'させる' });
        expect(html).not.toContain('data-given');
        expect(inputOf(html)).toContain('value="させる"');
        expect(html).toContain('data-reveal');
    });

    it('carries only the given word and the arrow over the blank, never the form\'s name', () => {
        const label = /<span data-given[^>]*>([\s\S]*?)<\/svg><\/span>/.exec(blankOf())?.[1] ?? '';
        expect(label).toContain('lucide-arrow-down');
        expect(label.replace(/<[^>]*>/g, '')).toBe('する');
    });

    it('centres the given word over the field alone, out of flow, so the "?" never shifts it', () => {
        const html = blankOf();
        const wrapper = /<span class="relative inline-flex"><span data-given[^>]*class="([^"]*)"[\s\S]*?<\/svg><\/span><input/.exec(html);
        expect(wrapper).not.toBeNull();
        expect(wrapper?.[1]).toContain('absolute');
        expect(wrapper?.[1]).toContain('left-1/2');
    });

    it('once answered wrong, keeps the right form on the sentence\'s baseline, as the last row of an inline-block', () => {
        const html = blankOf({ feedbackShown: true, value: 'させる' });
        const box = /<span data-answered-given="[^"]*" class="([^"]*)">/.exec(html)?.[1] ?? '';
        expect(box).toContain('inline-block');
        expect(box).toContain('align-baseline');
        expect(html).toMatch(/<span class="block mt-1"><span data-reveal/);
    });
});
