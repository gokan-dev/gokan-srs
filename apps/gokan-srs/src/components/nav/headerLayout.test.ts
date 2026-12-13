import { describe, expect, it } from 'vitest';
import { BELOW_HEADER, headerClass } from './headerLayout';

const classes = (value: string) => value.split(/\s+/);

describe('headerClass', () => {
    it('sticks at the top from md, above the content, and scrolls away below it', () => {
        const header = classes(headerClass(false));
        expect(header).toEqual(expect.arrayContaining(['md:sticky', 'md:top-0', 'md:z-30', 'bg-background']));
        // Nothing unprefixed: below md the header is in the flow and scrolls away.
        expect(header).not.toContain('sticky');
        expect(header).not.toContain('fixed');
        expect(header.filter(name => /^(top|z)-/.test(name))).toEqual([]);
    });

    it('does not stick in a session', () => {
        expect(headerClass(true)).not.toMatch(/sticky/);
    });
});

describe('BELOW_HEADER', () => {
    it('sticks at the top below md and under the header from it, its h-16 row and its 1px border', () => {
        expect(classes(BELOW_HEADER)).toEqual(['top-0', 'md:top-(--app-header-height)']);
    });
});
