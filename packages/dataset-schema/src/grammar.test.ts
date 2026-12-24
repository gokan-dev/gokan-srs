import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
/* eslint-disable no-restricted-imports -- the dataset's own English shapes, compared with this package's types at compile time and never re-exported */
import type {
    LegacyGrammarConjugations, LegacyGrammarPoint, LegacyGrammarReferenceCards,
} from '../../../apps/gokan-srs/dataset/src/layout/legacy';
/* eslint-enable no-restricted-imports */
import { englishView } from './englishView.server';
import type {
    ConjugationDrillItem, GrammarBrowseIndex, GrammarBuiltOn, GrammarCardSection, GrammarConjugationIndex, GrammarPoint, GrammarReferenceCards, GrammarStep,
} from './grammar';

// The types here describe the English view, which the dataset defines (its src/layout/legacy.ts).
// `Same` holds when each type is assignable to the other and both name the same fields, so a field
// the view gains, loses or retypes fails to compile here until these types follow it.
type Same<A, B> = [A, keyof A] extends [B, keyof B] ? ([B, keyof B] extends [A, keyof A] ? true : false) : false;
type Holds<_T extends true> = true;
type ViewPoint = LegacyGrammarPoint;
type ViewSection = LegacyGrammarReferenceCards[string]['sections'][number];
type Section<S extends { type: string }, T extends S['type']> = Extract<S, { type: T }>;
type BothSections<T extends ViewSection['type']> = Same<Section<ViewSection, T>, Section<GrammarCardSection, T>>;
export type GrammarTypesMatchTheView = [
    // Every point the view gives has a kind; the type keeps it optional for older fixtures.
    Holds<Same<ViewPoint, Omit<GrammarPoint, 'kind'> & { kind: NonNullable<GrammarPoint['kind']> }>>,
    Holds<Same<NonNullable<ViewPoint['family']>, NonNullable<GrammarPoint['family']>>>,
    Holds<Same<NonNullable<ViewPoint['builtOn']>, GrammarBuiltOn>>,
    Holds<Same<NonNullable<ViewPoint['steps']>[number], GrammarStep>>,
    Holds<Same<LegacyGrammarConjugations[string]['items'][number], ConjugationDrillItem>>,
    Holds<BothSections<'forms'>>,
    Holds<BothSections<'sounds'>>,
    Holds<BothSections<'choose'>>,
    Holds<BothSections<'dialogue'>>,
];

const COMPILED = fileURLToPath(new URL('../../../apps/gokan-srs/dataset/compiled/', import.meta.url));
const view = englishView(COMPILED);
// The dataset's own build typed each file; the view gives back the shape the types describe.
const read = <T>(relative: string): T => view.json(relative) as T;
const point = (id: string): GrammarPoint => read(`grammar/points/${id}.json`);

describe('the grammar dataset, read through the English view', () => {
    it('gives an inflection point its name, steps, step note and what it is built on', () => {
        const potential = point('n4-906');
        expect(potential.name).toBe('Potential form');
        expect(potential.builtOn).toEqual({ base: 'dictionary' });
        expect(potential.stepNote).toEqual(expect.any(String));
        expect(potential.steps?.map(s => s.kind)).toEqual(['godan', 'ichidan', 'irregular']);
        for (const step of potential.steps ?? []) {
            expect(step.rule.length).toBeGreaterThan(0);
            expect(step.pairs.length).toBeGreaterThan(0);
        }
        expect(potential.steps?.[0]?.pairs[0]).toEqual({ from: '書く', fromReading: 'かく', to: '書ける', toReading: 'かける' });
        expect(potential.family?.sameMeaning).toEqual(['n5-059']);
    });

    it('gives a construction its formation in plain words and the forms it attaches to', () => {
        const withPlain = read<GrammarBrowseIndex>('grammar/index/browse.json').points
            .filter(row => row.kind === 'construction')
            .map(row => point(row.id))
            .filter(p => p.plainFormation !== undefined);
        expect(withPlain.length).toBeGreaterThan(0);
        const bases = withPlain.flatMap(p => (Array.isArray(p.builtOn?.base) ? p.builtOn.base : []));
        expect(bases.length).toBeGreaterThan(0);
        for (const base of bases) expect(['form', 'stem']).toContain(base.takes);
    });

    it('marks the drill items whose verbs look ichidan but are godan', () => {
        const drills = read<GrammarConjugationIndex>('grammar/conjugations.json');
        const traps = Object.values(drills).flatMap(d => d.items).filter(item => item.looksIchidan);
        expect(traps.length).toBeGreaterThan(0);
        for (const item of traps) expect(item.wordClass).toBe('godan');
        expect(new Set(traps.map(item => item.lemma))).toContain('帰る');
    });

    it('gives each chapter\'s reference card its four kinds of section, every word in place', () => {
        const cards = read<GrammarReferenceCards>('grammar/index/reference-cards.json');
        const sections = Object.values(cards).flatMap(card => card.sections);
        expect(new Set(sections.map(s => s.type))).toEqual(new Set(['forms', 'sounds', 'choose', 'dialogue']));
        for (const section of sections) {
            expect(section.title.length).toBeGreaterThan(0);
            switch (section.type) {
                case 'forms':
                    for (const column of section.columns) expect(column.says.length).toBeGreaterThan(0);
                    for (const row of section.rows) expect(row.forms).toHaveLength(section.columns.length);
                    break;
                case 'sounds':
                    expect(section.rows.length).toBeGreaterThan(0);
                    break;
                case 'choose':
                    for (const row of section.rows) {
                        expect(row.jp).toContain(row.target);
                        expect(row.use.length).toBeGreaterThan(0);
                        expect(row.en.length).toBeGreaterThan(0);
                    }
                    break;
                case 'dialogue':
                    for (const line of section.lines) expect(line.en.length).toBeGreaterThan(0);
                    break;
            }
        }
    });
});
