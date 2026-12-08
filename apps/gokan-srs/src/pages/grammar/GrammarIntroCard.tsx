import { Fragment } from "react";
import { Link } from "react-router-dom";
import type { GrammarChapter, GrammarPoint } from "@gokan/dataset-schema";
import { CardSection } from "../../components/ui/CardSection";
import { JlptChip } from "../../components/JlptChip";
import { MasteryRing } from "../../components/MasteryRing";
import { IntroCardShell } from "../../components/IntroCardShell";
import { GrammarDifferentiator } from "../../components/GrammarDifferentiator";
import { GrammarContrastCard } from "../../components/GrammarContrastCard";
import { GrammarService } from "../../services/grammar.service";
import { useQuiz } from "../../context/useQuiz";
import { useAsyncData } from "../../hooks/useAsyncData";
import { useIntroducedGrammarIds } from "../../hooks/useIntroducedGrammarIds";
import { grammarPath } from "../../utils/navigation.utils";
import { ArrowRight } from "lucide-react";
import { InflectedForm } from "../../components/quiz/InflectedForm";
import { selectSolvedPairs } from "../../context/quiz/grammarSelectors";
import type { ConjugationPair } from "../../context/quiz/grammarReducer";
import { stemChange } from "../../utils/stemEnding.utils";

/** Solved pairs on an inflection point's intro card: one per word class first, enough to see the change. */
const INTRO_PAIRS = 3;

interface GrammarIntroCardProps {
    grammarPoint: GrammarPoint;
    onLearn: () => void;
    onSkip: () => void;
}

export function GrammarIntroCard({ grammarPoint, onLearn, onSkip }: GrammarIntroCardProps) {
    const { currentGrammarProgress } = useQuiz();
    const chapter: GrammarChapter | null = useAsyncData(grammarPoint.id, () => GrammarService.loadChapterFor(grammarPoint.id)).data ?? null;

    const knownIds = useIntroducedGrammarIds();
    // An inflection point is shown by example first (issue #279): solved pairs from its own
    // drill, laid out as the drill lays them, the formation under them as their caption.
    const pairs = useAsyncData(
        grammarPoint.kind === 'inflection' ? `intro-pairs:${grammarPoint.id}` : null,
        async () => selectSolvedPairs((await GrammarService.loadConjugations())[grammarPoint.id]?.items ?? [], INTRO_PAIRS),
    ).data ?? [];

    // Where this point sits in its chapter. Worth showing because a chapter is
    // the unit that carries the lesson - "2 of 9 in the register ladder" tells
    // the learner more than the point alone does.
    const positionInChapter = chapter
        ? chapter.points.indexOf(grammarPoint.id) + 1
        : 0;
    const isChapterOpener = positionInChapter === 1;

    return (
        <IntroCardShell onLearn={onLearn} onSkip={onSkip} learnLabel="Learn this grammar point">
            <CardSection>
                <div className="flex justify-end mb-2">
                    <MasteryRing memoryStrength={currentGrammarProgress?.entry.memoryStrength ?? 0} size={40} />
                </div>

                {chapter && (
                    <div className="text-center mb-3">
                        <p className="type-label">
                            {chapter.title}
                            {chapter.points.length > 1 && (
                                <span className="text-tertiary normal-case tracking-normal">
                                    {" "}· {positionInChapter} of {chapter.points.length}
                                </span>
                            )}
                        </p>
                    </div>
                )}

                <div className="text-center">
                    <div className="flex justify-center mb-3">
                        <JlptChip level={grammarPoint.jlptLevel} />
                    </div>
                    <h2 className="text-primary font-mincho text-2xl leading-snug">
                        <Link to={grammarPath(grammarPoint.id)} className="hover:underline">
                            {grammarPoint.title}
                        </Link>
                    </h2>
                    {grammarPoint.romaji && (
                        <div className="text-tertiary font-gothic text-sm mt-1">
                            {grammarPoint.romaji}
                        </div>
                    )}
                </div>
            </CardSection>

            {/* The chapter's own summary, shown once when its first point comes
                up - this is where a chapter gets to explain why its members sit
                together, which a per-point explanation cannot do. */}
            {chapter && isChapterOpener && (
                <CardSection>
                    <div className="rounded-md border border-accent/20 bg-accent/5 px-4 py-3">
                        <p className="type-label mb-1">
                            New chapter
                        </p>
                        <p className="text-primary font-sans text-sm leading-relaxed">
                            {chapter.summary}
                        </p>
                    </div>
                </CardSection>
            )}

            <CardSection>
                <div className="text-center font-sans text-base text-primary leading-relaxed">
                    {grammarPoint.shortExplanation}
                </div>
            </CardSection>

            <CardSection>
                <div className="rounded-md border border-divider bg-feedback-background px-4 py-3 text-center">
                    {pairs.length > 0 && <SolvedPairs pairs={pairs} />}
                    <p className={`type-label mb-1 ${pairs.length > 0 ? 'mt-3' : ''}`}>
                        Formation
                    </p>
                    <p className="text-primary font-gothic text-sm">
                        {grammarPoint.formation}
                    </p>
                </div>
            </CardSection>

            {/* Guarded rather than letting the component return null, so an
                unfamilied point doesn't leave an empty bordered section behind. */}
            {grammarPoint.family && grammarPoint.family.relatedPoints.length > 0 && (
                <CardSection>
                    <GrammarDifferentiator point={grammarPoint} knownIds={knownIds} />
                </CardSection>
            )}

            {/* Situational "which one, and when" lesson - shown only when this
                point is the focus of a contrast whose siblings are already known
                (issue #62). Rendered unwrapped (it returns null when there's
                nothing ready) so it never leaves an empty CardSection behind. */}
            <GrammarContrastCard pointId={grammarPoint.id} knownIds={knownIds} />
        </IntroCardShell>
    );
}

/**
 * Dictionary form → form, one row each, the changed endings underlined in both, each with
 * its reading as furigana (a learner who knows 20 words reads 飲む here, as the drill shows it
 * a screen later). A long form wraps in its cell on a phone.
 */
export function SolvedPairs({ pairs }: { pairs: ConjugationPair[] }) {
    return (
        <div lang="ja" data-solved-pairs className="inline-grid grid-cols-[auto_auto_auto] items-center gap-x-3 gap-y-2 max-w-full font-mincho text-xl text-primary leading-loose">
            {pairs.map(pair => {
                const change = stemChange(pair.lemma, pair.target);
                return (
                    <Fragment key={`${pair.lemma}:${pair.target}`}>
                        <span className="text-right"><InflectedForm written={pair.lemma} reading={pair.lemmaReading} ending={change.lemmaEnding} tone="text-tertiary" /></span>
                        <ArrowRight className="w-4 h-4 text-tertiary" aria-hidden="true" />
                        <span className="text-left"><InflectedForm written={pair.target} reading={pair.targetReading} ending={change.formEnding} tone="text-tertiary" /></span>
                    </Fragment>
                );
            })}
        </div>
    );
}
