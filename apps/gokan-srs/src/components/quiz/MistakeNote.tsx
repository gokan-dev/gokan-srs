import { MixedText } from "../MixedText";
import type { NoteRun } from "../../services/exercise/diagnosis";
import type { ExerciseGrade } from "../../services/exercise/types";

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
 */
export function MistakeNote({ grade, className = '' }: { grade: ExerciseGrade; className?: string }) {
    const diagnosis = grade.slots.find(slot => slot.diagnosis)?.diagnosis;
    if (!diagnosis) return null;
    return (
        <p data-diagnosis className={`text-sm font-sans text-primary leading-relaxed ${className}`}>
            <NoteRuns runs={diagnosis.note} />
        </p>
    );
}
