import { Ruby } from "../Ruby";
import { splitAtEnding } from "../../utils/stemEnding.utils";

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
    return (
        <>
            <Ruby text={parts.stem} reading={parts.stemReading} tone={tone} />
            {parts.ending && <span className="underline decoration-1 underline-offset-[6px]">{parts.ending}</span>}
        </>
    );
}
