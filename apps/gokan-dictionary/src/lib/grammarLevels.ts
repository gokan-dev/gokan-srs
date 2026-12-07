// Pure helpers behind the grammar list per JLPT level (#293, /grammar/jlpt-n3/): each level's points
// in the order the curriculum teaches them, under the chapter that teaches each, cut into pages.
// Kept out of lib/server/pages.ts and the page component so which point is on which page, in
// which order and under which heading, is unit-tested.

import type { GrammarExample, GrammarPoint, GrammarTeachingOrder } from '@gokan/dataset-schema';
import type { GrammarSummary } from './types';

/** A chapter as a level page names it: its heading, and its number, which links its page. */
export interface ChapterRef {
    id: string;
    title: string;
    /** 1-based position among all chapters: "Chapter 9". */
    number: number;
}

/** A point on its level's list, with the chapter that teaches it; null for one no chapter teaches. */
export interface LevelPoint {
    point: GrammarPoint;
    chapter: ChapterRef | null;
}

/** A grammar list row (GrammarList.svelte) with the one example sentence a level page shows under it. */
export type GrammarExampleRow = GrammarSummary & { example?: GrammarExample };

/** One heading's worth of a level page: a chapter's points on it, or the points no chapter teaches. */
export interface LevelPageGroup<T> {
    chapter: ChapterRef | null;
    /** The chapter began on the page before: its heading says it is continued. */
    continued: boolean;
    items: T[];
}

/**
 * Every point by its own JLPT level, in teaching order: the chapters in the curriculum's order,
 * each point under the chapter that teaches it (which may sit at another level: a chapter's level
 * is its place in the curriculum, not each member's), so every point is on exactly one level's
 * list. Points no chapter teaches (realization variants, taught through their canonical) come
 * last, in `pointsById`'s order. A chapter's id with no point is dropped.
 */
export function levelPointsInOrder(order: GrammarTeachingOrder, pointsById: ReadonlyMap<string, GrammarPoint>): Map<number, LevelPoint[]> {
    const byLevel = new Map<number, LevelPoint[]>();
    const placed = new Set<string>();
    const add = (point: GrammarPoint, chapter: ChapterRef | null) => {
        if (placed.has(point.id)) return;
        placed.add(point.id);
        const list = byLevel.get(point.jlptLevel) ?? [];
        list.push({ point, chapter });
        byLevel.set(point.jlptLevel, list);
    };
    order.chapters.forEach((chapter, index) => {
        const ref = { id: chapter.id, title: chapter.title, number: index + 1 };
        for (const id of chapter.points) {
            const point = pointsById.get(id);
            if (point) add(point, ref);
        }
    });
    for (const point of pointsById.values()) add(point, null);
    return byLevel;
}

/**
 * One page's points under their headings, in order: a run of points of one chapter is one group.
 * `before` is the chapter of the point just before the page (the previous page's last), so a
 * chapter cut by the page break is marked continued.
 */
export function groupByChapter<T>(entries: readonly { chapter: ChapterRef | null; item: T }[], before: ChapterRef | null = null): LevelPageGroup<T>[] {
    const groups: LevelPageGroup<T>[] = [];
    for (const { chapter, item } of entries) {
        const last = groups.at(-1);
        if (last && last.chapter?.id === chapter?.id) {
            last.items.push(item);
            continue;
        }
        const continued = groups.length === 0 && chapter !== null && before?.id === chapter.id;
        groups.push({ chapter, continued, items: [item] });
    }
    return groups;
}

/**
 * The group the app panel follows: the first whose end is at least `rows` rows down the page, so
 * the panel is always below the list's first screen (lib/budgets.ts, FIRST_SCREEN_ROWS), never
 * above it; the last group on a page shorter than that.
 */
export function panelAfterGroup(groups: readonly { items: readonly unknown[] }[], rows: number): number {
    let seen = 0;
    for (const [index, group] of groups.entries()) {
        seen += group.items.length;
        if (seen >= rows) return index;
    }
    return groups.length - 1;
}

/** The example a level page shows under a point: its first curated one, else its first from the corpus. */
export function levelExampleOf(point: GrammarPoint, mined: readonly GrammarExample[] | null): GrammarExample | undefined {
    return point.examples.at(0) ?? mined?.at(0);
}
