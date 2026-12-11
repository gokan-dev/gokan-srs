import type { Exercise, ExerciseGrade } from "../../services/exercise/types";
import { MixedText } from "../MixedText";

/**
 * A keigo word's kind and plain word, in the feedback of every card of it (issue #316): "おる is
 * the humble form of いる.", so the meaning card that accepts "to be" still says おる is humble.
 * Not beside a register miss, whose message already names both registers, nor on a production card
 * that wrote the line out before answering (`ExerciseRegister.note` leaves it out).
 */
export function RegisterNote({ exercise, grade, className = '' }: { exercise: Pick<Exercise, 'register'>; grade: ExerciseGrade; className?: string }) {
    const note = exercise.register?.note;
    if (!note || grade.slots.some(slot => slot.synonym?.register)) return null;
    return <p className={`text-sm text-secondary font-sans ${className}`}><MixedText text={note} unbroken /></p>;
}
