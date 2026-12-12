// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from './Pagination';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const noop = () => undefined;

describe('Pagination', () => {
    it('ends a paged list with "Back to top" below md only, where the header scrolls away', () => {
        const html = renderToStaticMarkup(<Pagination page={2} totalPages={3} onPageChange={noop} />);
        expect(html).toContain('Page 2 of 3');
        const link = /<div class="([^"]*)"><button type="button"[^>]*>Back to top<\/button><\/div>/.exec(html);
        expect(link?.[1].split(' ')).toContain('md:hidden');
        // After the pager: the list's last line.
        expect(html.indexOf('Back to top')).toBeGreaterThan(html.indexOf('Next'));
    });

    it('draws nothing, the link included, for a single page', () => {
        expect(renderToStaticMarkup(<Pagination page={1} totalPages={1} onPageChange={noop} />)).toBe('');
    });

    it('scrolls to the top without putting #top in the URL (a detail page reads its hash as a tab)', () => {
        const scrollTo = vi.fn();
        window.scrollTo = scrollTo;
        const container = document.createElement('div');
        document.body.appendChild(container);
        const root = createRoot(container);
        act(() => root.render(<Pagination page={3} totalPages={3} onPageChange={noop} />));
        const button = [...container.querySelectorAll('button')].find(element => element.textContent === 'Back to top');
        expect(button).toBeDefined();
        expect(container.querySelector('a')).toBeNull();
        const hashBefore = window.location.hash;
        act(() => button?.click());
        expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
        expect(window.location.hash).toBe(hashBefore);
        act(() => root.unmount());
        container.remove();
    });
});
