import { describe, expect, it } from 'vitest';
import { byFormality, formalitiesDiffer } from './grammarFormality.utils';

describe('byFormality', () => {
    it('orders casual to literary, a point with none last, equals in the order given', () => {
        const points = [
            { id: 'a', formalityLevel: 'formal' as const },
            { id: 'b' },
            { id: 'c', formalityLevel: 'casual' as const },
            { id: 'd', formalityLevel: 'formal' as const },
        ];
        expect(byFormality(points).map(p => p.id)).toEqual(['c', 'a', 'd', 'b']);
    });
});

describe('formalitiesDiffer', () => {
    it('is true only when two formalities are known among the points', () => {
        expect(formalitiesDiffer([{ formalityLevel: 'neutral' }, { formalityLevel: 'formal' }])).toBe(true);
        expect(formalitiesDiffer([{ formalityLevel: 'neutral' }, { formalityLevel: 'neutral' }])).toBe(false);
        expect(formalitiesDiffer([{ formalityLevel: 'neutral' }, {}])).toBe(false);
    });
});
