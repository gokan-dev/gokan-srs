import { describe, it, expect } from 'vitest';
import { kanjiOrder, orderPositions } from '@gokan/dataset-schema';
import { anyStepCapped, kanjiRanges, orderNameLang, orderNameRun, rangeOfStep, stepHref, wordOrderStep } from './kanjiOrders';
import { localeUrls } from './urls';

describe('orderNameRun', () => {
    it('is plain where the page reads the name, else marked with its language', () => {
        expect(orderNameRun(kanjiOrder('kklc'), 'searchName', 'en')).toBe(kanjiOrder('kklc').searchName);
        expect(orderNameRun(kanjiOrder('kklc'), 'proseName', 'zh-hans')).toEqual({ text: kanjiOrder('kklc').proseName, lang: 'en' });
        expect(orderNameRun(kanjiOrder('maniette'), 'proseName', 'en')).toEqual({ text: kanjiOrder('maniette').proseName, lang: 'fr' });
    });
});

describe('orderNameLang', () => {
    it('reads Maniette\'s title as French, every other order\'s name as English', () => {
        expect(orderNameLang(kanjiOrder('maniette'))).toBe('fr');
        expect(orderNameLang(kanjiOrder('kklc'))).toBe('en');
        expect(orderNameLang(kanjiOrder('jlpt'))).toBe('en');
    });
});

describe('rangeOfStep', () => {
    it('puts a step in its range of 100, the last range cut at the order end', () => {
        expect(rangeOfStep(1, 2300)).toEqual({ first: 1, last: 100 });
        expect(rangeOfStep(100, 2300)).toEqual({ first: 1, last: 100 });
        expect(rangeOfStep(101, 2300)).toEqual({ first: 101, last: 200 });
        expect(rangeOfStep(1945, 1945)).toEqual({ first: 1901, last: 1945 });
    });
});

describe('stepHref', () => {
    it('links a step on the range page that lists it, the last range cut at the order end', () => {
        const urls = localeUrls('en');
        expect(stepHref(urls, 'kklc', 212, 2300)).toBe('/dictionary/kanji/orders/kklc/201-300/#step-212');
        expect(stepHref(urls, 'henshall', 1945, 1945)).toBe('/dictionary/kanji/orders/henshall/1901-1945/#step-1945');
    });
});

describe('kanjiRanges', () => {
    const ORDER = ['一', '日', '学', '生', '海'];

    it('cuts the order into ranges, each step with the words it unlocks', () => {
        const ranges = kanjiRanges(ORDER, { 2: ['ichinichi', 'nichi'], 4: ['gakusei'] }, 2);
        expect(ranges.map(range => [range.first, range.last, range.wordCount])).toEqual([[1, 2, 2], [3, 4, 1], [5, 5, 0]]);
        expect(ranges[0].steps).toEqual([
            { step: 1, character: '一', wordIds: [] },
            { step: 2, character: '日', wordIds: ['ichinichi', 'nichi'] },
        ]);
        expect(ranges[2].steps).toEqual([{ step: 5, character: '海', wordIds: [] }]);
    });

    it('agrees with rangeOfStep about where every step falls', () => {
        for (const range of kanjiRanges(ORDER, {}, 2)) {
            for (const { step } of range.steps) expect(rangeOfStep(step, ORDER.length, 2)).toEqual({ first: range.first, last: range.last });
        }
    });

    it('has no range for an empty order', () => {
        expect(kanjiRanges([], {})).toEqual([]);
    });
});

describe('anyStepCapped', () => {
    it('is true when a step lists fewer words than it unlocks, false when every step lists them all', () => {
        expect(anyStepCapped([{ words: ['a'], total: 1 }, { words: ['b', 'c'], total: 7 }])).toBe(true);
        expect(anyStepCapped([{ words: ['a'], total: 1 }, { words: [], total: 0 }])).toBe(false);
        expect(anyStepCapped([])).toBe(false);
    });
});

describe('wordOrderStep', () => {
    const kklc = { order: kanjiOrder('kklc'), positions: orderPositions(['一', '日', '学', '生']) };
    const rtk = { order: kanjiOrder('rtk'), positions: orderPositions(['海', '一', '日']) };
    const orders = [kklc, rtk];

    it('names the first order that teaches it, at the step of its last kanji', () => {
        expect(wordOrderStep({ containedKanji: ['学', '生'] }, orders)).toEqual({ order: kklc.order, step: 4 });
        expect(wordOrderStep({ containedKanji: ['海', '日'] }, orders)).toEqual({ order: rtk.order, step: 3 });
    });

    it('is none when no order unlocks it', () => {
        expect(wordOrderStep({ containedKanji: [] }, orders)).toBeNull();
        expect(wordOrderStep({ containedKanji: ['日'], usuallyKana: true }, orders)).toBeNull();
        expect(wordOrderStep({ containedKanji: ['海', '学'] }, orders)).toBeNull();
    });
});

