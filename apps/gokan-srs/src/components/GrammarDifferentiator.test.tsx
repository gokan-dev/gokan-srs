// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GrammarPoint } from '@gokan/dataset-schema';
import { grammarPoint } from '../test/fixtures';
import { GrammarDifferentiator } from './GrammarDifferentiator';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const loadGrammarPoints = vi.fn<(ids: string[]) => Promise<GrammarPoint[]>>();
vi.mock('../services/grammar.service', () => ({
    GrammarService: { loadGrammarPoints: (ids: string[]) => loadGrammarPoints(ids) },
}));

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); loadGrammarPoints.mockReset(); });

const family = (relatedPoints: string[]): GrammarPoint['family'] =>
    ({ id: 'ability', name: 'Ability', relatedPoints, axis: 'register' });

describe('GrammarDifferentiator, register ladder', () => {
    it('keeps "this one" on one line beside a long title, the title taking the wrap', async () => {
        const point = grammarPoint({
            id: 'n4-906',
            title: 'Potential form: Verb える／られる',
            formalityLevel: 'neutral',
            family: family(['n4-001']),
        });
        const sibling = grammarPoint({
            id: 'n4-001', title: 'ことができる', formalityLevel: 'formal', family: family(['n4-906']),
        });
        loadGrammarPoints.mockResolvedValue([sibling]);
        await act(async () => {
            root.render(<GrammarDifferentiator point={point} knownIds={new Set()} />);
            await Promise.resolve();
        });

        const marker = [...container.querySelectorAll('span')].find(span => span.textContent === 'this one');
        expect(marker?.classList.contains('whitespace-nowrap')).toBe(true);
        expect(marker?.classList.contains('shrink-0')).toBe(true);
        const title = [...container.querySelectorAll('span')].find(span => span.textContent === point.title);
        expect(title?.classList.contains('min-w-0')).toBe(true);
    });

    it('keeps "already learned" on one line beside a known sibling\'s long title', async () => {
        const point = grammarPoint({
            id: 'n4-001', title: 'ことができる', formalityLevel: 'formal', family: family(['n4-906']),
        });
        const sibling = grammarPoint({
            id: 'n4-906',
            title: 'Potential form: Verb える／られる',
            formalityLevel: 'neutral',
            family: family(['n4-001']),
        });
        loadGrammarPoints.mockResolvedValue([sibling]);
        await act(async () => {
            root.render(<GrammarDifferentiator point={point} knownIds={new Set(['n4-906'])} />);
            await Promise.resolve();
        });

        const label = [...container.querySelectorAll('span')].find(span => span.textContent === 'already learned');
        expect(label?.classList.contains('whitespace-nowrap')).toBe(true);
        expect(label?.classList.contains('shrink-0')).toBe(true);
    });
});
