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

/** The first slot whose miss the engine could explain, with its diagnosis; null when none could. */
function diagnosedSlot(grade: ExerciseGrade) {
    const index = grade.slots.findIndex(slot => slot.diagnosis);
    const diagnosis = grade.slots[index]?.diagnosis;
    return diagnosis ? { index, diagnosis } : null;
}

/**
 * The mistake a wrong form is, named (issue #359): what was written and how it differs from what
 * was asked, from the first slot whose miss the engine could explain. Nothing when none could.
 */
export function MistakeNote({ grade, className = '' }: { grade: ExerciseGrade; className?: string }) {
    const diagnosed = diagnosedSlot(grade);
    if (!diagnosed) return null;
    return (
        <p data-diagnosis className={`text-sm font-sans text-primary leading-relaxed ${className}`}>
            <NoteRuns runs={diagnosed.diagnosis.note} />
        </p>
    );
}

/**
 * In a review, the drill of the base form a named mistake keeps coming back to (issue #360). Drawn
 * under Continue, never above it: it loads after the feedback shows, and arriving above the button
 * would move it while the learner reaches for it. Nothing on a drill's card or for a miss not named.
 */
export function MistakeDrillOffer({ exercise, grade }: { exercise: Pick<Exercise, 'host' | 'mode' | 'slots'>; grade: ExerciseGrade }) {
    const diagnosed = diagnosedSlot(grade);
    const { host } = exercise;
    if (!diagnosed || host.kind !== 'grammar' || exercise.mode === 'drill') return null;
    return <BaseDrillOffer grammarId={host.grammarId} cause={diagnosed.diagnosis.cause} expected={exercise.slots[diagnosed.index]?.reveal ?? ''} />;
}
