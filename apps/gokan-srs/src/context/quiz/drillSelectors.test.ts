import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GrammarContrastCase, GrammarContrastIndex, GrammarExample, GrammarPoint } from '@gokan/dataset-schema';
import { grammarExample, grammarPoint, grammarProgress, userProgress } from '../../test/fixtures';
import { CONSTANTS } from '../../commons/constants';
import { GrammarService } from '../../services/grammar.service';
import type { DrillPointInfo, DrillSet } from '../../models/grammar.model';
import { baseDrillItems, caseFor, drillCardsOf, drillSummary, hasDrill, interleave, lessonsCovered, loadDrill, optionPointsOf, pickOf, rulesOut, withSharedFamily } from './drillSelectors';
import type { DrillCard, DrillSource } from './drillSelectors';
import { publishedFetch, publishedFiles } from '../../test/datasetFiles';

/** An example written as its tokens, the pattern at `pattern`. */
const example = (tokens: string[], pattern: number[], ruledOut?: string[]): GrammarExample => grammarExample({
    jp: tokens.join(''),
    words: tokens.map(surface => ({ surface, vocabId: null })),
    patternWordIndices: pattern,
    ...(ruledOut ? { ruledOut } : {}),
});

const point = (id: string, title: string, examples: GrammarExample[], overrides: Partial<GrammarPoint> = {}): GrammarPoint =>
    grammarPoint({ id, title, formation: `Clause + ${title}`, plainFormation: `Clause + ${title}`, examples, family: { id: 'reason', name: 'Reason', relatedPoints: [] }, ...overrides });

// から and ので stand in the same place of a sentence: either may fit, so neither is
// ever the other's wrong answer. からです ends a sentence, so it never fits theirs.
// おかげで has no slot authored; its sentence rules から out by connection.
const kara = point('kara', 'から', [example(['雨', 'だ', 'から', '、', '行かない'], [2]), example(['暑い', 'から', '、', '泳ぐ'], [1])], { slot: 'clause-final' });
const node = point('node', 'ので', [example(['雨', 'な', 'ので', '、', '行かない'], [2])], { slot: 'clause-final' });
const karadesu = point('karadesu', 'からです', [example(['雨', 'だ', 'からです'], [2])], { slot: 'predicate-final' });
const okage = point('okage', 'おかげで', [example(['先生', 'の', 'おかげで', '、', '合格した'], [2], ['kara'])]);

const info = (p: GrammarPoint): DrillPointInfo => ({ id: p.id, title: p.title, jlptLevel: p.jlptLevel, marker: p.title, comparedOn: 'reason' });
const sourcesOf = (...points: GrammarPoint[]): DrillSource[] => points.map(p => ({ point: p, examples: p.examples }));
const optionsOf = (cards: ReturnType<typeof drillCardsOf>, pointId: string) =>
    cards.filter(c => c.point.id === pointId).map(c => optionPointsOf(c).sort());
/** A card's wrong options, by the text the learner picks. */
const choicesOf = (card: Pick<DrillCard, 'slots'>) => card.slots[0].choices ?? [];

describe('rulesOut', () => {
    it('rules a sibling out where its example says so, or where the two are authored to stand in different places', () => {
        expect(rulesOut(okage, kara, okage.examples[0])).toBe(true);
        expect(rulesOut(kara, karadesu, kara.examples[0])).toBe(true);
    });

    it('never rules out a sibling that might fit: the same place, or nothing authored', () => {
        expect(rulesOut(kara, node, kara.examples[0])).toBe(false);
        expect(rulesOut(okage, node, okage.examples[0])).toBe(false);
        expect(rulesOut(kara, okage, kara.examples[0])).toBe(false);
    });
});

describe('drillCardsOf', () => {
    const cards = drillCardsOf(sourcesOf(kara, node, karadesu, okage), [], 'seed', info);

    it('offers as wrong answers only the points the dataset rules out there', () => {
        expect(optionsOf(cards, 'kara')).toEqual([['kara', 'karadesu'], ['kara', 'karadesu']]);
        expect(optionsOf(cards, 'node')).toEqual([['karadesu', 'node']]);
        expect(optionsOf(cards, 'karadesu')).toEqual([['kara', 'karadesu', 'node']]);
        expect(optionsOf(cards, 'okage')).toEqual([['kara', 'okage']]);
    });

    it('asks each card as a choice through the engine, in drill mode, the right option the example\'s own pattern', () => {
        for (const card of cards) {
            expect(card).toMatchObject({ kind: 'grammar-choice', mode: 'drill', host: { kind: 'grammar', grammarId: card.point.id } });
            // The right option is the one with no point of another: the asked point's.
            expect(choicesOf(card).filter(c => !c.pointId).map(c => c.text)).toEqual(card.slots[0].accept);
            expect(choicesOf(card).filter(c => c.pointId).every(c => c.note)).toBe(true);
        }
    });

    it('meets every point, never the same one twice in a row', () => {
        expect(new Set(cards.map(c => c.point.id))).toEqual(new Set(['kara', 'node', 'karadesu', 'okage']));
        cards.forEach((card, i) => { if (i > 0) expect(card.point.id).not.toBe(cards[i - 1].point.id); });
        expect(cards).toHaveLength(5);
    });

    it('stops at drillMaxCards', () => {
        const many = (id: string, title: string, slot: GrammarPoint['slot']) =>
            point(id, title, Array.from({ length: 10 }, (_, i) => example([`文${i}`, title], [1])), { slot });
        const long = drillCardsOf(sourcesOf(many('a', 'から', 'clause-final'), many('b', 'からです', 'predicate-final')), [], 'seed', info);
        expect(long).toHaveLength(CONSTANTS.srs.grammar.drillMaxCards);
    });

    it('has nothing to drill when no card tells two points apart', () => {
        expect(drillCardsOf(sourcesOf(kara, node), [], 'seed', info)).toEqual([]);
        expect(drillCardsOf(sourcesOf(okage, node), [], 'seed', info)).toEqual([]);
    });

    it('carries the contrast case that covers a wrong option, either way round', () => {
        const fits: GrammarContrastCase = { focus: 'okage', vs: ['kara'], situation: 'Thanks to someone.', guidance: 'おかげで credits them.' };
        // おかげで's sentence card (its case makes a card of its own too: see below).
        const [card] = drillCardsOf(sourcesOf(okage, karadesu, kara), [fits], 'seed', info).filter(c => c.point.id === 'okage' && c.sentence);
        expect(choicesOf(card).filter(c => c.contrast).map(c => [c.pointId, c.contrast])).toEqual([['kara', fits]]);
        const back = drillCardsOf(sourcesOf(kara, karadesu), [{ ...fits, focus: 'karadesu', vs: ['kara'] }], 'seed', info);
        const asKara = back.find(c => c.point.id === 'kara');
        expect(asKara && choicesOf(asKara).find(c => c.pointId === 'karadesu')?.contrast?.focus).toBe('karadesu');
    });

    it('offers only points of the asked point\'s family: a chapter mixes families, and another family\'s point is no contrast', () => {
        const other = { id: 'contradiction', name: 'But', relatedPoints: [] };
        const demo = point('demo', 'でも', [example(['でも', '、', '行く'], [0])], { slot: 'sentence-initial', family: other });
        const kedo = point('kedo', 'けど', [example(['高い', 'けど', '、', '買う'], [1])], { slot: 'clause-final', family: other });
        const desuga = point('desuga', 'ですが', [example(['雨', 'ですが', '、', '行く'], [1])], { slot: 'predicate-final', family: other });
        const sources = sourcesOf(kara, karadesu, demo, kedo, desuga);
        const familyOf = new Map(sources.map(s => [s.point.id, s.point.family?.id]));
        const chapter = drillCardsOf(sources, [], 'seed', info);
        expect(chapter.length).toBeGreaterThan(0);
        for (const card of chapter) {
            expect(new Set(optionPointsOf(card).map(id => familyOf.get(id)))).toEqual(new Set([familyOf.get(card.point.id)]));
        }
        // でも (sentence-initial) would rule から out by slot alone: it is never offered on から's card.
        expect(optionsOf(chapter, 'kara')).toEqual([['kara', 'karadesu'], ['kara', 'karadesu']]);
    });

    it('builds a point\'s drill around the point under any seed, even past drillMaxCards points', () => {
        // Fourteen points of one family, alternating between two places of a sentence: each rules the other half out.
        const markers = ['から', 'ので', 'ため', 'おかげで', 'せいで', 'し', 'て', 'からです', 'のです', 'ためです', 'わけです', 'ものだ', 'ことだ', 'はずだ'];
        const many = markers.map((m, i) => point(`p${i}`, m, [example(['雨', m], [1]), example(['風', m], [1])], { slot: i % 2 === 0 ? 'clause-final' : 'predicate-final' }));
        const sources = sourcesOf(...many);
        let cutSomewhere = false;
        for (const seed of Array.from({ length: 30 }, (_, i) => `seed-${i}`)) {
            if (!drillCardsOf(sources, [], seed, info).some(c => c.point.id === 'p13')) cutSomewhere = true;
            const cards = drillCardsOf(sources, [], seed, info, 'p13');
            expect(cards.length).toBeGreaterThan(0);
            expect(cards[0].point.id).toBe('p13');
            for (const card of cards) expect(optionPointsOf(card)).toContain('p13');
        }
        // Without the focus the cap cuts the point's own cards under some seeds: the case this guards.
        expect(cutSomewhere).toBe(true);
    });

    it('keeps a card for every lesson of a family that has one, however the cap falls', () => {
        // Fourteen points over two lessons fill the cap with sentence cards; a third lesson has only one case card.
        const markers = ['から', 'ので', 'ため', 'おかげで', 'せいで', 'し', 'て', 'からです', 'のです', 'ためです', 'わけです', 'ものだ', 'ことだ', 'はずだ'];
        const many = markers.map((m, i) => point(`p${i}`, m, [example(['雨', m], [1]), example(['風', m], [1])], { slot: i % 2 === 0 ? 'clause-final' : 'predicate-final' }));
        const soreDemo = point('soredemo', 'それでも', []);
        const demo = point('demo', 'でも', []);
        const evenSo: GrammarContrastCase = { focus: 'soredemo', vs: ['demo'], situation: 'Going ahead anyway.', guidance: 'それでも carries on.' };
        const lessons = [
            { title: 'First', points: many.slice(0, 7).map(p => p.id) },
            { title: 'Second', points: many.slice(7).map(p => p.id) },
            { title: 'でも / それでも', points: ['demo', 'soredemo'] },
        ];
        const sources = sourcesOf(...many, soreDemo, demo);
        const asksEvenSo = (cards: ReturnType<typeof drillCardsOf>) => cards.some(c => c.point.id === 'soredemo' && optionPointsOf(c).includes('demo'));
        let cutSomewhere = false;
        for (const seed of Array.from({ length: 30 }, (_, i) => `seed-${i}`)) {
            if (!asksEvenSo(drillCardsOf(sources, [evenSo], seed, info))) cutSomewhere = true;
            const cards = drillCardsOf(sources, [evenSo], seed, info, undefined, lessons);
            expect(cards).toHaveLength(CONSTANTS.srs.grammar.drillMaxCards);
            expect(asksEvenSo(cards), seed).toBe(true);
            expect(lessonsCovered(cards, lessons), seed).toBeUndefined();
            cards.forEach((card, i) => { if (i > 0) expect(card.point.id, seed).not.toBe(cards[i - 1].point.id); });
        }
        // Without the lessons the cap cuts the case card under some seeds: the case this guards.
        expect(cutSomewhere).toBe(true);
    });

    it('drills a point offered as a wrong option on another\'s card, and none that no card asks or offers', () => {
        // おかげで rules から out: without からです nothing rules a sibling out of から's own examples,
        // but から is drilled on おかげで's card. ので is on no card.
        const onOthers = drillCardsOf(sourcesOf(okage, kara), [], 'seed', info, 'kara');
        expect(onOthers.map(c => [c.point.id, optionPointsOf(c).sort()])).toEqual([['okage', ['kara', 'okage']]]);
        expect(drillCardsOf(sourcesOf(okage, kara, node), [], 'seed', info, 'node')).toEqual([]);
    });

    it('makes a card of each contrast case, where no example rules a sibling out: its situation asked, its vs points the wrong options', () => {
        // ので and から may both fit every sentence here, so only the case tells them apart.
        const polite: GrammarContrastCase = { focus: 'node', vs: ['kara', 'elsewhere'], situation: 'Apologising for being late.', guidance: 'Reach for ので.' };
        const cards = drillCardsOf(sourcesOf(kara, node), [polite], 'seed', info);
        expect(cards).toHaveLength(1);
        const [card] = cards;
        expect(card).toMatchObject({ kind: 'grammar-choice', mode: 'drill', sentence: null, situation: 'Apologising for being late.', point: { id: 'node' } });
        expect(card.slots[0].accept).toEqual(['ので']);
        // A vs point outside the set is no option.
        expect(choicesOf(card).filter(c => c.pointId).map(c => [c.pointId, c.text, c.note, c.contrast])).toEqual([['kara', 'から', undefined, polite]]);
        // A case whose focus is not in the set, or with no vs point in it, makes none.
        expect(drillCardsOf(sourcesOf(kara, node), [{ ...polite, focus: 'elsewhere' }, { ...polite, vs: ['elsewhere'] }], 'seed', info)).toEqual([]);
    });
});

describe('caseFor', () => {
    const cases: GrammarContrastCase[] = [
        { focus: 'b', vs: ['a'], situation: 'b over a', guidance: '' },
        { focus: 'a', vs: ['b', 'c'], situation: 'a over b', guidance: '' },
    ];
    it('prefers the case where the asked point fits, then the one the other way round', () => {
        expect(caseFor('a', 'b', cases)?.situation).toBe('a over b');
        expect(caseFor('b', 'c', cases)).toBeUndefined();
        expect(caseFor('c', 'a', cases)?.situation).toBe('a over b');
    });
});

describe('interleave', () => {
    it('meets every group first, then the one with most left, never the same twice in a row', () => {
        const out = interleave([{ key: 'a', items: ['a1', 'a2', 'a3', 'a4'] }, { key: 'b', items: ['b1'] }, { key: 'c', items: ['c1', 'c2'] }], 12);
        expect(out).toEqual(['a1', 'b1', 'c1', 'a2', 'c2', 'a3']);
    });

    it('stops at the cap', () => {
        expect(interleave([{ key: 'a', items: [1, 2, 3] }, { key: 'b', items: [4, 5, 6] }], 3)).toEqual([1, 4, 2]);
    });

    it('keeps every item of a single group, in order, up to the cap', () => {
        expect(interleave([{ key: 'a', items: [1, 2, 3] }], 12)).toEqual([1, 2, 3]);
        expect(interleave([{ key: 'a', items: [1, 2, 3] }, { key: 'b', items: [] }], 2)).toEqual([1, 2]);
    });
});

describe('withSharedFamily', () => {
    it('keeps only the items sharing a family with another', () => {
        const items = [{ id: 1, f: 'x' }, { id: 2, f: 'y' }, { id: 3, f: 'x' }, { id: 4, f: undefined }];
        expect(withSharedFamily(items, i => i.f).map(i => i.id)).toEqual([1, 3]);
        expect(withSharedFamily([{ f: 'x' }, { f: 'y' }], i => i.f)).toEqual([]);
    });
});

describe('drillSummary', () => {
    it('counts the right answers and the pairs confused, most often first', () => {
        const summary = drillSummary([
            { asked: 'node', picked: 'kara', right: false },
            { asked: 'kara', picked: 'kara', right: true },
            { asked: 'okage', picked: 'kara', right: false },
            { asked: 'okage', picked: 'kara', right: false },
            { asked: 'node', picked: null, right: false },
        ]);
        expect(summary).toEqual({
            right: 1,
            total: 5,
            confusions: [{ asked: 'okage', picked: 'kara', times: 2 }, { asked: 'node', picked: 'kara', times: 1 }],
        });
    });
});

describe('pickOf', () => {
    const [card] = drillCardsOf(sourcesOf(kara, karadesu), [], 'seed', info).filter(c => c.point.id === 'kara');
    it('names the point of the option picked, read from the card itself', () => {
        const wrong = choicesOf(card).find(c => c.pointId);
        expect(pickOf(card, wrong?.text ?? '', false)).toEqual({ asked: 'kara', picked: 'karadesu', right: false });
        expect(pickOf(card, card.slots[0].accept[0], true)).toEqual({ asked: 'kara', picked: 'kara', right: true });
        expect(pickOf(card, 'まったく違う', false)).toEqual({ asked: 'kara', picked: null, right: false });
    });
});

describe('hasDrill', () => {
    afterEach(() => { vi.restoreAllMocks(); });

    const all = [kara, node, karadesu, okage, point('bare', 'ばかり', [])];
    const contrasts: GrammarContrastIndex = {
        reason: {
            name: 'Reason',
            lessons: [
                { id: 'core', title: 'から / からです', points: ['kara', 'node', 'karadesu'], cases: [] },
                // から and ので may both fit everywhere: nothing to drill.
                { id: 'alike', title: 'から / ので', points: ['kara', 'node'], cases: [] },
                { id: 'credit', title: 'おかげで / から', points: ['okage', 'kara'], cases: [] },
            ],
        },
    };
    const mockDataset = () => {
        vi.spyOn(GrammarService, 'loadContrasts').mockResolvedValue(contrasts);
        vi.spyOn(GrammarService, 'loadGrammarPoints').mockImplementation(ids => Promise.resolve(all.filter(p => ids.includes(p.id))));
        vi.spyOn(GrammarService, 'loadGrammarPoint').mockImplementation(id => {
            const found = all.find(p => p.id === id);
            return found ? Promise.resolve(found) : Promise.reject(new Error('missing'));
        });
        vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue(null);
        vi.spyOn(GrammarService, 'loadTeachingOrder').mockResolvedValue({ order: [], chapters: [
            { id: 'c1', title: 'Reasons', summary: '', jlptLevel: 5, points: ['kara', 'karadesu'] },
            // A point with no example to ask: a chapter of it alone has nothing to practice.
            { id: 'c2', title: 'Nothing to ask', summary: '', jlptLevel: 5, points: ['bare'] },
        ] });
    };

    it('agrees with loadDrill on every set, whatever its seed', async () => {
        mockDataset();
        const sets: DrillSet[] = [
            { kind: 'lesson', familyId: 'reason', lessonId: 'core' },
            { kind: 'lesson', familyId: 'reason', lessonId: 'alike' },
            { kind: 'lesson', familyId: 'reason', lessonId: 'credit' },
            { kind: 'lesson', familyId: 'reason', lessonId: 'none' },
            { kind: 'chapter', chapterId: 'c1' },
            ...all.map((p): DrillSet => ({ kind: 'point', grammarId: p.id })),
        ];
        const answers = await Promise.all(sets.map(async set => [await hasDrill(set), (await loadDrill(set, 'x')) !== null, (await loadDrill(set, 'y')) !== null]));
        for (const [has, built, again] of answers) {
            expect(built).toBe(has);
            expect(again).toBe(has);
        }
        // Both answers occur, so the agreement says something.
        expect(new Set(answers.map(([has]) => has))).toEqual(new Set([true, false]));
    });

    it('agrees with loadDrill on a chapter\'s practice, whatever the learner\'s reviews', async () => {
        mockDataset();
        // Reviewed points take another path through their review plan (a choice card on odd counts, a productive one from 1).
        const reviewed = (count: number) => userProgress({ grammarQueue: all.map(p => grammarProgress({ grammarId: p.id, totalReviews: count })) });
        const sets: DrillSet[] = [{ kind: 'practice', chapterId: 'c1' }, { kind: 'practice', chapterId: 'c2' }, { kind: 'practice', chapterId: 'none' }];
        const answers: boolean[] = [];
        for (const set of sets) {
            const has = await hasDrill(set);
            answers.push(has);
            for (const progress of [null, reviewed(1), reviewed(2), reviewed(5)]) {
                for (const seed of ['x', 'y']) expect((await loadDrill(set, seed, progress)) !== null, `${JSON.stringify(set)} ${seed}`).toBe(has);
            }
        }
        expect(answers).toEqual([true, false, false]);
    });

    it('stops reading points once one has a card', async () => {
        mockDataset();
        const mined = vi.spyOn(GrammarService, 'loadMinedExamples').mockResolvedValue(null);
        expect(await hasDrill({ kind: 'lesson', familyId: 'reason', lessonId: 'core' })).toBe(true);
        // から comes first and has a card (からです stands in another place): nothing more is read.
        expect(mined.mock.calls.length).toBe(1);
    });
});

describe('lessonsCovered', () => {
    const cards = drillCardsOf(sourcesOf(kara, node, karadesu), [], 'seed', info);
    it('names the lessons whose points some card tells apart, only when one is left out', () => {
        const core = { title: 'から / からです', points: ['kara', 'karadesu'] };
        const credit = { title: 'おかげで / ので', points: ['okage', 'node'] };
        expect(lessonsCovered(cards, [core, credit])).toEqual({ covered: ['から / からです'], total: 2 });
        expect(lessonsCovered(cards, [core])).toBeUndefined();
    });
});

describe('the who family (dataset checkout)', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        GrammarService.clearCache();
    });

    // だれか / だれでも / だれも: no slot, and their examples rule nothing out, so only the lesson's case makes a card.
    const files = publishedFiles(import.meta.glob(
        '../../../dataset/compiled/{,text/en/}grammar/{index/contrasts,index/browse,slots,points/n5-090,points/n5-111,points/n5-091,points/n5-092,points/n5-094,mined/n5-090,mined/n5-111,mined/n5-091,mined/n5-092,mined/n5-094}.json',
        { eager: true, import: 'default' },
    ));
    const load = async (set: DrillSet) => {
        vi.stubGlobal('fetch', publishedFetch(files));
        const drill = await loadDrill(set, 'seed');
        GrammarService.clearCache();
        return drill;
    };
    const asksSomeoneAnyone = (drill: Awaited<ReturnType<typeof loadDrill>>) =>
        drill?.cards.some(card => ['n5-091', 'n5-092', 'n5-094'].includes(card.point.id) && card.kind === 'grammar-choice' && card.situation !== undefined);

    it('drills the だれか / だれでも / だれも lesson on its contrast case', async () => {
        expect(asksSomeoneAnyone(await load({ kind: 'lesson', familyId: 'who', lessonId: 'someone-anyone-no-one' }))).toBe(true);
    });

    it('keeps both of だれも\'s cards in the lesson drill, its sentence card and its case card, whatever the seed', async () => {
        for (const seed of ['1', '2', 'seed', 'abc']) {
            vi.stubGlobal('fetch', publishedFetch(files));
            const drill = await loadDrill({ kind: 'lesson', familyId: 'who', lessonId: 'someone-anyone-no-one' }, seed);
            GrammarService.clearCache();
            const dareMo = drill?.cards.filter(card => card.point.id === 'n5-094') ?? [];
            expect(dareMo.some(card => card.kind === 'grammar-choice' && card.sentence), seed).toBe(true);
            expect(dareMo.some(card => card.kind === 'grammar-choice' && card.situation !== undefined), seed).toBe(true);
        }
    });

    it('asks that lesson in the family\'s drill too, which then covers every lesson', async () => {
        const drill = await load({ kind: 'family', familyId: 'who' });
        expect(asksSomeoneAnyone(drill)).toBe(true);
        expect(drill?.lessons).toBeUndefined();
    });

    it('gives each of the lesson\'s points a drill of its own', async () => {
        for (const grammarId of ['n5-091', 'n5-092', 'n5-094']) {
            vi.stubGlobal('fetch', publishedFetch(files));
            expect(await hasDrill({ kind: 'point', grammarId })).toBe(true);
            GrammarService.clearCache();
        }
    });
});

describe('the contradiction family (dataset checkout)', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        GrammarService.clearCache();
    });

    // Thirteen points: でも / それでも's one case card (それでも against でも) was once cut by the cap.
    const files = publishedFiles(import.meta.glob(
        '../../../dataset/compiled/{,text/en/}grammar/{index/contrasts,index/browse,slots,points/n5-071,points/n5-077,points/n5-078,points/n5-008,points/n5-003,points/n5-002,points/n3-033,points/n2-016,points/n2-156,points/n2-012,points/n2-017,points/n2-018,points/n2-024,mined/n5-071,mined/n5-077,mined/n5-078,mined/n5-008,mined/n5-003,mined/n5-002,mined/n3-033,mined/n2-016,mined/n2-156,mined/n2-012,mined/n2-017,mined/n2-018,mined/n2-024}.json',
        { eager: true, import: 'default' },
    ));

    it('asks every lesson, so its first screen leaves none out, whatever the seed', async () => {
        for (const seed of ['1', '7', 'seed', 'abc']) {
            vi.stubGlobal('fetch', publishedFetch(files));
            const drill = await loadDrill({ kind: 'family', familyId: 'contradiction' }, seed);
            GrammarService.clearCache();
            expect(drill?.cards.some(card => card.point.id === 'n2-012' && optionPointsOf(card).includes('n5-008')), seed).toBe(true);
            expect(drill?.lessons, seed).toBeUndefined();
        }
    });
});

describe('the drill check:layout walks', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        GrammarService.clearCache();
    });

    // The dataset checkout's files for scripts/check-layout.ts's drill (DRILL_PATH), as the app is served them.
    const files = publishedFiles(import.meta.glob(
        '../../../dataset/compiled/{,text/en/}grammar/{index/contrasts,slots,points/n4-011,points/n4-036,mined/n4-011,mined/n4-036}.json',
        { eager: true, import: 'default' },
    ));
    const set: DrillSet = { kind: 'lesson', familyId: 'time-window', lessonId: 'during-window' };
    const load = async (seed: string) => {
        vi.stubGlobal('fetch', publishedFetch(files));
        const drill = await loadDrill(set, seed);
        GrammarService.clearCache();
        return drill;
    };

    it('offers a wrong option with its contrast case on some card, whatever the seed', async () => {
        for (const seed of ['1', '2', '3', 'a', 'b', String(Date.UTC(2026, 10, 22))]) {
            const drill = await load(seed);
            expect(drill?.cards.some(card => choicesOf(card).some(choice => choice.contrast))).toBe(true);
        }
    });

    it('meets it on some card\'s first option under the seed the walk pins (?seed=layout), since the walk picks each first option', async () => {
        const drill = await load('layout');
        expect(drill?.cards.some(card => choicesOf(card)[0]?.contrast !== undefined)).toBe(true);
    });
});

describe('baseDrillItems', () => {
    const item = (lemma: string, looksIchidan = false) => ({ lemma, ...(looksIchidan ? { looksIchidan: true as const } : {}) });

    it('asks every item when they fit under the cap, in an order the seed decides', () => {
        const items = ['思う', '見る', '知る'].map(l => item(l, l === '知る'));
        expect(baseDrillItems(items, 'a').map(i => i.lemma).sort()).toEqual(['思う', '知る', '見る']);
        expect(baseDrillItems(items, 'a')).toEqual(baseDrillItems(items, 'a'));
    });

    it('keeps the verbs that look ichidan when the cap cuts', () => {
        const many = Array.from({ length: CONSTANTS.srs.grammar.drillMaxCards + 4 }, (_, i) => item(`v${i}`));
        const traps = [item('帰る', true), item('切る', true)];
        const kept = baseDrillItems([...many, ...traps], 'seed');
        expect(kept).toHaveLength(CONSTANTS.srs.grammar.drillMaxCards);
        expect(kept.map(i => i.lemma)).toEqual(expect.arrayContaining(['帰る', '切る']));
    });
});

describe('a base form\'s drill (dataset checkout)', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        GrammarService.clearCache();
    });

    const files = publishedFiles(import.meta.glob(
        '../../../dataset/compiled/{,text/en/}grammar/{conjugations,index/contrasts,points/n5-901,points/n4-031}.json',
        { eager: true, import: 'default' },
    ));
    const served = () => vi.stubGlobal('fetch', publishedFetch(files));

    it('asks the ます-form of every verb of its set, the trap verbs among them, each card in drill mode with its class held back', async () => {
        served();
        const drill = await loadDrill({ kind: 'base', grammarId: 'n5-901' }, 'seed');
        expect(drill?.title).toBe('ます-form');
        expect(drill?.cards).toHaveLength(12);
        const prompts = drill?.cards.flatMap(card => (card.kind === 'conjugation' ? [card.prompt] : [])) ?? [];
        expect(prompts).toHaveLength(12);
        expect(drill?.cards.every(card => card.mode === 'drill' && card.point.id === 'n5-901')).toBe(true);
        expect(prompts.every(p => p.classHidden && !p.model)).toBe(true);
        expect(prompts.filter(p => p.looksIchidan).map(p => p.lemma).sort()).toEqual(['切る', '知る']);
    });

    it('agrees with hasDrill: a construction has no base-form drill', async () => {
        for (const grammarId of ['n5-901', 'n4-031']) {
            served();
            const has = await hasDrill({ kind: 'base', grammarId });
            expect((await loadDrill({ kind: 'base', grammarId }, 'x')) !== null).toBe(has);
            expect(has).toBe(grammarId === 'n5-901');
            GrammarService.clearCache();
        }
    });
});
