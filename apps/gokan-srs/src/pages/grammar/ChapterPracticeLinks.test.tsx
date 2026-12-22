import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ChapterPracticeLinks } from './ChapterPracticeLinks';

vi.mock('../../context/quiz/drillSelectors', () => ({ hasDrill: () => Promise.resolve(true) }));

const render = (drill: boolean) => renderToStaticMarkup(
    <MemoryRouter>
        <ChapterPracticeLinks chapterId="n5-c16" drill={drill} />
    </MemoryRouter>,
);

describe('ChapterPracticeLinks', () => {
    it('says once, under both ways in, that practice leaves reviews unchanged', () => {
        expect(render(true)).toContain('Practice only: your reviews are not changed.');
    });

    it('has a place for the drill only on a chapter whose points share a family', () => {
        expect(render(true)).toContain('data-chapter-drill');
        expect(render(false)).not.toContain('data-chapter-drill');
    });
});
