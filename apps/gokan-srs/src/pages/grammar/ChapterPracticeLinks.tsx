import { DrillLink } from "../../components/DrillLink";

/**
 * An expanded chapter's ways into practice, between the chapter's header and its point rows:
 * "Practice this chapter" (issue #354: each of its points asked as its review would ask it) and,
 * when two of its points share a family (`drill`), "Drill the related points". Both are outside
 * the SRS, which the note under them says once. Each shows once it is known to have cards
 * (DrillLink), so neither is a button to an empty page.
 */
export function ChapterPracticeLinks({ chapterId, drill }: { chapterId: string; drill: boolean }) {
    return (
        <div data-chapter-practice className="mx-2 my-2">
            <div className="flex flex-wrap items-center gap-2">
                <DrillLink set={{ kind: 'practice', chapterId }} label="Practice this chapter" />
                {drill && (
                    <span data-chapter-drill className="contents">
                        <DrillLink set={{ kind: 'chapter', chapterId }} label="Drill the related points" />
                    </span>
                )}
            </div>
            <p className="type-meta mt-1.5">Practice only: your reviews are not changed.</p>
        </div>
    );
}
