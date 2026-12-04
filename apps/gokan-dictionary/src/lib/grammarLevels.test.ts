import type { GrammarPoint, GrammarTeachingOrder } from '@gokan/dataset-schema';
import { describe, expect, it } from 'vitest';
import { grammarExample, grammarPoint } from '../test/fixtures';
import { groupByChapter, levelExampleOf, levelPointsInOrder, panelAfterGroup, type ChapterRef } from './grammarLevels';

const point = (id: string, jlptLevel: number): GrammarPoint => grammarPoint({ id, jlptLevel, title: id });

function pointsById(...points: GrammarPoint[]): Map<string, GrammarPoint> {
    return new Map(points.map(each => [each.id, each]));
}

const order: GrammarTeachingOrder = {
    order: ['n5-b', 'n5-a', 'n4-a', 'n4-b', 'n5-c'],
    chapters: [
        { id: 'n5-c01', title: 'Basics', summary: '', jlptLevel: 5, points: ['n5-b', 'n5-a', 'n4-a'] },
        { id: 'n4-c01', title: 'More', summary: '', jlptLevel: 4, points: ['n4-b', 'n5-c', 'gone'] },
    ],
};
const all = pointsById(point('n5-a', 5), point('n5-b', 5), point('n5-c', 5), point('n4-a', 4), point('n4-b', 4), point('n5-variant', 5));

describe('levelPointsInOrder', () => {
    const byLevel = levelPointsInOrder(order, all);
    const ids = (level: number) => (byLevel.get(level) ?? []).map(entry => entry.point.id);

    it('lists each level in teaching order, the points no chapter teaches last', () => {
        expect(ids(5)).toEqual(['n5-b', 'n5-a', 'n5-c', 'n5-variant']);
        expect(ids(4)).toEqual(['n4-a', 'n4-b']);
    });

    it("puts every point on exactly one level's list: its own, whatever its chapter's level", () => {
        const listed = [...byLevel.values()].flat().map(entry => entry.point.id);
        expect([...listed].sort()).toEqual([...all.keys()].sort());
        for (const [level, entries] of byLevel) expect(entries.every(entry => entry.point.jlptLevel === level)).toBe(true);
    });

    it('names the chapter that teaches each point, numbered among all chapters, and none for a variant', () => {
        const chapters = (level: number) => (byLevel.get(level) ?? []).map(entry => entry.chapter?.number ?? null);
        expect(chapters(5)).toEqual([1, 1, 2, null]);
        expect(byLevel.get(4)?.[0].chapter).toEqual({ id: 'n5-c01', title: 'Basics', number: 1 });
    });

    it('lists a point once when two chapters name it', () => {
        const twice: GrammarTeachingOrder = { order: [], chapters: [{ ...order.chapters[0] }, { ...order.chapters[0], id: 'again' }] };
        expect(levelPointsInOrder(twice, all).get(5)?.filter(entry => entry.point.id === 'n5-a')).toHaveLength(1);
    });
});

describe('groupByChapter', () => {
    const one: ChapterRef = { id: 'c1', title: 'One', number: 1 };
    const two: ChapterRef = { id: 'c2', title: 'Two', number: 2 };

    it('makes one group per run of a chapter, a variant run its own', () => {
        const groups = groupByChapter([{ chapter: one, item: 'a' }, { chapter: one, item: 'b' }, { chapter: two, item: 'c' }, { chapter: null, item: 'd' }]);
        expect(groups).toEqual([
            { chapter: one, continued: false, items: ['a', 'b'] },
            { chapter: two, continued: false, items: ['c'] },
            { chapter: null, continued: false, items: ['d'] },
        ]);
    });

    it('marks the first group continued when the page before ended in its chapter', () => {
        expect(groupByChapter([{ chapter: one, item: 'a' }, { chapter: two, item: 'b' }], one).map(group => group.continued)).toEqual([true, false]);
        expect(groupByChapter([{ chapter: two, item: 'a' }], one)[0].continued).toBe(false);
        expect(groupByChapter([{ chapter: null, item: 'a' }], null)[0].continued).toBe(false);
    });
});

describe('panelAfterGroup', () => {
    const groups = (...sizes: number[]) => sizes.map(size => ({ items: Array.from({ length: size }, (_, i) => i) }));

    it('follows the first group that reaches the first screen', () => {
        expect(panelAfterGroup(groups(2, 2, 3, 10), 5)).toBe(2);
        expect(panelAfterGroup(groups(7, 3), 5)).toBe(0);
    });

    it('follows the last group on a page shorter than the first screen', () => {
        expect(panelAfterGroup(groups(1, 2), 5)).toBe(1);
    });
});

describe('levelExampleOf', () => {
    const curated = grammarExample({ en: 'Curated.' });
    const mined = grammarExample({ en: 'Mined.' });

    it('is the first curated example, else the first from the corpus, else none', () => {
        expect(levelExampleOf(grammarPoint({ examples: [curated, mined] }), [mined])).toBe(curated);
        expect(levelExampleOf(grammarPoint({ examples: [] }), [mined])).toBe(mined);
        expect(levelExampleOf(grammarPoint({ examples: [] }), null)).toBeUndefined();
    });
});
