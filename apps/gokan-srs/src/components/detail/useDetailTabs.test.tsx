// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KANJI_TABS } from '../../utils/detailTabs.utils';
import { writePersistedControls } from '../../hooks/usePersistedControls';
import { useDetailTabs } from './useDetailTabs';

// Below `lg`: tabs, not the full page.
vi.mock('../../context/Responsive/useResponsive', () => ({ useResponsive: () => ({ isMobile: false, isTablet: true }) }));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

type KanjiTab = typeof KANJI_TABS.tabs[number];

/** What the page sees: the row's `top` (the offset its class gives at this width) and where it and the panel are. */
interface Layout { stickTop: number; rowTop: number; rowHeight: number; panelTop: number; scrollY: number }

let layout: Layout;

function Page() {
    const { rowRef, panelRef, choose, available } = useDetailTabs({
        set: KANJI_TABS,
        prefix: 'kanji',
        has: { kanji: true, words: true, study: true },
        sections: KANJI_TABS.tabs,
        settled: true,
    });
    return (
        <>
            <div ref={rowRef} style={{ position: 'sticky', top: `${layout.stickTop}px` }}>
                {available.map(tab => <button key={tab} type="button" data-tab={tab} onClick={() => choose(tab)}>{tab}</button>)}
            </div>
            <div ref={panelRef} />
        </>
    );
}

let container: HTMLDivElement;
let root: Root;
const scrollTo = vi.fn();

function mount(next: Layout) {
    layout = next;
    act(() => root.render(<MemoryRouter initialEntries={['/kanji/学']}><Page /></MemoryRouter>));
    const [row, panel] = container.querySelectorAll(':scope > div');
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, layout.rowTop, 100, layout.rowHeight));
    Object.defineProperty(row, 'offsetHeight', { value: layout.rowHeight });
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, layout.panelTop, 100, 500));
    Object.defineProperty(window, 'scrollY', { value: layout.scrollY, configurable: true });
}

function choose(tab: KanjiTab) {
    act(() => container.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)?.click());
}

beforeEach(() => {
    writePersistedControls(KANJI_TABS.storageKey, {});
    window.scrollTo = scrollTo;
    scrollTo.mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

describe('useDetailTabs, the stuck row', () => {
    it('between md and lg, a row stuck under the 64px header brings the new panel just under itself', () => {
        // The row sits at 64px, under the header, its panel 48px below it.
        mount({ stickTop: 64, rowTop: 64, rowHeight: 48, panelTop: 300, scrollY: 1000 });
        choose('words');
        expect(scrollTo).toHaveBeenCalledWith({ top: 1000 + 300 - 64 - 48 });
    });

    it('between md and lg, a row still in its place below the header is not stuck: nothing scrolls', () => {
        mount({ stickTop: 64, rowTop: 200, rowHeight: 48, panelTop: 248, scrollY: 100 });
        choose('words');
        expect(scrollTo).not.toHaveBeenCalled();
    });

    it('below md, where the header scrolls away, a row stuck at the top brings the panel under itself', () => {
        mount({ stickTop: 0, rowTop: 0, rowHeight: 48, panelTop: 300, scrollY: 1000 });
        choose('words');
        expect(scrollTo).toHaveBeenCalledWith({ top: 1000 + 300 - 48 });
    });

    it('the open tab tapped again while stuck under the header goes back to its panel\'s top', () => {
        mount({ stickTop: 64, rowTop: 64, rowHeight: 48, panelTop: -400, scrollY: 2000 });
        choose('kanji');
        expect(scrollTo).toHaveBeenCalledWith({ top: 2000 - 400 - 64 - 48 });
    });
});
