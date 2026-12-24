// The base forms (issue #360), loaded: the conjugation points other points are built on, each as the
// Base forms tab lists it, what a point is built on as How to form it shows it, and the base a point
// is built on at its root. The rules are pure, in
// utils/grammarBase.utils.ts; this file only loads what they read.
import { grammarHeading, type GrammarBuiltOn, type GrammarPoint, type GrammarStepPair, type GrammarWordClass } from '@gokan/dataset-schema';
import { GrammarService } from './grammar.service';
import { baseFormIds, baseFormName, baseFormTitle, baseRefsOf, partsOf, rootBaseOf, stemEndingOf } from '../utils/grammarBase.utils';
import { withWordClass } from '../utils/grammarWordClass.utils';

/** One base form as a row names it: its name and a godan verb made into it (書く → 書かない, its first godan step pair). */
export interface BaseFormRow {
    id: string;
    title: string;
    example: GrammarStepPair | null;
}

/** A base form as a sentence and a heading name it ("ない-form", "causative form"). */
export interface BaseFormNames {
    /** Inside a sentence: "Drill the causative form". */
    name: string;
    /** As a heading: "Causative form". */
    title: string;
}

/** A point's names as a base form, from what its drill asks and its own name. */
export async function baseFormNamesOf(point: Pick<GrammarPoint, 'id' | 'name' | 'title'>): Promise<BaseFormNames> {
    const form = (await GrammarService.loadConjugations())[point.id]?.form;
    return { name: baseFormName(form, point.name, point.title), title: baseFormTitle(form, point.name, point.title) };
}

/** Whether a point has a base-form drill: the dataset has drill items for it. */
export async function hasBaseDrill(grammarId: string): Promise<boolean> {
    return ((await GrammarService.loadConjugations())[grammarId]?.items.length ?? 0) > 0;
}

/** The base forms, in teaching order, each as its row shows it. */
export async function loadBaseForms(): Promise<BaseFormRow[]> {
    const [conjugations, order] = await Promise.all([GrammarService.loadConjugations(), GrammarService.loadTeachingOrder()]);
    const points = await GrammarService.loadGrammarPoints(Object.keys(conjugations));
    const byId = new Map(points.map(p => [p.id, p]));
    return baseFormIds(points, conjugations, order?.order ?? []).flatMap(id => {
        const point = byId.get(id);
        if (!point) return [];
        const pair = point.steps?.find(step => step.kind === 'godan')?.pairs[0];
        return [{ id, title: baseFormTitle(conjugations[id]?.form, point.name, point.title), example: pair ?? null }];
    });
}

/**
 * The base a point is built on at its root (rootBaseOf), loading each point down its chain of first
 * bases. Null when it is built on no taught form, or a point of the chain fails to load.
 */
export async function loadRootBase(grammarId: string): Promise<string | null> {
    const builtOn = new Map<string, GrammarBuiltOn | undefined>();
    let current: string | undefined = grammarId;
    while (current && !builtOn.has(current)) {
        const point: GrammarPoint | null = await GrammarService.loadGrammarPoint(current).catch(() => null);
        builtOn.set(current, point?.builtOn);
        const next: string | undefined = baseRefsOf(point?.builtOn)[0]?.point;
        current = next;
    }
    return rootBaseOf(grammarId, id => builtOn.get(id));
}

/** What a point names as built on, as How to form it shows it: each base with its name and the ending its stem leaves out, each part, and the base whose drill it offers. */
export interface BuiltOnView {
    bases: { point: GrammarPoint; name: string; without: string | null }[];
    parts: GrammarPoint[];
    drill: { grammarId: string; name: string } | null;
}

/**
 * What a point is built on, loaded: its bases (a conjugation point by its form's name, "Causative
 * form", another by its heading), with " without る" when the stem is taken; its parts; and the first
 * base that has a drill. Two bases that would show the same name (the verb and the い-adjective
 * て-form) each carry the kind of word they are made from ("Verb て-form"), and so does the drill's
 * name when its base's does; a name the list holds once stays as it is.
 */
export async function loadBuiltOnView(point: Pick<GrammarPoint, 'builtOn'>): Promise<BuiltOnView> {
    const refs = baseRefsOf(point.builtOn);
    const [conjugations, basePoints, parts] = await Promise.all([
        GrammarService.loadConjugations(),
        GrammarService.loadGrammarPoints(refs.map(r => r.point)),
        GrammarService.loadGrammarPoints(partsOf(point.builtOn)),
    ]);
    const named = await Promise.all(basePoints.map(async base => {
        const names = await baseFormNamesOf(base);
        const takes = refs.find(r => r.point === base.id)?.takes;
        const form = conjugations[base.id]?.items[0]?.target;
        return { point: base, names, name: conjugations[base.id] ? names.title : grammarHeading(base).title, without: takes === 'stem' && form ? stemEndingOf(form) : null };
    }));
    const shared = new Set(named.map(b => b.name).filter((name, i, all) => all.indexOf(name) !== i));
    const bases = named.map(b => {
        if (!shared.has(b.name)) return b;
        const classes = wordClassesOf(b.point, conjugations[b.point.id]?.items);
        return { ...b, name: withWordClass(b.name, classes, false), names: { ...b.names, name: withWordClass(b.names.name, classes, true) } };
    });
    const drilled = bases.find(b => (conjugations[b.point.id]?.items.length ?? 0) > 0);
    return {
        bases: bases.map(({ point: base, name, without }) => ({ point: base, name, without })),
        parts,
        drill: drilled ? { grammarId: drilled.point.id, name: drilled.names.name } : null,
    };
}

/** The kinds of word a point's form is made from: its drill items', else its steps'. */
function wordClassesOf(point: Pick<GrammarPoint, 'steps'>, items: readonly { wordClass: GrammarWordClass }[] | undefined): GrammarWordClass[] {
    return items && items.length > 0 ? items.map(i => i.wordClass) : (point.steps ?? []).map(s => s.kind);
}
