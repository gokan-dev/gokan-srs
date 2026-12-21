import { describe, expect, it } from "vitest";
import { kanjiLookalikeReason as kanjiReason, LOOKALIKES_SHOWN, wordLookalikeReason as wordReason, type KanjiLookalike, type VocabLookalike } from "@gokan/dataset-schema";
import { kanji } from "../test/fixtures";
import { firstFew, lookalikeReasonText } from "./lookalike.utils";

// The shared reasons (@gokan/dataset-schema, tested there) as this app words them.
const kanjiLookalikeReason = (...args: Parameters<typeof kanjiReason>) => lookalikeReasonText(kanjiReason(...args));
const wordLookalikeReason = (...args: Parameters<typeof wordReason>) => lookalikeReasonText(wordReason(...args));

const 検 = kanji({ character: '検', readings: { on: ['ケン'], kun: ['しら.べる'], nanori: [] }, radical: { number: 75, character: '木' } });

function kanjiEntry(overrides: Partial<KanjiLookalike> = {}): KanjiLookalike {
    return { character: '権', look: 0.6, mixup: 0.7, route: 'reading', ...overrides };
}

function wordEntry(overrides: Partial<VocabLookalike> = {}): VocabLookalike {
    return { id: '1156610', w: '意思', r: 'いし', look: 0.7, mixup: 0.86, route: 'reading', kanji: ['志', '思'], f: 1888, ...overrides };
}

describe('lookalikeReasonText, a kanji pair', () => {
    it('names the reading and the radical the two share, from the other kanji\'s file', () => {
        const 権 = kanji({ character: '権', readings: { on: ['ケン', 'ゴン'], kun: [], nanori: [] }, radical: { number: 75, character: '木' } });
        expect(kanjiLookalikeReason(検, kanjiEntry({ sharedReading: true, radicalOnly: true }), 権)).toBe('Same reading ケン · same radical 木');
    });

    it('leads with the route, and says close in meaning from its flag', () => {
        const 験 = kanji({ character: '験', readings: { on: ['ケン', 'ゲン'], kun: [], nanori: [] } });
        expect(kanjiLookalikeReason(検, kanjiEntry({ character: '験', route: 'sharedPart', sharedReading: true, sharedMeaning: true }), 験))
            .toBe('Shared part · same reading ケン · close in meaning');
        expect(kanjiLookalikeReason(検, kanjiEntry({ route: 'visual' }))).toBe('Similar shape');
        expect(kanjiLookalikeReason(検, kanjiEntry({ route: 'identical' }))).toBe('Same strokes');
    });

    it('keeps the flags without their kana before the other kanji has loaded', () => {
        expect(kanjiLookalikeReason(検, kanjiEntry({ sharedReading: true, radicalOnly: true }), null)).toBe('Same reading · same radical');
    });
});

describe('lookalikeReasonText, a word pair', () => {
    it('names the kanji that differs, then the sound, and the meaning when the words are listed synonyms', () => {
        expect(wordLookalikeReason(wordEntry({ homophone: true }), new Set(['1156610']))).toBe('思 instead of 志 · same sound いし · close in meaning');
    });

    it('says a close reading without naming it', () => {
        expect(wordLookalikeReason(wordEntry({ w: '聞ける', r: 'きける', kanji: ['開', '聞'], closeReading: true }), new Set())).toBe('聞 instead of 開 · similar sound');
    });
});

describe('firstFew', () => {
    it('shows the first few with the count beside the title while some are hidden', () => {
        expect(firstFew(8, false)).toEqual({ shown: LOOKALIKES_SHOWN, count: 8, hidden: 8 - LOOKALIKES_SHOWN });
    });

    it('drops the count once Show N more has revealed them all', () => {
        expect(firstFew(8, true)).toEqual({ shown: 8, count: undefined, hidden: 0 });
    });

    it('shows a short list whole with no count', () => {
        expect(firstFew(LOOKALIKES_SHOWN, false)).toEqual({ shown: LOOKALIKES_SHOWN, count: undefined, hidden: 0 });
    });
});
