/**
 * Shared test fixtures for the dictionary. Tests build dataset objects here rather than
 * declaring their own copy, so a schema change updates one factory (AGENTS.md, No duplication).
 */
import { KANJI_ORDERS, type GrammarExample, type GrammarPoint, type Kanji, type Sentence, type Vocabulary } from '@gokan/dataset-schema';
import type { LinkedText, Messages } from '../lib/messages';
import type { WordText } from '../lib/types';

/** 思う, a common verb with two glosses. */
export function vocabulary(overrides: Partial<Vocabulary> = {}): Vocabulary {
    return {
        id: '1589350',
        writtenForm: { kanji: '思う', alternatives: [], containedKanji: ['思'] },
        reading: { primary: 'おもう', alternatives: [] },
        frequency: { kanjiRank: 1 },
        progression: { kklcStep: 1 },
        senses: [
            { pos: ['v5u'], misc: { rawTags: [] }, glosses: ['to think', 'to consider'], related: { compounds: [] } },
        ],
        isCommon: true,
        ...overrides,
    };
}

/** ～を問わず, an N2 construction whose explanation quotes its English equivalents. */
export function grammarPoint(overrides: Partial<GrammarPoint> = {}): GrammarPoint {
    return {
        id: 'n2-169',
        title: '～を問わず',
        romaji: '〜wo towazu',
        jlptLevel: 2,
        shortExplanation: "Means 'regardless of' or 'irrespective of'.",
        longExplanation: 'Used to say that something holds whatever the value of the noun.',
        formation: 'Noun + を問わず',
        kind: 'construction',
        examples: [],
        ...overrides,
    };
}

/** A grammar example: 毎日勉強するように, its pattern the third word. */
export function grammarExample(overrides: Partial<GrammarExample> = {}): GrammarExample {
    return {
        jp: '毎日勉強するようにしています。',
        romaji: 'Mainichi benkyou suru you ni shite imasu.',
        en: 'I make a point of studying every day.',
        words: [
            { surface: '毎日', vocabId: '1584970', reading: 'まいにち' },
            { surface: '勉強する', vocabId: '1508870', reading: 'べんきょうする' },
            { surface: 'ようにしています', vocabId: null },
            { surface: '。', vocabId: null },
        ],
        patternWordIndices: [2],
        ...overrides,
    };
}

/** 学, an N5 kanji, as KANJIDIC2 and KRADFILE describe it. */
export function kanji(overrides: Partial<Kanji> = {}): Kanji {
    return {
        character: '学',
        steps: { kklc: 99, rtk: 346, jlpt: 5 },
        frequency: 63,
        newspaperFrequency: 63,
        meanings: ['study', 'learning', 'science'],
        readings: { on: ['ガク'], kun: ['まな.ぶ'], nanori: ['たか'] },
        strokeCount: 8,
        grade: 1,
        radical: { number: 39, character: '子' },
        components: ['子', '⺌', '冖'],
        ...overrides,
    };
}

/** A sentence containing 思う (and 私), with one translation. */
export function sentence(overrides: Partial<Sentence> = {}): Sentence {
    return {
        id: 's1',
        original: '私はそう思う。',
        en: [{ id: 'e1', text: 'I think so.' }],
        vocabIds: ['1589350', '1311110'],
        matches: {
            '1311110': [{ start: 0, length: 1, reading: 'わたし' }],
            '1589350': [{ start: 4, length: 2, reading: 'おもう' }],
        },
        ...overrides,
    };
}

/** 思う's text in Chinese: one Chinese Wiktionary definition with two senses, and two equivalents. */
export function wordText(overrides: Partial<WordText> = {}): WordText {
    return {
        definitions: [{
            id: 'd1', role: 'definition', source: { source: 'zhwiktionary', ref: '思う' }, match: 'spelling+reading', status: 'imported',
            senses: [{ glosses: ['想', '认为'] }, { glosses: ['思念'] }],
        }],
        equivalents: [
            { text: '想', sources: [{ source: 'jawiktionary', ref: '思う' }] },
            { text: '认为', sources: [{ source: 'wikidata', ref: 'Q1' }] },
            { text: '思考', sources: [{ source: 'jawiktionary', ref: '思う' }] },
        ],
        ...overrides,
    };
}

/**
 * A catalog's "In Gokan SRS" copy for every kanji order (a range page's, an order page's), one line
 * each, a marked run written {lang:text}: what the catalog tests snapshot, so all eleven orders are read.
 */
export function appCopyPerOrder(messages: Messages): string {
    const shown = (text: LinkedText) => text.map(part => (typeof part === 'string' ? part : part.lang ? `{${part.lang}:${part.text}}` : part.text)).join('');
    return KANJI_ORDERS.map(order => {
        const at = { order, step: 1234 };
        const copies = [messages.studyWays.appRange(at), messages.studyWays.appOrder(order)];
        return [`${order.id}:`, ...copies.map(copy => `  ${shown(copy.text)} [${copy.action}]`)].join('\n');
    }).join('\n');
}

/**
 * The placements of a rendered page's links into the app (`data-umami-event-placement`), in page
 * order: how a test holds that a word, kanji or grammar page has no way in but the footer's (#327).
 */
export function appLinkPlacements(markup: string): string[] {
    return Array.from(markup.matchAll(/data-umami-event="app_link"[^>]*?data-umami-event-placement="([^"]*)"/g), match => match[1]);
}
