import { describe, expect, it } from 'vitest';
import type { ConjugationDrillItem, GrammarBuiltOn, GrammarConjugationIndex, GrammarWordClass } from '@gokan/dataset-schema';
import { grammarMistakeRecord, grammarPoint } from '../test/fixtures';
import { BASE_OFFER_MIN, baseFormIds, baseFormName, baseFormTitle, baseOfferOf, baseRefsOf, partsOf, rootBaseOf, stemEndingOf } from './grammarBase.utils';

const item = (wordClass: GrammarWordClass): ConjugationDrillItem => ({ vocabId: '1', lemma: '書く', lemmaReading: 'かく', target: '書かない', targetReading: 'かかない', wordClass });
const drill = (wordClass: GrammarWordClass): GrammarConjugationIndex[string] => ({ form: 'te', formLabel: 'て-form', items: [item(wordClass)] });

// The shapes of the dataset's builtOn, as its points carry them.
const BUILT_ON: Record<string, GrammarBuiltOn> = {
    'n5-906': { base: 'dictionary' },
    'n5-046': { base: 'dictionary' },
    'n5-905': { base: [{ point: 'n5-046', takes: 'form' }] },
    'n4-021': { base: [{ point: 'n5-906', takes: 'stem' }] },
    'n4-063': { base: [{ point: 'n5-906', takes: 'stem' }] },
    'n4-020': { base: [{ point: 'n4-021', takes: 'stem' }], parts: ['n4-063'] },
    'n4-031': { base: [{ point: 'n5-046', takes: 'form' }], parts: ['n4-032', 'n5-045'] },
    'n5-911': { base: 'dictionary' },
};

describe('baseRefsOf and partsOf', () => {
    it('read the forms a point starts from and the points it contains', () => {
        expect(baseRefsOf(BUILT_ON['n4-020'])).toEqual([{ point: 'n4-021', takes: 'stem' }]);
        expect(partsOf(BUILT_ON['n4-020'])).toEqual(['n4-063']);
    });

    it('name no base for a form made from the dictionary form, or a point built on nothing', () => {
        expect(baseRefsOf(BUILT_ON['n5-906'])).toEqual([]);
        expect(baseRefsOf(undefined)).toEqual([]);
        expect(partsOf(undefined)).toEqual([]);
    });
});

describe('stemEndingOf', () => {
    it('leaves out ない, ます, or the last る', () => {
        expect(stemEndingOf('書かない')).toBe('ない');
        expect(stemEndingOf('書きます')).toBe('ます');
        expect(stemEndingOf('書かせる')).toBe('る');
        expect(stemEndingOf('書かれる')).toBe('る');
    });
});

describe('baseFormIds', () => {
    const conjugations: GrammarConjugationIndex = {
        'n5-906': drill('godan'), 'n5-046': drill('ichidan'), 'n5-905': drill('godan'),
        'n4-021': drill('irregular'), 'n4-063': drill('godan'), 'n4-020': drill('godan'), 'n5-911': drill('na-adjective'),
    };
    const points = Object.entries(BUILT_ON).map(([id, builtOn]) => grammarPoint({ id, builtOn }));

    it('lists the verb forms made from the dictionary form and those another form is built on, in teaching order', () => {
        const order = ['n5-911', 'n5-046', 'n5-905', 'n5-906', 'n4-063', 'n4-021', 'n4-020'];
        expect(baseFormIds(points, conjugations, order)).toEqual(['n5-046', 'n5-906', 'n4-063', 'n4-021']);
    });

    it('leaves out an adjective form, and a form nothing among the conjugations is built on', () => {
        const ids = baseFormIds(points, conjugations, []);
        expect(ids).not.toContain('n5-911');
        expect(ids).not.toContain('n4-020');
        expect(ids).not.toContain('n5-905');
    });

    it('does not count what a construction is built on, which has no drill of its own', () => {
        // n4-031 names n5-045 as a part: it is no conjugation point, so it adds nothing.
        expect(baseFormIds(points, { ...conjugations, 'n5-045': drill('godan') }, [])).not.toContain('n5-045');
    });
});

describe('rootBaseOf', () => {
    const builtOnOf = (id: string) => BUILT_ON[id];

    it('follows the first base down to the form made from the dictionary form', () => {
        expect(rootBaseOf('n4-020', builtOnOf)).toBe('n5-906');
        expect(rootBaseOf('n4-031', builtOnOf)).toBe('n5-046');
        expect(rootBaseOf('n5-905', builtOnOf)).toBe('n5-046');
    });

    it('is the point itself when it is made from the dictionary form, and null when it is built on nothing known', () => {
        expect(rootBaseOf('n5-906', builtOnOf)).toBe('n5-906');
        expect(rootBaseOf('n1-001', builtOnOf)).toBeNull();
    });

    it('stops on a loop rather than walking it forever', () => {
        const loop: Record<string, GrammarBuiltOn> = { a: { base: [{ point: 'b', takes: 'form' }] }, b: { base: [{ point: 'a', takes: 'form' }] } };
        expect(rootBaseOf('a', id => loop[id])).toBeNull();
    });
});

describe('baseOfferOf', () => {
    const rootOf = (id: string) => rootBaseOf(id, x => BUILT_ON[x]);
    const cause = 'class:looks-ichidan';
    const miss = { grammarId: 'n4-020', cause, expected: '知らせられる' };

    it('offers the root base once enough misses with the cause share it, the miss on screen counted', () => {
        const records = [
            grammarMistakeRecord({ grammarId: 'n4-021', cause, expected: '帰らせる', date: 1 }),
            grammarMistakeRecord({ grammarId: 'n5-906', cause, expected: '切らない', date: 2 }),
        ];
        expect(records.length + 1).toBe(BASE_OFFER_MIN);
        expect(baseOfferOf(records, miss, rootOf)).toEqual({ base: 'n5-906', count: 3, expected: ['知らせられる', '切らない', '帰らせる'] });
    });

    it('does not offer before then, nor count another cause or another base', () => {
        const records = [
            grammarMistakeRecord({ grammarId: 'n4-021', cause, expected: '帰らせる', date: 1 }),
            grammarMistakeRecord({ grammarId: 'n5-906', cause: 'sound:つ:た:ない', expected: '待たない', date: 2 }),
            grammarMistakeRecord({ grammarId: 'n5-905', cause, expected: '切った', date: 3 }),
        ];
        expect(baseOfferOf(records, miss, rootOf)).toBeNull();
    });

    it('lists each form once, and no offer for a point built on no taught form', () => {
        const records = [1, 2].map(date => grammarMistakeRecord({ grammarId: 'n4-020', cause, expected: '知らせられる', date }));
        expect(baseOfferOf(records, miss, rootOf)?.expected).toEqual(['知らせられる']);
        expect(baseOfferOf(records, { ...miss, grammarId: 'n1-001' }, rootOf)).toBeNull();
    });

    // The offer then reads "They all come from the ない-form", true of the base itself as of a form built on it.
    it('offers the base itself when the misses are on it, or on it and the forms built on it', () => {
        const onBase = { grammarId: 'n5-906', cause, expected: '知らない' };
        const own = [1, 2].map(date => grammarMistakeRecord({ grammarId: 'n5-906', cause, expected: date === 1 ? '帰らない' : '切らない', date }));
        expect(baseOfferOf(own, onBase, rootOf)).toEqual({ base: 'n5-906', count: 3, expected: ['知らない', '切らない', '帰らない'] });
        const mixed = [
            grammarMistakeRecord({ grammarId: 'n5-906', cause, expected: '切らない', date: 1 }),
            grammarMistakeRecord({ grammarId: 'n4-020', cause, expected: '知らせられる', date: 2 }),
        ];
        expect(baseOfferOf(mixed, onBase, rootOf)?.base).toBe('n5-906');
    });
});

describe('baseFormName and baseFormTitle', () => {
    it('name a form as the lessons do inside a sentence', () => {
        expect(baseFormName('plain-negative', 'Casual negative (ない-form)', 'Casual negative (ない-form): Verb ない')).toBe('ない-form');
        expect(baseFormName('causative', 'Causative form', 'Causative form: Verb させる')).toBe('causative form');
    });

    it('fall back to the point\'s own name, lower-cased only where it is English', () => {
        expect(baseFormName('negative-te', 'Negative て-form', 'x')).toBe('negative て-form');
        expect(baseFormName(undefined, undefined, 'て-form')).toBe('て-form');
    });

    it('capitalise a title where it is English', () => {
        expect(baseFormTitle('causative', 'Causative form', 'x')).toBe('Causative form');
        expect(baseFormTitle('plain-negative', 'Casual negative (ない-form)', 'x')).toBe('ない-form');
    });
});
