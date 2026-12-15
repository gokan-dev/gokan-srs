import type { Kanji, KanjiLookalike, LookalikeRoute, VocabLookalike } from "@gokan/dataset-schema";

/**
 * Why a look-alike is listed, in a few words (issue #338): what to watch for when telling the two
 * apart. Neutral metadata, drawn in `type-meta`, its Japanese runs set by `MixedText`.
 */

/** How the route that admitted a kanji pair reads; `reading` says nothing its flag does not. */
const ROUTE_REASON: Record<LookalikeRoute, string | null> = {
    visual: 'similar shape',
    identical: 'same strokes',
    sharedPart: 'shared part',
    reading: null,
};

/** "Same reading ケン · same radical 木". */
function line(parts: readonly (string | null | false)[]): string {
    const text = parts.filter((part): part is string => typeof part === 'string' && part !== '').join(' · ');
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * A kanji look-alike's reason line on `kanji`'s page. `other` is the look-alike's own file, when
 * loaded: it names the reading and the radical the two share (the entry carries only flags).
 */
export function kanjiLookalikeReason(kanji: Pick<Kanji, 'readings' | 'radical'>, entry: KanjiLookalike, other?: Pick<Kanji, 'readings' | 'radical'> | null): string {
    const shared = other ? kanji.readings.on.filter(reading => other.readings.on.includes(reading)) : [];
    const radical = kanji.radical && other?.radical?.character === kanji.radical.character ? kanji.radical.character : null;
    return line([
        ROUTE_REASON[entry.route],
        entry.sharedReading === true && (shared.length > 0 ? `same reading ${shared.join('、')}` : 'same reading'),
        entry.radicalOnly === true && (radical ? `same radical ${radical}` : 'same radical'),
        entry.sharedMeaning === true && 'close in meaning',
    ]);
}

/**
 * A word look-alike's reason line: "思 instead of 志 · same sound いし · close in meaning".
 * `synonymIds` are the page's word's listed synonyms (`listedSynonymsOf`): a pair is read the
 * way the Synonyms card and grading read it, not from the entry's own copy of that flag.
 */
export function wordLookalikeReason(entry: VocabLookalike, synonymIds: ReadonlySet<string>): string {
    const [own, other] = entry.kanji;
    return line([
        `${other} instead of ${own}`,
        entry.homophone === true ? `same sound ${entry.r}` : entry.closeReading === true && 'similar sound',
        synonymIds.has(entry.id) && 'close in meaning',
    ]);
}

/** Shown before "Show N more": a list runs to 23, and the first few are the likeliest mix-ups. */
export const LOOKALIKES_SHOWN = 3;

/**
 * How a list of `length` look-alikes shows, before (`all` false) and after "Show N more": how many
 * rows, the count beside the title (only while some are hidden: "Show N more" says the rest), and
 * how many are hidden.
 */
export function firstFew(length: number, all: boolean): { shown: number; count: number | undefined; hidden: number } {
    const hidden = all ? 0 : Math.max(0, length - LOOKALIKES_SHOWN);
    return { shown: length - hidden, count: hidden > 0 ? length : undefined, hidden };
}
