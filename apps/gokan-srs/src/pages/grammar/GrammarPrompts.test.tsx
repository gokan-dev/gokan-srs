// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { GrammarConjugationPrompt } from '../../context/quiz/grammarReducer';
import { ConjugationPrompt, SentenceCue } from './GrammarPrompts';

describe('the sentence cue', () => {
    it('sets its instruction and the form\'s name, both English, in font-sans', () => {
        const html = renderToStaticMarkup(<SentenceCue instruction="Translate into Japanese" form="causative-passive" english="She dazzles everybody." />);
        const line = /<p class="([^"]*)">Translate into Japanese/.exec(html)?.[1] ?? '';
        expect(line).toContain('font-sans');
        expect(line).not.toContain('font-gothic');
    });
});

describe('the conjugation prompt', () => {
    // A base-form drill's card: 切る, a godan verb that looks ichidan, its class kept for after the answer.
    const prompt: GrammarConjugationPrompt = { lemma: '切る', lemmaReading: 'きる', formLabel: 'polite', wordClass: 'godan', looksIchidan: true, classHidden: true, target: '切ります', targetReading: 'きります' };
    const wordClassLine = (answered: boolean) => {
        const host = document.createElement('div');
        host.innerHTML = renderToStaticMarkup(<MemoryRouter><ConjugationPrompt prompt={prompt} answered={answered} /></MemoryRouter>);
        return host.querySelector('[data-word-class]');
    };

    it('keeps the word-class line\'s height before the answer, invisible and naming no class, so nothing moves on answering', () => {
        const before = wordClassLine(false);
        expect(before?.className).toContain('invisible');
        expect(before?.textContent).toBe('Verb');
        const after = wordClassLine(true);
        expect(after?.className).not.toContain('invisible');
        expect(after?.textContent).toContain('looks ichidan');
    });
});
