import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Tiles, { type Tile } from './Tiles.svelte';

const tile = (n: number): Tile => ({ href: `/list/${n}/`, title: `List ${n}`, meta: `${n} words` });
const rowClass = (props: { tiles: readonly Tile[]; columns?: number; levels?: boolean }) =>
    /<ul class="([^"]*)"/.exec(render(Tiles, { props }).body)?.[1];

describe('Tiles', () => {
    it('waits for the wide measure to put four or more in a row, never a page sheet (#327)', () => {
        expect(rowClass({ tiles: [1, 2, 3].map(tile) })).toBe('tiles');
        expect(rowClass({ tiles: [1, 2, 3, 4].map(tile) })).toBe('tiles tiles--wide');
        // `columns` decides, not the count: the kanji orders' rows of three.
        expect(rowClass({ tiles: [1, 2, 3, 4, 5, 6].map(tile), columns: 3 })).toBe('tiles');
        expect(rowClass({ tiles: [1, 2, 3, 4, 5].map(tile), levels: true })).toBe('tiles tiles--levels tiles--wide');
    });
});
