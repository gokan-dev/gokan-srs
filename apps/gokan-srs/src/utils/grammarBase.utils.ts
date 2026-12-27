// What a grammar point is built on (issue #360), read from the dataset's `builtOn`: the forms a
// point starts from, the points it contains, the base forms a learner can drill on their own, and
// when a repeated mistake points at one of them. Pure: the loaders (services/grammarBases.ts) pass
// the points and the conjugation index in.
import type { ConjugationForm, GrammarBuiltOn, GrammarConjugationIndex, GrammarPoint, GrammarWordClass } from '@gokan/dataset-schema';
import type { GrammarMistakeRecord } from '../models/grammarMistake.model';
import { formLabelOfDrill, formName } from '../services/exercise/diagnosis';

/** The word classes of a verb: a base-form drill is about how a verb changes, so only a verb's forms are base forms. */
const VERB_CLASSES: ReadonlySet<GrammarWordClass> = new Set(['godan', 'ichidan', 'irregular']);

/** A form a point starts from: the point, and whether it takes the form whole or its stem. */
export interface BaseRef {
    point: string;
    takes: 'form' | 'stem';
}

/** The forms a point starts from, in the dataset's order. None for a point made from the dictionary form, or built on no taught form. */
export function baseRefsOf(builtOn: GrammarBuiltOn | undefined): BaseRef[] {
    const base = builtOn?.base;
    return Array.isArray(base) ? base.map(({ point, takes }) => ({ point, takes })) : [];
}

/** The other points a point is made of, beyond its base. */
export function partsOf(builtOn: GrammarBuiltOn | undefined): string[] {
    return builtOn?.parts ?? [];
}

/**
 * The ending a form's stem leaves out (書かない → ない, 書きます → ます, 書かせる → る): the stem is what
 * another point attaches to (ずに after 書か). Read off the form itself, so it holds for every base the
 * dataset names.
 */
export function stemEndingOf(form: string): string {
    return ['ます', 'ない'].find(ending => form.endsWith(ending)) ?? form.slice(-1);
}

/** Whether a conjugation point drills verbs: its items include a verb. */
export function drillsVerbs(conjugations: GrammarConjugationIndex, id: string): boolean {
    return (conjugations[id]?.items ?? []).some(item => VERB_CLASSES.has(item.wordClass));
}

/**
 * The base forms, in the teaching order (`order`, points outside it last): every conjugation point
 * of verbs made straight from the dictionary form (the ます-form, the ない-form, the て-form...), and
 * every one another conjugation point starts from or contains (the causative, which the
 * causative-passive starts from). The drill of a base form is the way back to the form a point is
 * built on.
 */
export function baseFormIds(points: readonly Pick<GrammarPoint, 'id' | 'builtOn'>[], conjugations: GrammarConjugationIndex, order: readonly string[]): string[] {
    const named = new Set(points.filter(p => p.id in conjugations).flatMap(p => [...baseRefsOf(p.builtOn).map(b => b.point), ...partsOf(p.builtOn)]));
    const position = (id: string) => {
        const at = order.indexOf(id);
        return at === -1 ? order.length : at;
    };
    return points
        .filter(p => drillsVerbs(conjugations, p.id) && (p.builtOn?.base === 'dictionary' || named.has(p.id)))
        .map(p => p.id)
        .sort((a, b) => position(a) - position(b));
}

/**
 * The form a point is built on at its root: its first base, that point's first base, and so on, to
 * the one made from the dictionary form (the causative-passive, on the causative, on the ない-form:
 * the ない-form). The point itself when it is made from the dictionary form; null when it is built on
 * no taught form. `builtOnOf` gives a point's `builtOn`, undefined when it is not known.
 */
export function rootBaseOf(id: string, builtOnOf: (id: string) => GrammarBuiltOn | undefined): string | null {
    const seen = new Set<string>();
    let current = id;
    while (!seen.has(current)) {
        seen.add(current);
        const builtOn = builtOnOf(current);
        if (builtOn?.base === 'dictionary') return current;
        const next = baseRefsOf(builtOn)[0]?.point;
        if (!next) return null;
        current = next;
    }
    return null;
}

/** A miss on a grammar card is offered its base form's drill once this many misses with its cause came from points sharing that base. */
export const BASE_OFFER_MIN = 3;

/** The forms listed with an offer, newest first. */
const OFFER_FORMS = 3;

/** A repeated cause that points at one base form: how many misses had it, and the forms asked, newest first. */
export interface BaseOffer {
    base: string;
    count: number;
    expected: string[];
}

/**
 * Whether the miss on screen (`grammarId`, its `cause`, the form it asked) points at one base form:
 * with the misses recorded before it that had the same cause on a point with the same root base
 * (rootBaseOf, through `rootOf`), at least BASE_OFFER_MIN. The miss on screen is not recorded yet
 * (it is written on Continue), so it counts once here. Null when it does not, or when the point has
 * no root base.
 */
export function baseOfferOf(
    records: readonly GrammarMistakeRecord[] | undefined,
    miss: { grammarId: string; cause: string; expected: string },
    rootOf: (grammarId: string) => string | null,
): BaseOffer | null {
    const base = rootOf(miss.grammarId);
    if (!base) return null;
    const earlier = (records ?? [])
        .filter(r => r.cause === miss.cause && rootOf(r.grammarId) === base)
        .sort((a, b) => b.date - a.date);
    const count = earlier.length + 1;
    if (count < BASE_OFFER_MIN) return null;
    const expected = [miss.expected, ...earlier.map(r => r.expected)].filter((form, i, all) => all.indexOf(form) === i);
    return { base, count, expected: expected.slice(0, OFFER_FORMS) };
}

/**
 * A base form as a sentence names it ("the ない-form", "the causative form"): as a diagnosis names a
 * form (formName, the short name the lessons put in brackets), else the point's own name with its
 * first letter lower-cased where it is English. `name` is the point's (GrammarPoint.name).
 */
export function baseFormName(form: ConjugationForm | undefined, name: string | undefined, title: string): string {
    const label = form ? formLabelOfDrill(form) : undefined;
    const short = label ? formName(label) : undefined;
    if (short) return short;
    const full = name ?? title;
    return /^[A-Z][a-z]/.test(full) ? full.charAt(0).toLowerCase() + full.slice(1) : full;
}

/** The same name to head a row or a page: its first letter capitalised where it is English ("Causative form", "ない-form"). */
export function baseFormTitle(form: ConjugationForm | undefined, name: string | undefined, title: string): string {
    const named = baseFormName(form, name, title);
    return /^[a-z]/.test(named) ? named.charAt(0).toUpperCase() + named.slice(1) : named;
}
