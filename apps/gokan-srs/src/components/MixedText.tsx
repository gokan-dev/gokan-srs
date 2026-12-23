import { japaneseRuns } from "@gokan/dataset-schema";

/** The English word a hyphen joins to the Japanese run before it (ない-form): read as one name. */
const JOINED_WORD = /^-[\p{L}]+/u;

/**
 * Text that mixes English and Japanese (a lesson title, a contrast case's guidance), each
 * Japanese run in a Japanese face: an English face (the page title's Source Serif 4, Inter)
 * either has no CJK glyphs or draws them only by fallback, with its own metrics around them.
 * `unbroken`: each Japanese run stays on one line (a synonym's nuance line in a list row names
 * words and short phrases, 帽子を取る, which a wrap would split), and with it the English word a
 * hyphen joins to it, so a form's name (ない-form) never breaks at its hyphen; for short runs only.
 */
export function MixedText({ text, unbroken = false }: { text: string; unbroken?: boolean }) {
    const runs = japaneseRuns(text);
    return runs.map((run, i) => {
        // The start of an English run already drawn with the Japanese run before it.
        const before = runs[i - 1];
        const taken = unbroken && !run.japanese && before?.japanese ? JOINED_WORD.exec(run.text)?.[0] ?? '' : '';
        if (!run.japanese) return run.text.slice(taken.length);
        const japanese = <span key={i} className={unbroken ? 'font-gothic whitespace-nowrap' : 'font-gothic'} lang="ja">{run.text}</span>;
        const next = runs[i + 1];
        const joined = unbroken && next && !next.japanese ? JOINED_WORD.exec(next.text)?.[0] : undefined;
        if (!joined) return japanese;
        return <span key={i} className="whitespace-nowrap"><span className="font-gothic" lang="ja">{run.text}</span>{joined}</span>;
    });
}
