import type { GrammarMistakeRecord } from '../models/grammarMistake.model';
import { cappedLog, unionLog } from './datedLog.utils';

/** The newest records kept: a point's repeated causes need only the recent ones, and a record is a few dozen bytes. */
export const GRAMMAR_MISTAKE_LIMIT = 500;

/** A cause is shown on its point's page once it was named this many times: once is a slip, twice a pattern. */
export const REPEATED_MISTAKE_MIN = 2;

/** The answers listed under a repeated cause, newest first. */
const SHOWN_ANSWERS = 3;

/** What identifies a record across devices: the point, the answer typed, and when. */
export function grammarMistakeKey(record: GrammarMistakeRecord): string {
    return `${record.grammarId}\u0000${record.answer}\u0000${record.date}`;
}

/** The list with new records added, capped. */
export function appendGrammarMistakes(existing: GrammarMistakeRecord[] | undefined, added: GrammarMistakeRecord[]): GrammarMistakeRecord[] {
    return cappedLog([...(existing ?? []), ...added], GRAMMAR_MISTAKE_LIMIT);
}

/** Drive merge: a union keyed by grammarMistakeKey, so neither device loses a record. */
export function mergeGrammarMistakes(local: GrammarMistakeRecord[] | undefined, remote: GrammarMistakeRecord[] | undefined): GrammarMistakeRecord[] | undefined {
    return unionLog(local, remote, grammarMistakeKey, GRAMMAR_MISTAKE_LIMIT);
}

/** A cause named more than once on a point's cards. */
export interface RepeatedCause {
    cause: string;
    count: number;
    /** When it was last named, epoch milliseconds. */
    last: number;
    /** What was typed for what, newest first, each pair once. */
    answers: { answer: string; expected: string }[];
}

/** A point's causes named at least REPEATED_MISTAKE_MIN times, most frequent first, then most recent. */
export function repeatedCauses(records: readonly GrammarMistakeRecord[] | undefined, grammarId: string): RepeatedCause[] {
    const byCause = new Map<string, GrammarMistakeRecord[]>();
    for (const record of records ?? []) {
        if (record.grammarId !== grammarId) continue;
        byCause.set(record.cause, [...(byCause.get(record.cause) ?? []), record]);
    }
    return [...byCause].flatMap(([cause, list]): RepeatedCause[] => {
        if (list.length < REPEATED_MISTAKE_MIN) return [];
        const newest = [...list].sort((a, b) => b.date - a.date);
        const answers: RepeatedCause['answers'] = [];
        for (const { answer, expected } of newest) {
            if (!answers.some(a => a.answer === answer && a.expected === expected)) answers.push({ answer, expected });
        }
        return [{ cause, count: list.length, last: newest[0].date, answers: answers.slice(0, SHOWN_ANSWERS) }];
    }).sort((a, b) => b.count - a.count || b.last - a.last);
}

/** "2 times", "4 times": a repeated cause is never once. */
export function timesLabel(count: number): string {
    return `${count} times`;
}
