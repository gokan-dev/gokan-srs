// A look-alike's reason line (#352) for a catalog in another language than English (./zh-hans.ts):
// the shared parts (`kanjiLookalikeReason`, `wordLookalikeReason` in @gokan/dataset-schema, the
// app's too) each worded by the catalog, joined as the app joins them. English is worded once, for
// both apps, by the package's `lookalikeEnglishRuns` (./en.ts). Apart from ./index.ts, as ./linkedList.ts.

import type { LookalikeReason } from '@gokan/dataset-schema';
import type { LinkedText } from './index';

/** A Japanese run inside the line, which is in the page's language. */
export const japanese = (text: string) => ({ text, lang: 'ja' });

/**
 * The parts, each worded by `word`, joined by a middle dot as the app's line ("Similar shape · same
 * reading ケン"), the plain runs next to each other joined into one.
 */
export function lookalikeReasonLine(reason: readonly LookalikeReason[], word: (part: LookalikeReason) => LinkedText): LinkedText {
    const line: LinkedText[number][] = [];
    for (const run of reason.flatMap((part, index) => [...(index === 0 ? [] : [' · ']), ...word(part)])) {
        const last = line.at(-1);
        if (typeof run === 'string' && typeof last === 'string') line[line.length - 1] = last + run;
        else line.push(run);
    }
    return line;
}
