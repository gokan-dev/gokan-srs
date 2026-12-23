import { MixedText } from "../MixedText";
import type { NoteRun } from "../../services/exercise/diagnosis";
import type { Exercise, ExerciseGrade } from "../../services/exercise/types";
import { BaseDrillOffer } from "./BaseDrillOffer";

/** A form a note names, its changed ending underlined as the card's forms are (書|ける). */
function NamedForm({ form, ending }: { form: string; ending: string }) {
    const stem = form.slice(0, form.length - ending.length);
    return (
        <span lang="ja" className="font-gothic whitespace-nowrap">
            {stem}
            {ending && <span className="underline decoration-1 underline-offset-4">{ending}</span>}
        </span>
    );
}

/** A diagnosis line's runs: English (its Japanese in a Japanese face, kept on one line), and the forms it names. */
export function NoteRuns({ runs }: { runs: readonly NoteRun[] }) {
    return runs.map((run, i) => ('text' in run
        ? <MixedText key={i} text={run.text} unbroken />
        : <NamedForm key={i} form={run.form} ending={run.ending} />));
}

/**
 * The mistake a wrong form is, named (issue #359): what was written and how it differs from what
 * was asked, from the first slot whose miss the engine could explain. Nothing when none could.
 * In a review, under it, the drill of the base form the cause keeps coming back to (issue #360).
 */
export function MistakeNote({ exercise, grade, className = '' }: { exercise: Pick<Exercise, 'host' | 'mode' | 'slots'>; grade: ExerciseGrade; className?: string }) {
    const index = grade.slots.findIndex(slot => slot.diagnosis);
    const diagnosis = grade.slots[index]?.diagnosis;
    if (!diagnosis) return null;
    const { host } = exercise;
    return (
        <>
            <p data-diagnosis className={`text-sm font-sans text-primary leading-relaxed ${className}`}>
                <NoteRuns runs={diagnosis.note} />
            </p>
            {host.kind === 'grammar' && exercise.mode !== 'drill' && (
                <BaseDrillOffer grammarId={host.grammarId} cause={diagnosis.cause} expected={exercise.slots[index]?.reveal ?? ''} />
            )}
        </>
    );
}
