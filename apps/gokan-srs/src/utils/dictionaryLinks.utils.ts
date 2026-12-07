// Every link from the app into the dictionary: one builder, so no component writes a dictionary
// path by hand. The dictionary is a separate static app on this origin's /dictionary prefix, so
// each is a plain <a> (a full page load), which is also what a crawler follows from the home page.
// A path here must be one the dictionary builds: scripts/appDictionaryLinks.test.ts holds each to
// the dictionary's own URL builders.

import { DICTIONARY_BASE_PATH, FREQUENCY_TIERS, JLPT_LEVELS, KANJI_ORDERS, kanjiOrderSlug, type KanjiOrderId } from '@gokan/dataset-schema';

export const dictionaryPaths = {
    home: (): string => `${DICTIONARY_BASE_PATH}/`,
    /** One kanji book's page: its steps in ranges, and the words each range lets you read. */
    kanjiOrder: (order: KanjiOrderId): string => `${DICTIONARY_BASE_PATH}/kanji/orders/${kanjiOrderSlug(order)}/`,
    vocabJlpt: (level: number): string => `${DICTIONARY_BASE_PATH}/vocab/jlpt-n${level}/`,
    kanjiJlpt: (level: number): string => `${DICTIONARY_BASE_PATH}/kanji/jlpt-n${level}/`,
    grammarJlpt: (level: number): string => `${DICTIONARY_BASE_PATH}/grammar/jlpt-n${level}/`,
    /** The most common words lists' hub. */
    vocabCommon: (): string => `${DICTIONARY_BASE_PATH}/vocab/common/`,
};

/**
 * The Umami event a link into the dictionary carries (`data-umami-event`), its placement beside
 * it: counted by the Umami script itself, as the dictionary counts its links into the app.
 */
export const DICTIONARY_LINK_EVENT = 'dictionary_link';

/** Where on the welcome page a link into the dictionary sits. */
export type DictionaryPlacement =
    | 'welcome-nav'
    | 'welcome-also'
    | 'welcome-closing'
    | 'welcome-footer'
    | 'welcome-kanji-order'
    | 'welcome-jlpt-vocab'
    | 'welcome-jlpt-kanji'
    | 'welcome-jlpt-grammar'
    | 'welcome-common';

/** The attributes that count a link's click under its placement, spread on the <a>. */
export function dictionaryLinkEvent(placement: DictionaryPlacement) {
    return { 'data-umami-event': DICTIONARY_LINK_EVENT, 'data-umami-event-placement': placement };
}

export interface DictionaryListLink {
    label: string;
    /** What a screen reader says when the label alone is ambiguous out of its row ("Words" for "JLPT N5 words"). */
    accessibleName?: string;
    href: string;
    placement: DictionaryPlacement;
}

/**
 * Every kanji book's page, in the picker's order, each named as a learner searches for it
 * (`searchName`: "RTK 1st to 5th editions", where the picker's label has a comma that would read as
 * two links in a list).
 */
export function kanjiOrderLinks(): DictionaryListLink[] {
    return KANJI_ORDERS.map(order => ({ label: order.searchName, href: dictionaryPaths.kanjiOrder(order.id), placement: 'welcome-kanji-order' }));
}

export interface JlptLevelLinks {
    level: number;
    links: DictionaryListLink[];
}

/** Each JLPT level, N5 first, with its vocabulary, kanji and grammar lists. */
export function jlptListLinks(): JlptLevelLinks[] {
    return JLPT_LEVELS.map(level => ({
        level,
        links: [
            { label: 'Words', accessibleName: `JLPT N${level} words`, href: dictionaryPaths.vocabJlpt(level), placement: 'welcome-jlpt-vocab' },
            { label: 'Kanji', accessibleName: `JLPT N${level} kanji`, href: dictionaryPaths.kanjiJlpt(level), placement: 'welcome-jlpt-kanji' },
            { label: 'Grammar', accessibleName: `JLPT N${level} grammar`, href: dictionaryPaths.grammarJlpt(level), placement: 'welcome-jlpt-grammar' },
        ],
    }));
}

/** The most common words lists' hub. */
export function commonWordsLink(): DictionaryListLink {
    return { label: 'Browse by frequency', href: dictionaryPaths.vocabCommon(), placement: 'welcome-common' };
}

/**
 * What the most common words lists hold, their sizes from the tiers the dictionary builds them at,
 * so the sentence cannot name a list that does not exist.
 */
export function commonWordsSummary(): string {
    const size = (top: number) => `the top ${top.toLocaleString('en-US')}`;
    return `The words met most often, in lists from ${size(FREQUENCY_TIERS[0])} to ${size(FREQUENCY_TIERS[FREQUENCY_TIERS.length - 1])}.`;
}

/** Every list the welcome page links, for the test that holds each to a page the dictionary builds. */
export function welcomeListLinks(): DictionaryListLink[] {
    return [...kanjiOrderLinks(), ...jlptListLinks().flatMap(level => level.links), commonWordsLink()];
}
