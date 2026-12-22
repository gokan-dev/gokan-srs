import { LOOKALIKES_SHOWN, lookalikeEnglishRuns, type LookalikeReason } from "@gokan/dataset-schema";

/**
 * Why a look-alike is listed, in a few words (issue #338): the reason's parts, decided by
 * `kanjiLookalikeReason` / `wordLookalikeReason` and worded by `lookalikeEnglishRuns`
 * (`@gokan/dataset-schema`, the dictionary's English too). Neutral metadata, drawn in `type-meta`,
 * its Japanese runs set by `MixedText`: "Same reading ケン · same radical 木", "思 instead of 志 · same sound いし · close in meaning".
 */
export function lookalikeReasonText(reason: readonly LookalikeReason[]): string {
    return lookalikeEnglishRuns(reason).map(run => run.text).join('');
}

/**
 * How a list of `length` look-alikes shows, before (`all` false) and after "Show N more": how many
 * rows, the count beside the title (only while some are hidden: "Show N more" says the rest), and
 * how many are hidden.
 */
export function firstFew(length: number, all: boolean): { shown: number; count: number | undefined; hidden: number } {
    const hidden = all ? 0 : Math.max(0, length - LOOKALIKES_SHOWN);
    return { shown: length - hidden, count: hidden > 0 ? length : undefined, hidden };
}
