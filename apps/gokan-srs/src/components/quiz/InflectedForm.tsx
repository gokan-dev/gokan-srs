import { Ruby } from "../Ruby";
import { endingRuns, splitAtEnding } from "../../utils/stemEnding.utils";
import { hasKanji } from "../../utils/kanji.utils";

interface InflectedFormProps {
    /** The form shown (書かない, or the dictionary form 書く). */
    written: string;
    /** Its reading, as furigana over the stem. */
    reading?: string;
    /** Its ending (stemChange): underlined, the stem left plain. */
    ending: string;
    tone?: "text-secondary" | "text-tertiary";
}

/**
 * A conjugated form with its changed ending underlined (書|かない), so the change is
 * seen rather than stated. Neutral emphasis: the text keeps its colour, and the
 * underline is the only mark (docs/DESIGN_SYSTEM.md, the stem and the ending).
 */
export function InflectedForm({ written, reading, ending, tone }: InflectedFormProps) {
    const parts = splitAtEnding(written, reading, ending);
    // A reading that cannot be split at the ending still belongs over the word: the
    // reading is worth more than the underline (a reading error must stay visible).
    if (reading && reading !== written && !parts.stemReading && hasKanji(parts.stem)) {
        return <Ruby text={written} reading={reading} tone={tone} />;
    }
    // A long form wraps only where the stem meets the ending (来 / させられる): a break inside the
    // ending would split the very change the underline shows (a lone る under its own underline).
    // An ending too long for a phone's column (ませんでした) breaks only at its middle (ません / でした,
    // endingRuns), so it never overflows and never leaves one kana alone under its underline.
    const stem = <Ruby text={parts.stem} reading={parts.stemReading} tone={tone} />;
    return (
        <>
            {hasKanji(parts.stem) ? stem : <span className="whitespace-nowrap">{stem}</span>}
            {parts.ending && (
                <span data-ending className="underline decoration-1 underline-offset-[6px]">
                    {endingRuns(parts.ending).map((run, i) => <span key={i} className="whitespace-nowrap">{run}</span>)}
                </span>
            )}
        </>
    );
}
