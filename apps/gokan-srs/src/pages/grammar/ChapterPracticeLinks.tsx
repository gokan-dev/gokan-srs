import { DrillButton } from "../../components/DrillLink";
import { CONSTANTS } from "../../commons/constants";
import { hasDrill } from "../../context/quiz/drillSelectors";
import type { DrillSet } from "../../models/grammar.model";
import { useAsyncData } from "../../hooks/useAsyncData";
import { drillPath } from "../../utils/navigation.utils";

/**
 * An expanded chapter's ways into practice, between the chapter's header and its point rows:
 * "Practice this chapter" (issue #354: each of its points asked as its review would ask it) and,
 * when two of its points share a family (`drill`), "Drill the related points". Both are outside
 * the SRS, which the note under them says once. Each shows once it is known to have cards, so
 * neither is a button to an empty page, and the whole block (its spacing and note too) waits
 * until one of them is known to be there: the note never stands alone, nor do the links push it
 * down as they arrive.
 */
export function ChapterPracticeLinks({ chapterId, drill }: { chapterId: string; drill: boolean }) {
    const practice: DrillSet = { kind: 'practice', chapterId };
    const related: DrillSet = { kind: 'chapter', chapterId };
    const available = useAsyncData(`${drillPath(practice)}|${drill}`, async () => {
        const [hasPractice, hasRelated] = await Promise.all([hasDrill(practice), drill && hasDrill(related)]);
        return { practice: hasPractice, related: hasRelated };
    });
    const found = available.data;
    if (!found || (!found.practice && !found.related)) return null;
    return (
        <div data-chapter-practice className="mx-2 my-2">
            <div className="flex flex-wrap items-center gap-2">
                {found.practice && <DrillButton set={practice} label="Practice this chapter" />}
                {found.related && (
                    <span data-chapter-drill className="contents">
                        <DrillButton set={related} label="Drill the related points" />
                    </span>
                )}
            </div>
            <p className="type-meta mt-1.5">{CONSTANTS.quiz.practiceOnlyNote}</p>
        </div>
    );
}
