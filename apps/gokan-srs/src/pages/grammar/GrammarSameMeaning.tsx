import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { grammarHeading, type GrammarPoint } from "@gokan/dataset-schema";
import { MixedText } from "../../components/MixedText";
import { GrammarService } from "../../services/grammar.service";
import { useAsyncData } from "../../hooks/useAsyncData";
import { grammarPath } from "../../utils/navigation.utils";
import { byFormality, formalitiesDiffer, FORMALITY_LABEL } from "../../utils/grammarFormality.utils";

/** A point as a list names it: its pattern, the part a learner says ("Verb える／られる"), not its name. */
function patternOf(point: GrammarPoint): string {
    const heading = grammarHeading(point);
    return heading.pattern ?? heading.title;
}

/**
 * The end of a lesson (issue #361): the grammar points with the same meaning (`family.sameMeaning`
 * only, never every related point: ないでください is related to てください and means the opposite),
 * the current one in bold and the others grey links, each with how formal it sounds when that is
 * what tells them apart. A point with none says how it differs from similar points instead
 * (`usageNote`), or nothing. `frame` draws the section and its heading, as the card or the page
 * sets them.
 */
export function GrammarSameMeaning({ point, frame }: { point: GrammarPoint; frame: (heading: string, content: ReactNode) => ReactNode }) {
    const ids = point.family?.sameMeaning ?? [];
    const load = useAsyncData(ids.length > 0 ? `same-meaning:${point.id}:${ids.join(',')}` : null, () => GrammarService.loadGrammarPoints(ids));
    const others: GrammarPoint[] = load.data ?? [];

    if (ids.length === 0) {
        return point.usageNote
            ? frame("How it differs from similar points", <p className="type-body"><MixedText text={point.usageNote} /></p>)
            : null;
    }
    if (others.length === 0) return null;

    const list = byFormality([point, ...others]);
    const showFormality = formalitiesDiffer(list);
    return frame("Grammar points with the same meaning", (
        <ul className="space-y-2" data-same-meaning>
            {list.map(p => (
                <li key={p.id} className="flex flex-wrap items-baseline gap-x-3">
                    {p.id === point.id
                        ? <span className="min-w-0 break-words font-sans text-base text-primary font-semibold" aria-current="true"><MixedText text={patternOf(p)} /></span>
                        : <Link to={grammarPath(p.id)} className="min-w-0 break-words font-sans text-base text-secondary hover:text-primary transition-colors"><MixedText text={patternOf(p)} /></Link>}
                    {showFormality && p.formalityLevel && <span className="type-meta shrink-0">{FORMALITY_LABEL[p.formalityLevel]}</span>}
                </li>
            ))}
        </ul>
    ));
}
