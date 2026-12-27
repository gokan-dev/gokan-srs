import { describe, expect, it } from 'vitest';
import { handDrillLinkLines } from './handDrillLink';

describe('handDrillLinkLines', () => {
    it('refuses a Link whose to is a drillPath', () => {
        expect(handDrillLinkLines('<Link to={drillPath(set)} className="text-accent">')).toEqual([1]);
        expect(handDrillLinkLines('a\n<Link\n    className="x"\n    to={ drillPath({ kind: "base", grammarId })}>')).toEqual([2]);
    });

    it('refuses one with an arrow-function prop before to', () => {
        expect(handDrillLinkLines('<Link onClick={() => track()} to={drillPath(set)}>')).toEqual([1]);
    });

    it('accepts other links, and a drillPath used outside a Link', () => {
        expect(handDrillLinkLines('<Link to={grammarPath(id)}>Drill</Link>')).toEqual([]);
        expect(handDrillLinkLines('<ListRow to={drillPath(set)}>')).toEqual([]);
        expect(handDrillLinkLines('navigate(drillPath(set))')).toEqual([]);
    });
});
