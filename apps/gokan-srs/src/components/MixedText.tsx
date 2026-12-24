import type { ReactNode } from "react";
import { japaneseRuns } from "@gokan/dataset-schema";

/** The English word a hyphen joins to the Japanese run before it (ない-form): read as one name. */
const JOINED_WORD = /^-[\p{L}]+/u;
/** An English word made of hyphenated parts (causative-passive): read as one name. */
const HYPHENATED_WORD = /[\p{L}]+(?:-[\p{L}]+)+/gu;

/** An English run with each hyphenated word on one line. */
function unbrokenEnglish(text: string, key: number) {
    const parts: ReactNode[] = [];
    let last = 0;
    for (const match of text.matchAll(HYPHENATED_WORD)) {
        parts.push(text.slice(last, match.index));
        parts.push(<span key={`${key}-${match.index}`} className="whitespace-nowrap">{match[0]}</span>);
        last = match.index + match[0].length;
    }
    parts.push(text.slice(last));
    return parts.filter((part) => part !== '');
}

/**
 * Text that mixes English and Japanese (a lesson title, a contrast case's guidance), each
 * Japanese run in a Japanese face: an English face (the page title's Source Serif 4, Inter)
 * either has no CJK glyphs or draws them only by fallback, with its own metrics around them.
 * `unbroken`: each Japanese run stays on one line (a synonym's nuance line in a list row names
 * words and short phrases, 帽子を取る, which a wrap would split), and with it the English word a
 * hyphen joins to it, and each hyphenated English word, so a form's name never breaks at its hyphen,
 * whether Japanese (ない-form) or English (causative-passive); for short runs only.
 */
export function MixedText({ text, unbroken = false }: { text: string; unbroken?: boolean }) {
    const runs = japaneseRuns(text);
    return runs.map((run, i) => {
        // The start of an English run already drawn with the Japanese run before it.
        const before = runs[i - 1];
        const taken = unbroken && !run.japanese && before?.japanese ? JOINED_WORD.exec(run.text)?.[0] ?? '' : '';
        if (!run.japanese) return unbroken ? unbrokenEnglish(run.text.slice(taken.length), i) : run.text;
        const japanese = <span key={i} className={unbroken ? 'font-gothic whitespace-nowrap' : 'font-gothic'} lang="ja">{run.text}</span>;
        const next = runs[i + 1];
        const joined = unbroken && next && !next.japanese ? JOINED_WORD.exec(next.text)?.[0] : undefined;
        if (!joined) return japanese;
        return <span key={i} className="whitespace-nowrap"><span className="font-gothic" lang="ja">{run.text}</span>{joined}</span>;
    });
}
