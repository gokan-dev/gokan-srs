// The base forms (issue #360), loaded: the conjugation points other points are built on, each as the
// Base forms tab lists it, and the base a point is built on at its root. The rules are pure, in
// utils/grammarBase.utils.ts; this file only loads what they read.
import type { GrammarBuiltOn, GrammarPoint } from '@gokan/dataset-schema';
import { GrammarService } from './grammar.service';
import { baseFormIds, baseFormName, baseFormTitle, baseRefsOf, rootBaseOf } from '../utils/grammarBase.utils';

/** One base form as a row names it: its name, a godan verb made into it (書く → 書かない), and how many verbs its drill asks. */
export interface BaseFormRow {
    id: string;
    title: string;
    example: { from: string; to: string } | null;
    verbs: number;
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
        const form = conjugations[id]?.form;
        return [{
            id,
            title: baseFormTitle(form, point.name, point.title),
            example: pair ? { from: pair.from, to: pair.to } : null,
            verbs: conjugations[id]?.items.length ?? 0,
        }];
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
