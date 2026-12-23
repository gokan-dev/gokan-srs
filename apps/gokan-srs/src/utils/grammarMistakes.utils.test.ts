import { describe, expect, it } from 'vitest';
import { GRAMMAR_MISTAKE_LIMIT, appendGrammarMistakes, grammarMistakeKey, mergeGrammarMistakes, repeatedCauses, timesLabel } from './grammarMistakes.utils';
import { grammarMistakeRecord } from '../test/fixtures';

describe('grammarMistakeKey', () => {
    it('tells records apart by point, answer and date', () => {
        const base = grammarMistakeRecord();
        expect(grammarMistakeKey(base)).toBe(grammarMistakeKey({ ...base }));
        expect(grammarMistakeKey(base)).not.toBe(grammarMistakeKey({ ...base, date: base.date + 1 }));
        expect(grammarMistakeKey(base)).not.toBe(grammarMistakeKey({ ...base, answer: '読めない' }));
    });
});

describe('appendGrammarMistakes', () => {
    it('keeps the newest records, oldest first', () => {
        const existing = Array.from({ length: GRAMMAR_MISTAKE_LIMIT }, (_, i) => grammarMistakeRecord({ date: i }));
        const next = appendGrammarMistakes(existing, [grammarMistakeRecord({ date: GRAMMAR_MISTAKE_LIMIT })]);
        expect(next).toHaveLength(GRAMMAR_MISTAKE_LIMIT);
        expect(next[0].date).toBe(1);
        expect(appendGrammarMistakes(undefined, [grammarMistakeRecord({ date: 2 }), grammarMistakeRecord({ date: 1 })]).map(r => r.date)).toEqual([1, 2]);
    });
});

describe('mergeGrammarMistakes (Drive)', () => {
    it('loses nothing from either device, and lists each record once', () => {
        const a = grammarMistakeRecord({ date: 1 });
        const b = grammarMistakeRecord({ date: 2, answer: '読めない', expected: '読まない' });
        const c = grammarMistakeRecord({ date: 3, cause: 'sound:つ:た:ない', answer: 'まったない', expected: '待たない' });
        expect(mergeGrammarMistakes([a, b], [{ ...b }, c])).toEqual([a, b, c]);
        expect(mergeGrammarMistakes(undefined, undefined)).toBeUndefined();
    });
});

describe('repeatedCauses (a point page lists what repeats)', () => {
    it('lists the causes named twice or more, most frequent first, each answer once, newest first', () => {
        const records = [
            grammarMistakeRecord({ date: 1 }),
            grammarMistakeRecord({ date: 2, answer: '読めない', expected: '読まない' }),
            grammarMistakeRecord({ date: 3 }),
            grammarMistakeRecord({ date: 4, cause: 'sound:つ:た:ない', answer: 'まったない', expected: '待たない' }),
            grammarMistakeRecord({ date: 5, cause: 'sound:つ:た:ない', answer: 'もったない', expected: '持たない' }),
            grammarMistakeRecord({ date: 6, cause: 'stack:ずに:ない', answer: '書かないずに', expected: '書かずに' }),
            grammarMistakeRecord({ date: 7, grammarId: 'n3-025' }),
        ];
        expect(repeatedCauses(records, 'n5-906')).toEqual([
            { cause: 'form:potential>negative', count: 3, last: 3, answers: [{ answer: '書けない', expected: '書かない' }, { answer: '読めない', expected: '読まない' }] },
            { cause: 'sound:つ:た:ない', count: 2, last: 5, answers: [{ answer: 'もったない', expected: '持たない' }, { answer: 'まったない', expected: '待たない' }] },
        ]);
        expect(repeatedCauses(undefined, 'n5-906')).toEqual([]);
    });
});

describe('timesLabel', () => {
    it('counts the times', () => {
        expect(timesLabel(4)).toBe('4 times');
    });
});
