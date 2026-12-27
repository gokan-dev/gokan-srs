import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { grammarHeading, type GrammarChapter, type GrammarPoint } from "@gokan/dataset-schema";
import { JlptChip } from "../../components/JlptChip";
import { MasteryRing } from "../../components/MasteryRing";
import { MixedText } from "../../components/MixedText";
import { IntroCardShell } from "../../components/IntroCardShell";
import { GrammarContrastCard } from "../../components/GrammarContrastCard";
import { GrammarService } from "../../services/grammar.service";
import { useQuiz } from "../../context/useQuiz";
import { lessonOpensChapter } from "../../context/quiz/grammarStageSelectors";
import { useAsyncData } from "../../hooks/useAsyncData";
import { useIntroducedGrammarIds } from "../../hooks/useIntroducedGrammarIds";
import { grammarPath } from "../../utils/navigation.utils";
import { GrammarFormation } from "./GrammarFormation";
import { GrammarSameMeaning } from "./GrammarSameMeaning";
import { GrammarExampleList } from "./GrammarExampleList";

/** The examples a lesson shows under "In a sentence": two or three short ones are enough to see the point at work. */
const INTRO_EXAMPLES = 3;

interface GrammarIntroCardProps {
    grammarPoint: GrammarPoint;
    onLearn: () => void;
    onSkip: () => void;
}

/** A lesson's section: its heading as a label, its content under it. */
function LessonSection({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="mb-10">
            <h3 className="type-label mb-4">{title}</h3>
            {children}
        </section>
    );
}

/**
 * A grammar point's lesson, the first time it comes up (issue #361, the layout approved on its
 * mockups), in this order: the chapter, on its first point only; the name of the form, its
 * pattern under it; the meaning; how to form it; the point in a sentence; the points with the
 * same meaning, or how it differs; then Skip and Learn. Left-aligned, so the steps and paragraphs
 * read as text.
 */
export function GrammarIntroCard({ grammarPoint, onLearn, onSkip }: GrammarIntroCardProps) {
    const { currentGrammarProgress, state } = useQuiz();
    const chapter: GrammarChapter | null = useAsyncData(grammarPoint.id, () => GrammarService.loadChapterFor(grammarPoint.id)).data ?? null;
    const knownIds = useIntroducedGrammarIds();
    const heading = grammarHeading(grammarPoint);

    return (
        <IntroCardShell onLearn={onLearn} onSkip={onSkip} learnLabel="Learn this grammar point">
            {/* The chapter explains why its points sit together, so it opens its first point's lesson, never the middle of one,
                and not right after its reference card has just announced it. */}
            {chapter && lessonOpensChapter(chapter, grammarPoint.id, state.grammarSession?.cardJustShown) && (
                <div className="pb-8 mb-8 border-b border-divider" data-chapter-intro>
                    <p className="type-meta">New chapter{chapter.points.length > 1 ? ` · 1 of ${chapter.points.length}` : ''}</p>
                    <h3 className="type-subsection mt-1"><MixedText text={chapter.title} /></h3>
                    <p className="type-support leading-relaxed mt-2"><MixedText text={chapter.summary} /></p>
                </div>
            )}

            <div className="mb-10 flex items-start justify-between gap-4">
                <div className="min-w-0">
                    <JlptChip level={grammarPoint.jlptLevel} />
                    <h2 className={`text-2xl text-primary leading-snug mt-3 break-words ${heading.pattern ? 'font-serif' : 'font-mincho'}`} lang={heading.pattern ? undefined : 'ja'}>
                        <Link to={grammarPath(grammarPoint.id)} className="hover:underline">
                            {heading.pattern ? <MixedText text={heading.title} /> : heading.title}
                        </Link>
                    </h2>
                    {heading.pattern && <p className="font-sans text-base text-secondary mt-1 break-words"><MixedText text={heading.pattern} /></p>}
                </div>
                <MasteryRing memoryStrength={currentGrammarProgress?.entry.memoryStrength ?? 0} size={40} />
            </div>

            <p className="type-body mb-10"><MixedText text={grammarPoint.shortExplanation} /></p>

            <GrammarFormation point={grammarPoint} progress={state.progress?.grammarQueue} frame={content => <LessonSection title="How to form it">{content}</LessonSection>} />

            {grammarPoint.examples.length > 0 && (
                <LessonSection title="In a sentence">
                    <GrammarExampleList examples={grammarPoint.examples.slice(0, INTRO_EXAMPLES).map(example => ({ example, source: 'curated' }))} plain />
                </LessonSection>
            )}

            <GrammarSameMeaning
                point={grammarPoint}
                frame={(title, content) => (
                    <section className="pt-8 border-t border-divider" data-same-meaning-section>
                        <h3 className="type-subsection mb-3">{title}</h3>
                        {content}
                    </section>
                )}
            />

            {/* Which one to reach for in a situation, once the points it is told apart from are known (issue #62). */}
            <div className="mt-8 empty:hidden">
                <GrammarContrastCard pointId={grammarPoint.id} knownIds={knownIds} />
            </div>
        </IntroCardShell>
    );
}
