import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SentenceCue } from './GrammarPrompts';

describe('the sentence cue', () => {
    it('sets its instruction and the form\'s name, both English, in font-sans', () => {
        const html = renderToStaticMarkup(<SentenceCue instruction="Translate into Japanese" form="causative-passive" english="She dazzles everybody." />);
        const line = /<p class="([^"]*)">Translate into Japanese/.exec(html)?.[1] ?? '';
        expect(line).toContain('font-sans');
        expect(line).not.toContain('font-gothic');
    });
});
