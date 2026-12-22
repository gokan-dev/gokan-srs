// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GrammarPoint } from '@gokan/dataset-schema';
import { grammarPoint } from '../../test/fixtures';
import { GrammarSameMeaning } from './GrammarSameMeaning';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const loadGrammarPoints = vi.fn<(ids: readonly string[]) => Promise<GrammarPoint[]>>();
vi.mock('../../services/grammar.service', () => ({
    GrammarService: { loadGrammarPoints: (ids: readonly string[]) => loadGrammarPoints(ids) },
}));

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); loadGrammarPoints.mockReset(); });

const frame = (heading: string, content: ReactNode) => <section><h3>{heading}</h3>{content}</section>;

async function show(point: GrammarPoint) {
    await act(async () => {
        root.render(<MemoryRouter><GrammarSameMeaning point={point} frame={frame} /></MemoryRouter>);
        await Promise.resolve();
    });
}

const potential = grammarPoint({
    id: 'n4-906',
    name: 'Potential form',
    title: 'Potential form: Verb える／られる',
    formalityLevel: 'neutral',
    usageNote: 'The everyday way to say can.',
    family: { id: 'ability', name: 'Ability', relatedPoints: ['n5-059', 'n5-023'], sameMeaning: ['n5-059'], axis: 'register' },
});
const kotoGaDekiru = grammarPoint({ id: 'n5-059', title: 'Verb る こと ができる', formalityLevel: 'formal' });

describe('GrammarSameMeaning (issue 361)', () => {
    it('lists only the points with the same meaning, the current one in bold and unlinked, each with its pattern', async () => {
        loadGrammarPoints.mockResolvedValue([kotoGaDekiru]);
        await show(potential);
        expect(loadGrammarPoints).toHaveBeenCalledWith(['n5-059']);
        expect(container.querySelector('h3')?.textContent).toBe('Grammar points with the same meaning');
        const items = [...container.querySelectorAll('li')];
        expect(items).toHaveLength(2);
        const current = container.querySelector('[aria-current]');
        expect(current?.textContent).toBe('Verb える／られる');
        expect(current?.classList.contains('font-semibold')).toBe(true);
        expect(container.querySelector('a')?.textContent).toBe('Verb る こと ができる');
        expect(container.textContent).not.toContain('this one');
    });

    it('says how formal each sounds only when that differs', async () => {
        loadGrammarPoints.mockResolvedValue([kotoGaDekiru]);
        await show(potential);
        expect(container.textContent).toContain('Neutral');
        expect(container.textContent).toContain('Formal');

        loadGrammarPoints.mockResolvedValue([{ ...kotoGaDekiru, formalityLevel: 'neutral' }]);
        await show({ ...potential, id: 'n4-907' });
        expect(container.textContent).not.toContain('Neutral');
    });

    it('says how it differs from similar points when none means the same', async () => {
        await show({ ...potential, family: { id: 'ability', name: 'Ability', relatedPoints: ['n5-023'] } });
        expect(container.querySelector('h3')?.textContent).toBe('How it differs from similar points');
        expect(container.textContent).toContain('The everyday way to say can.');
        expect(loadGrammarPoints).not.toHaveBeenCalled();
    });

    it('shows nothing with neither', async () => {
        await show(grammarPoint());
        expect(container.innerHTML).toBe('');
    });
});
