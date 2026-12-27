// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrillSet } from '../../models/grammar.model';
import { CONSTANTS } from '../../commons/constants';
import { ChapterPracticeLinks } from './ChapterPracticeLinks';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const hasDrill = vi.fn<(set: DrillSet) => Promise<boolean>>();
vi.mock('../../context/quiz/drillSelectors', () => ({ hasDrill: (set: DrillSet) => hasDrill(set) }));

const NOTE = CONSTANTS.quiz.practiceOnlyNote;

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); hasDrill.mockReset(); });

async function render(drill: boolean) {
    await act(async () => {
        root.render(<MemoryRouter><ChapterPracticeLinks chapterId="n5-c16" drill={drill} /></MemoryRouter>);
        await Promise.resolve();
    });
}

describe('ChapterPracticeLinks', () => {
    it('says once, under both ways in, that practice leaves reviews unchanged', async () => {
        hasDrill.mockResolvedValue(true);
        await render(true);
        expect(container.textContent).toContain(NOTE);
        expect(container.querySelectorAll('a')).toHaveLength(2);
    });

    it('shows nothing, not even the note, when the chapter has nothing to practice', async () => {
        hasDrill.mockResolvedValue(false);
        await render(true);
        expect(container.innerHTML).toBe('');
    });

    it('shows nothing while it is not known yet, so the links never push the note down', async () => {
        hasDrill.mockReturnValue(new Promise(() => {}));
        await render(true);
        expect(container.innerHTML).toBe('');
    });

    it('has a place for the drill only on a chapter whose points share a family', async () => {
        hasDrill.mockResolvedValue(true);
        await render(false);
        expect(container.querySelector('[data-chapter-drill]')).toBeNull();
        expect(hasDrill).toHaveBeenCalledTimes(1);
        expect(container.textContent).toContain(NOTE);
    });
});
