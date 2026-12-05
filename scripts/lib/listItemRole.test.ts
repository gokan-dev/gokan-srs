import { describe, expect, it } from 'vitest';
import { listItemDropsRole } from './listItemRole';

describe('listItemDropsRole', () => {
    it('refuses contents on an <li> in TSX', () => {
        expect(listItemDropsRole('<li key={level} className="contents">')).toBe(true);
    });

    it('refuses contents among other classes, and behind a breakpoint', () => {
        expect(listItemDropsRole('<li className="m-0 sm:contents">')).toBe(true);
        expect(listItemDropsRole('<li className={`contents ${extra}`}>')).toBe(true);
    });

    it('refuses contents on an <li> in Svelte', () => {
        expect(listItemDropsRole('<li class="contents">')).toBe(true);
    });

    it('accepts a subgrid row, and contents on another element', () => {
        expect(listItemDropsRole('<li key={level} className="grid grid-cols-subgrid col-span-4 items-baseline">')).toBe(false);
        expect(listItemDropsRole('<div className="contents">')).toBe(false);
        expect(listItemDropsRole('<link rel="contents" href="/">')).toBe(false);
    });

    it('accepts a class that only contains the word', () => {
        expect(listItemDropsRole('<li class="table-of-contents">')).toBe(false);
        expect(listItemDropsRole('<li className="contents-list">')).toBe(false);
    });
});
