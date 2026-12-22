import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { grammarHeading, plainFormationLines, type GrammarPoint, type GrammarStep, type GrammarStepPair, type GrammarWordClass } from "@gokan/dataset-schema";
import { MixedText } from "../../components/MixedText";
import { InflectedForm } from "../../components/quiz/InflectedForm";
import { GrammarService } from "../../services/grammar.service";
import { useAsyncData } from "../../hooks/useAsyncData";
import { grammarPath } from "../../utils/navigation.utils";
import { stemChange } from "../../utils/stemEnding.utils";

/** A step's label: the kind of word it is for, as a word's page names it. */
const STEP_LABEL: Record<GrammarWordClass, string> = {
    'godan': 'Godan verbs',
    'ichidan': 'Ichidan verbs',
    'irregular': 'Irregular verbs',
    'i-adjective': 'い-adjectives',
    'na-adjective': 'な-adjectives',
};

/**
 * How to form a grammar point (issue #361), what a lesson shows under "How to form it": a
 * conjugation point's steps, one per kind of word, each with its rule and its words (the changed
 * ending underlined), then its note; any other point what it starts from (`builtOn`) and its
 * plain formation, one line per way to form it. Never `formation`, the template the dataset's
 * build parses. The intro card and the point's page draw the same, each in its own `frame` (its
 * heading); a point with nothing to show draws no frame, so no heading stands over nothing.
 */
export function GrammarFormation({ point, frame }: { point: GrammarPoint; frame: (content: ReactNode) => ReactNode }) {
    const steps = point.steps ?? [];
    if (steps.length > 0) {
        return frame(
            <div data-formation-steps>
                <div className="space-y-6">
                    {steps.map((step, i) => <FormationStep key={`${step.kind}-${i}`} step={step} />)}
                </div>
                {point.stepNote && <p className="type-support leading-relaxed mt-6"><MixedText text={point.stepNote} /></p>}
            </div>,
        );
    }
    const lines = point.plainFormation ? plainFormationLines(point.plainFormation) : [];
    if (lines.length === 0 && builtOnIds(point).length === 0) return null;
    return frame(
        <div data-formation-plain>
            <BuiltOn point={point} />
            {lines.length > 0 && (
                <ul className="space-y-2 font-sans text-base text-primary">
                    {lines.map(line => <li key={line} className="break-words"><MixedText text={line} /></li>)}
                </ul>
            )}
        </div>,
    );
}

function FormationStep({ step }: { step: GrammarStep }) {
    return (
        <div>
            <p className="type-meta">{STEP_LABEL[step.kind]}</p>
            <p className="font-sans text-sm text-primary leading-relaxed mt-1"><MixedText text={step.rule} /></p>
            {step.pairs.length > 0 && (
                <div lang="ja" className="flex flex-wrap gap-x-8 gap-y-1 mt-2 font-mincho text-xl text-primary leading-loose">
                    {step.pairs.map(pair => <StepPair key={`${pair.from}:${pair.to}`} pair={pair} />)}
                </div>
            )}
        </div>
    );
}

/** One word of a step, dictionary form to form, the changed endings underlined in both. */
function StepPair({ pair }: { pair: GrammarStepPair }) {
    const change = stemChange(pair.from, pair.to);
    return (
        <span className="inline-flex items-center gap-2 max-w-full">
            <span><InflectedForm written={pair.from} reading={pair.fromReading} ending={change.lemmaEnding} tone="text-tertiary" /></span>
            <ArrowRight className="w-4 h-4 text-tertiary shrink-0" aria-hidden="true" />
            <span><InflectedForm written={pair.to} reading={pair.toReading} ending={change.formEnding} tone="text-tertiary" /></span>
        </span>
    );
}

/** The points a construction starts from or is made of, in that order: its forms first. */
function builtOnIds(point: GrammarPoint): string[] {
    const base = point.builtOn?.base;
    if (point.kind === 'inflection' || !point.builtOn) return [];
    return [...(Array.isArray(base) ? base.map(b => b.point) : []), ...(point.builtOn.parts ?? [])];
}

/**
 * What a construction starts from, each point a link to its page (its name when it has one,
 * "て-form"), so a learner who forgot a form goes back to it. A conjugation point starts from the
 * dictionary form, which its steps already show.
 */
function BuiltOn({ point }: { point: GrammarPoint }) {
    const ids = builtOnIds(point);
    const parts: GrammarPoint[] = useAsyncData(ids.length > 0 ? `built-on:${ids.join(',')}` : null, () => GrammarService.loadGrammarPoints(ids)).data ?? [];
    if (parts.length === 0) return null;
    return (
        <p className="font-sans text-sm text-secondary mb-3" data-built-on>
            Starts from{' '}
            {parts.map((p, i) => (
                <Fragment key={p.id}>
                    {i > 0 && (i === parts.length - 1 ? ' and ' : ', ')}
                    <Link to={grammarPath(p.id)} className="text-accent hover:underline"><MixedText text={grammarHeading(p).title} /></Link>
                </Fragment>
            ))}
        </p>
    );
}
