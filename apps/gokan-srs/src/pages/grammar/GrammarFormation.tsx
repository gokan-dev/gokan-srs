import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { grammarHeading, plainFormationLines, type GrammarPoint, type GrammarStep, type GrammarStepPair } from "@gokan/dataset-schema";
import { MixedText } from "../../components/MixedText";
import { InflectedForm } from "../../components/quiz/InflectedForm";
import { useAsyncData } from "../../hooks/useAsyncData";
import { grammarPath } from "../../utils/navigation.utils";
import { DrillButton } from "../../components/DrillLink";
import { baseRefsOf, partsOf } from "../../utils/grammarBase.utils";
import { grammarLearningStatus } from "../../utils/learningStatus.utils";
import { loadBuiltOnView } from "../../services/grammarBases";
import { StatusDot } from "../../components/StatusDot";
import type { GrammarProgress } from "../../models/grammar.model";
import { stemChange } from "../../utils/stemEnding.utils";
import { wordClassLabel } from "../../utils/grammarWordClass.utils";

/**
 * How to form a grammar point (issue #361), what a lesson shows under "How to form it": a
 * conjugation point's steps, one per kind of word, each with its rule and its words (the changed
 * ending underlined), then its note; any other point its plain formation, one line per way to
 * form it. Under either, what it is built on (`builtOn`, issue #360) and the drill of its base.
 * Never `formation`, the template the dataset's build parses. The intro card and the point's page draw the same, each in its own `frame` (its
 * heading); a point with nothing to show draws no frame, so no heading stands over nothing.
 */
export function GrammarFormation({ point, frame, progress = [] }: {
    point: GrammarPoint;
    frame: (content: ReactNode) => ReactNode;
    /** The learner's grammar progress, for the status of each point it contains. */
    progress?: readonly GrammarProgress[];
}) {
    const steps = point.steps ?? [];
    if (steps.length > 0) {
        return frame(
            <div data-formation-steps>
                <div className="space-y-6">
                    {steps.map((step, i) => <FormationStep key={`${step.kind}-${i}`} step={step} />)}
                </div>
                {point.stepNote && <p className="type-support leading-relaxed mt-6"><MixedText text={point.stepNote} /></p>}
                <BuiltOn point={point} progress={progress} />
            </div>,
        );
    }
    const lines = point.plainFormation ? plainFormationLines(point.plainFormation) : [];
    if (lines.length === 0 && baseRefsOf(point.builtOn).length + partsOf(point.builtOn).length === 0) return null;
    return frame(
        <div data-formation-plain>
            {lines.length > 0 && (
                <ul className="space-y-2 font-sans text-base text-primary">
                    {lines.map(line => <li key={line} className="break-words"><MixedText text={line} /></li>)}
                </ul>
            )}
            <BuiltOn point={point} progress={progress} />
        </div>,
    );
}

function FormationStep({ step }: { step: GrammarStep }) {
    return (
        <div>
            {/* The kind of word it is for, its kana ("い-adjectives") in a Japanese face. */}
            <p className="type-meta" data-step-label><MixedText text={wordClassLabel(step.kind, true)} /></p>
            <p className="font-sans text-sm text-primary leading-relaxed mt-1"><MixedText text={step.rule} /></p>
            {step.pairs.length > 0 && (
                <div lang="ja" className="flex flex-wrap gap-x-8 gap-y-1 mt-2 font-mincho text-primary leading-loose">
                    {step.pairs.map(pair => <StepPair key={`${pair.from}:${pair.to}`} pair={pair} />)}
                </div>
            )}
        </div>
    );
}

/**
 * One word of a step, dictionary form to form, the changed endings underlined in both: a step's, and a
 * Base forms row's (`size`, its text size, the row's rather than a step's), so one form is drawn one way.
 */
export function StepPair({ pair, size = "text-xl" }: { pair: GrammarStepPair; size?: "text-xl" | "text-base" }) {
    const change = stemChange(pair.from, pair.to);
    return (
        <span className={`inline-flex items-center gap-2 max-w-full ${size}`}>
            <span><InflectedForm written={pair.from} reading={pair.fromReading} ending={change.lemmaEnding} tone="text-tertiary" /></span>
            <ArrowRight className="w-4 h-4 text-tertiary shrink-0" aria-hidden="true" />
            <span><InflectedForm written={pair.to} reading={pair.toReading} ending={change.formEnding} tone="text-tertiary" /></span>
        </span>
    );
}

/**
 * What a point is built on (issue #360): the forms it starts from ("Causative form without る"), the
 * points it contains, each a link to its page with the learner's status (a base too: it is a point
 * the learner may have forgotten, and its dot puts every link on one edge), so a learner who forgot a
 * piece goes back to it; then a text link to the drill of the form it starts from, not a
 * button, so Learn stays the one main action. Nothing for a point built on no taught form (a
 * conjugation point made from the dictionary form, whose steps already show it).
 * Several bases are joined with " or ": they are alternatives, the forms it attaches to, any of them
 * (`GrammarBuiltOn.base` in @gokan/dataset-schema), never forms it needs together.
 */
function BuiltOn({ point, progress }: { point: GrammarPoint; progress: readonly GrammarProgress[] }) {
    const named = baseRefsOf(point.builtOn).length + partsOf(point.builtOn).length > 0;
    const view = useAsyncData(named ? `built-on:${point.id}` : null, () => loadBuiltOnView(point)).data;
    if (!view || view.bases.length + view.parts.length === 0) return null;
    const statusOf = (id: string) => grammarLearningStatus(progress.find(g => g.grammarId === id));
    return (
        <div className="mt-6 pt-4 border-t border-divider" data-built-on>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 font-sans text-sm text-primary">
                {view.bases.length > 0 && (
                    <>
                        <dt className="type-label">Starts from</dt>
                        <dd className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                            {view.bases.map(({ point: base, name, without }, i) => (
                                <span key={base.id} className="inline-flex items-center gap-1.5 min-w-0">
                                    <StatusDot status={statusOf(base.id)} label={null} />
                                    <span className="min-w-0">
                                        <Link to={grammarPath(base.id)} className="text-accent hover:underline"><MixedText text={name} /></Link>
                                        {without && <> without <span lang="ja" className="font-gothic">{without}</span></>}
                                        {i < view.bases.length - 1 && <span className="text-tertiary">{i === view.bases.length - 2 ? ' or' : ','}</span>}
                                    </span>
                                </span>
                            ))}
                        </dd>
                    </>
                )}
                {view.parts.length > 0 && (
                    <>
                        <dt className="type-label">Contains</dt>
                        <dd className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                            {view.parts.map((part, i) => (
                                <span key={part.id} className="inline-flex items-center gap-1.5 min-w-0">
                                    <StatusDot status={statusOf(part.id)} label={null} />
                                    <Link to={grammarPath(part.id)} className="text-accent hover:underline"><MixedText text={grammarHeading(part).title} /></Link>
                                    {/* After its item, not before the next: a wrapped item starts on the first one's edge. */}
                                    {i < view.parts.length - 1 && <span className="text-tertiary ml-0.5" aria-hidden="true">+</span>}
                                </span>
                            ))}
                        </dd>
                    </>
                )}
            </dl>
            {view.drill && (
                // The wrapper marks the link for check:layout; -ml-2 keeps its text on the list's edge past the link's own padding.
                <div data-base-drill-link>
                    <DrillButton set={{ kind: 'base', grammarId: view.drill.grammarId }} text name={`Drill the ${view.drill.name}`} label={<MixedText text={`Drill the ${view.drill.name}`} />} className="mt-2 -ml-2" />
                </div>
            )}
        </div>
    );
}
