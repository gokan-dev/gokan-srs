// Pure helpers behind the kanji list per JLPT level (#294, /kanji/jlpt-n5/): each level's kanji in
// the order the JLPT kanji order gives them (the most common first), and what a row shows of one.
// Kept out of lib/server/pages.ts and the page component so which kanji is on which level's list,
// in which order, and which words and steps its row names, is unit-tested.

import { isKanjiOrderId, kanjiBookPositions, kunReadingLabel, type Kanji, type KanjiOrderId, type KanjiOrderList } from '@gokan/dataset-schema';
import { rangeOfStep, type StepRange } from './kanjiOrders';
import type { VocabSummary } from './types';

/** A row's common words: two, the most frequent, so a row stays a row. */
export const KANJI_ROW_WORDS = 2;

/**
 * The books a row gives the kanji's step in: the two most followed (KANJI_ORDERS' first books),
 * each linked to its step on its range page. The kanji's own page lists every book.
 */
export const KANJI_ROW_BOOKS: readonly KanjiOrderId[] = ['kklc', 'rtk'];

/** A kanji's step in one book, as a level row links it: "KKLC 13", to that step's range page. */
export interface KanjiRowBook {
    order: KanjiOrderId;
    /** The order's short label: "KKLC". */
    label: string;
    position: number;
    /** The range page holding the step. */
    range: StepRange;
}

/** One kanji as a level list shows it (pages/KanjiJlptPage.svelte). */
export interface KanjiLevelRow {
    character: string;
    meanings: string[];
    on: string[];
    /** As both apps show a kun reading: まな(ぶ) (kunReadingLabel). */
    kun: string[];
    /** Its most frequent words written with it, at most KANJI_ROW_WORDS. */
    words: VocabSummary[];
    /** Its step in each of KANJI_ROW_BOOKS that teaches it, in that order. */
    books: KanjiRowBook[];
}

/**
 * Every kanji with a JLPT level under its level, in the JLPT kanji order (`jlptOrder`, the order
 * KANJI_ORDERS' `jlpt` defines: N5 first, the most common first within a level), so the top of a
 * level's list is the next useful kanji. A kanji with a level that order leaves out comes after
 * those it lists, in `kanji`'s order, so every kanji with a level is on exactly one list, its own.
 */
export function kanjiByLevel(kanji: readonly Kanji[], jlptOrder: KanjiOrderList): Map<number, Kanji[]> {
    const position = new Map(jlptOrder.map((character, index) => [character, index]));
    const ranked = kanji
        .map((entry, index) => ({ entry, rank: position.get(entry.character) ?? jlptOrder.length + index }))
        .sort((a, b) => a.rank - b.rank);
    const byLevel = new Map<number, Kanji[]>();
    for (const { entry } of ranked) {
        const level = entry.steps.jlpt;
        if (level === undefined) continue;
        const list = byLevel.get(level) ?? [];
        list.push(entry);
        byLevel.set(level, list);
    }
    return byLevel;
}

/**
 * A kanji's row: its meanings and readings, its first `KANJI_ROW_WORDS` words written with it
 * (`wordIds` is the kanji's words most frequent first, index/kanji-vocab.json; a word learned in
 * kana, whose headword does not show the kanji, is passed over), and its step in each row book,
 * with the range page that holds it (`orderLengths`: each order's length, as a kanji page has it).
 */
export function kanjiLevelRow(kanji: Kanji, wordIds: readonly string[], summaryById: ReadonlyMap<string, VocabSummary>, orderLengths: ReadonlyMap<KanjiOrderId, number>): KanjiLevelRow {
    const words: VocabSummary[] = [];
    for (const id of wordIds) {
        if (words.length === KANJI_ROW_WORDS) break;
        const summary = summaryById.get(id);
        if (summary?.word.includes(kanji.character)) words.push(summary);
    }
    const books = kanjiBookPositions(kanji).flatMap(({ book, name, label, position }): KanjiRowBook[] => {
        if (!isKanjiOrderId(book) || !KANJI_ROW_BOOKS.includes(book)) return [];
        const length = orderLengths.get(book);
        return length === undefined ? [] : [{ order: book, label: label ?? name, position, range: rangeOfStep(position, length) }];
    });
    books.sort((a, b) => KANJI_ROW_BOOKS.indexOf(a.order) - KANJI_ROW_BOOKS.indexOf(b.order));
    return { character: kanji.character, meanings: kanji.meanings, on: kanji.readings.on, kun: kanji.readings.kun.map(kunReadingLabel), words, books };
}
