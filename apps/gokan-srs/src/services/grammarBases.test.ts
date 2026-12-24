import { afterEach, describe, expect, it, vi } from 'vitest';
import { GrammarService } from './grammar.service';
import { baseFormNamesOf, hasBaseDrill, loadBaseForms, loadBuiltOnView, loadRootBase } from './grammarBases';
import { publishedFetch, publishedFiles } from '../test/datasetFiles';

// The dataset checkout's conjugation points (every point with drill items), and ていただきたい, a construction built on the て-form.
const files = publishedFiles(import.meta.glob(
    '../../dataset/compiled/{,text/en/}grammar/{conjugations,slots,index/teaching-order,points/n3-025,points/n3-040,points/n3-062,points/n4-005,points/n4-020,points/n4-021,points/n4-063,points/n4-901,points/n4-902,points/n4-903,points/n4-904,points/n4-905,points/n4-906,points/n5-014,points/n5-016,points/n5-017,points/n5-018,points/n5-045,points/n5-046,points/n5-901,points/n5-902,points/n5-903,points/n5-904,points/n5-905,points/n5-906,points/n5-907,points/n5-908,points/n5-909,points/n5-910,points/n5-911,points/n5-912,points/n5-913,points/n5-914,points/n5-915,points/n5-916,points/n5-917,points/n5-918,points/n5-919,points/n5-920,points/n5-921,points/n4-031}.json',
    { eager: true, import: 'default' },
));

describe('the base forms (dataset checkout)', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        GrammarService.clearCache();
    });
    const served = () => vi.stubGlobal('fetch', publishedFetch(files));

    it('lists the verb forms others are built on, in teaching order, each with a godan verb made into it', async () => {
        served();
        const rows = await loadBaseForms();
        const ids = rows.map(r => r.id);
        // The ます-form, the ない-form and the て-form, made from the dictionary form; the causative and the passive, which the causative-passive is built on.
        for (const id of ['n5-901', 'n5-906', 'n5-046', 'n4-021', 'n4-063']) expect(ids).toContain(id);
        // An adjective's form is no base form of a verb, and nothing among the conjugations is built on the causative-passive.
        expect(ids).not.toContain('n5-913');
        expect(ids).not.toContain('n4-020');
        expect(ids.indexOf('n5-901')).toBeLessThan(ids.indexOf('n4-021'));
        const masu = rows.find(r => r.id === 'n5-901');
        expect(masu).toEqual({ id: 'n5-901', title: 'ます-form', example: { from: '書く', fromReading: 'かく', to: '書きます', toReading: 'かきます' } });
        expect(rows.find(r => r.id === 'n4-021')?.title).toBe('Causative form');
    });

    it('finds the base a point is built on at its root, for an inflection and for a construction', async () => {
        served();
        expect(await loadRootBase('n4-020')).toBe('n5-906');
        expect(await loadRootBase('n4-031')).toBe('n5-046');
        expect(await loadRootBase('n5-901')).toBe('n5-901');
    });

    it('names a base form inside a sentence and as a heading, and knows which have a drill', async () => {
        served();
        expect(await baseFormNamesOf(await GrammarService.loadGrammarPoint('n4-021'))).toEqual({ name: 'causative form', title: 'Causative form' });
        expect(await baseFormNamesOf(await GrammarService.loadGrammarPoint('n5-046'))).toEqual({ name: 'て-form', title: 'て-form' });
        expect(await hasBaseDrill('n5-906')).toBe(true);
        expect(await hasBaseDrill('n4-031')).toBe(false);
    });

    it('shows what a point is built on: the causative-passive starts from the causative without る, contains the passive, and offers the causative\'s drill', async () => {
        served();
        const view = await loadBuiltOnView(await GrammarService.loadGrammarPoint('n4-020'));
        expect(view.bases.map(b => [b.point.id, b.name, b.without])).toEqual([['n4-021', 'Causative form', 'る']]);
        expect(view.parts.map(p => p.id)).toEqual(['n4-063']);
        expect(view.drill).toEqual({ grammarId: 'n4-021', name: 'causative form' });
    });

    it('shows a construction\'s base whole, and offers the て-form\'s drill', async () => {
        served();
        const view = await loadBuiltOnView(await GrammarService.loadGrammarPoint('n4-031'));
        expect(view.bases.map(b => [b.point.id, b.name, b.without])).toEqual([['n5-046', 'て-form', null]]);
        expect(view.drill).toEqual({ grammarId: 'n5-046', name: 'て-form' });
    });
});

// Every point of the checkout, for what each is built on.
const allFiles = publishedFiles(import.meta.glob(
    '../../dataset/compiled/{,text/en/}grammar/{conjugations,points/*}.json',
    { eager: true, import: 'default' },
));

describe('what a point is built on, named apart (dataset checkout)', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        GrammarService.clearCache();
    });
    const served = () => vi.stubGlobal('fetch', publishedFetch(allFiles));

    it('puts the kind of word in front of two bases that share a name, and in the drill that names one of them', async () => {
        served();
        const view = await loadBuiltOnView(await GrammarService.loadGrammarPoint('n4-097'));
        expect(view.bases.map(b => [b.point.id, b.name])).toEqual([
            ['n5-046', 'Verb て-form'],
            ['n5-017', 'い-adjective て-form'],
            ['n5-919', 'Verb negative て-form'],
            ['n5-920', 'い-adjective negative て-form'],
        ]);
        expect(view.drill).toEqual({ grammarId: 'n5-046', name: 'verb て-form' });
    });

    it('never names two of a point\'s bases the same', async () => {
        served();
        const ids = Object.keys(allFiles).flatMap(path => /^grammar\/points\/([^/]+)\.json$/.exec(path)?.[1] ?? []);
        const points = await GrammarService.loadGrammarPoints(ids);
        const clashes: string[] = [];
        for (const point of points.filter(p => p.builtOn)) {
            const names = (await loadBuiltOnView(point)).bases.map(b => b.name);
            if (new Set(names).size !== names.length) clashes.push(`${point.id}: ${names.join(', ')}`);
        }
        expect(clashes).toEqual([]);
    });
});
