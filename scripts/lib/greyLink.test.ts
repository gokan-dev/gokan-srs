import { describe, expect, it } from 'vitest';
import { greyLinkLines } from './greyLink';

describe('greyLinkLines', () => {
    it('refuses a link whose own colour is secondary or tertiary', () => {
        expect(greyLinkLines('<Link to={grammarPath(p.id)} className="text-base text-secondary hover:text-primary">')).toEqual([1]);
        expect(greyLinkLines('a\n<a\n    href="/x"\n    className={`text-tertiary ${extra}`}>')).toEqual([2]);
        expect(greyLinkLines('<NavLink onClick={() => go()} className="text-tertiary">')).toEqual([1]);
    });

    it('accepts an accent link, a grey hover variant, and grey text that is not a link', () => {
        expect(greyLinkLines('<Link to={p} className="text-accent hover:underline">')).toEqual([]);
        expect(greyLinkLines('<Link to={p} className="text-primary hover:text-secondary">')).toEqual([]);
        expect(greyLinkLines('<span className="text-secondary">')).toEqual([]);
        expect(greyLinkLines('<Link to={p} className="text-secondary-foo">')).toEqual([]);
    });
});
