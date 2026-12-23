/** A record kept in a dated log in progress (a mix-up, a grammar mistake): when it happened, in epoch milliseconds. */
export interface Dated {
    date: number;
}

/** Oldest first, capped to the newest `limit`. */
export function cappedLog<T extends Dated>(records: readonly T[], limit: number): T[] {
    const sorted = [...records].sort((a, b) => a.date - b.date);
    return sorted.slice(Math.max(0, sorted.length - limit));
}

/**
 * Drive merge of two logs: a union keyed by `key`, so neither device loses a record, capped.
 * Undefined when neither side has any, so progress that never wrote one keeps no field at all.
 */
export function unionLog<T extends Dated>(local: readonly T[] | undefined, remote: readonly T[] | undefined, key: (record: T) => string, limit: number): T[] | undefined {
    if (!local && !remote) return undefined;
    const byKey = new Map<string, T>();
    for (const record of [...(local ?? []), ...(remote ?? [])]) {
        if (!byKey.has(key(record))) byKey.set(key(record), record);
    }
    return cappedLog([...byKey.values()], limit);
}
