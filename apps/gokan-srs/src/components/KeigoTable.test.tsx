// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { KeigoTable as Table } from '@gokan/dataset-schema';
import { keigoSet } from '@gokan/dataset-schema/testing/keigo';
import { wordKeigoTable } from '../services/exercise/keigo';
import { vocabulary } from '../test/fixtures';
import { KeigoTable } from './KeigoTable';

vi.mock('../context/Responsive/useResponsive', () => ({ useResponsive: () => ({ isMobile: false }) }));

// いらっしゃる (honorific of いる and 行く, いる's humble cell empty, 行く's cut with "+1 more") and 行く itself: the set the shared reader's test holds.
const irassharu = vocabulary(keigoSet.irassharu);
const iku = vocabulary(keigoSet.iku);
const { ranks } = keigoSet;

function rendered(table: Table | null): HTMLElement {
    if (!table) throw new Error('expected a table');
    const root = document.createElement('div');
    root.innerHTML = renderToStaticMarkup(<MemoryRouter><KeigoTable table={table} /></MemoryRouter>);
    return root;
}
/** The row headed by this kind's name. */
const rowOf = (root: HTMLElement, name: string) => [...root.querySelectorAll('tbody tr')].find(row => row.querySelector('th')?.textContent.startsWith(name));

describe('KeigoTable', () => {
    it('cuts another word\'s cell to three words and links "+N more" to its plain word\'s page', () => {
        const root = rendered(wordKeigoTable(irassharu, ranks));
        const humbleRow = rowOf(root, 'Humble');
        const ikuCell = humbleRow?.querySelectorAll('td')[1];
        expect([...ikuCell?.querySelectorAll('span[lang="ja"] a') ?? []].map(a => a.textContent)).toEqual(['参る', '伺う', '参じる']);
        const more = [...ikuCell?.querySelectorAll('a') ?? []].find(a => a.textContent === '+1 more');
        expect(more?.getAttribute('href')).toBe('/vocab/iku');
    });

    it('shows the page\'s word bold and unlinked, and an empty cell as "-" with "None" for screen readers', () => {
        const root = rendered(wordKeigoTable(irassharu, ranks));
        const honorificRow = rowOf(root, 'Honorific');
        expect(honorificRow?.querySelector('strong')?.textContent).toBe('いらっしゃる');
        expect([...honorificRow?.querySelectorAll('a') ?? []].some(a => a.textContent === 'いらっしゃる')).toBe(false);
        const empty = rowOf(root, 'Humble')?.querySelectorAll('td')[0];
        expect(empty?.querySelector('[aria-hidden="true"]')?.textContent).toBe('-');
        expect(empty?.querySelector('.sr-only')?.textContent).toBe('None');
    });

    it('lists every form in the page\'s own column, with no "+N more", when the page\'s word is the plain word', () => {
        const root = rendered(wordKeigoTable(iku, ranks));
        const humbleRow = rowOf(root, 'Humble');
        expect([...humbleRow?.querySelectorAll('td a') ?? []].map(a => a.textContent)).toEqual(['参る', '伺う', '参じる', '参上']);
        expect(root.textContent).not.toContain('more');
        expect(rowOf(root, 'Plain')?.querySelector('strong')?.textContent).toBe('行く');
    });

    it('carries explicit table roles, which a stacked table loses on a phone', () => {
        const root = rendered(wordKeigoTable(irassharu, ranks));
        expect(root.querySelector('table')?.getAttribute('role')).toBe('table');
        const rows = [...root.querySelectorAll('tr')];
        expect(rows.length).toBeGreaterThan(0);
        expect(rows.every(row => row.getAttribute('role') === 'row')).toBe(true);
        expect([...root.querySelectorAll('thead, tbody')].every(group => group.getAttribute('role') === 'rowgroup')).toBe(true);
        expect([...root.querySelectorAll('td')].every(cell => cell.getAttribute('role') === 'cell')).toBe(true);
        expect([...root.querySelectorAll('th[scope="row"]')].every(head => head.getAttribute('role') === 'rowheader')).toBe(true);
        expect([...root.querySelectorAll('th[scope="col"]')].every(head => head.getAttribute('role') === 'columnheader')).toBe(true);
    });
});
