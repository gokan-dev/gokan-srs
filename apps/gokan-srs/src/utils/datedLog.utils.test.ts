import { describe, expect, it } from 'vitest';
import { cappedLog, unionLog } from './datedLog.utils';

const record = (date: number, id = 'a') => ({ date, id });

describe('cappedLog', () => {
    it('sorts oldest first and keeps the newest', () => {
        expect(cappedLog([record(3), record(1), record(2)], 2).map(r => r.date)).toEqual([2, 3]);
    });
});

describe('unionLog', () => {
    const key = (r: { date: number; id: string }) => `${r.id}:${r.date}`;

    it('keeps each record once, from either side', () => {
        expect(unionLog([record(1), record(2)], [record(2), record(3, 'b')], key, 10)).toEqual([record(1), record(2), record(3, 'b')]);
    });

    it('stays absent when neither side has any', () => {
        expect(unionLog(undefined, undefined, key, 10)).toBeUndefined();
        expect(unionLog([], undefined, key, 10)).toEqual([]);
    });
});
