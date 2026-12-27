import type { FormEvent, ReactNode } from "react";
import type { ExerciseTurnApi } from "../../context/quiz/useExerciseTurn";
import type { ExerciseTurn } from "../../context/quiz/exerciseReducer";
import type { AnswerSlot } from "../../services/exercise/types";
import { splitAtBlanks } from "../../utils/clozeSentence.utils";
import type { ClozeSentence } from "../../utils/clozeSentence.utils";
import { useQuizFocusManagement } from "../../hooks/useQuizFocusManagement";
import { CardSection } from "../ui/CardSection";
import { InteractiveSentence } from "../InteractiveSentence";
import { LookUpWords } from "../LookUpWords";
import { Ruby } from "../Ruby";
import { stemChange } from "../../utils/stemEnding.utils";
import { InflectedForm } from "./InflectedForm";
import { QuizCardFrame } from "./QuizCardFrame";
import { ClozeBlank } from "./ClozeBlank";
import { ChoiceBlank, ChoiceNotes, SlotChoices } from "./SlotChoices";
import { FeedbackNote } from "./FeedbackNote";
import { RegisterNote } from "./RegisterNote";
import { MistakeDrillOffer, MistakeNote } from "./MistakeNote";
import { MixedText } from "../MixedText";
import { ContinueButton, SubmitButton } from "./QuizButtons";
import { blankBorderClass, missStyleOf, resultAccentClass } from "./quizStyles";

interface SentenceClozeCardProps {
    api: ExerciseTurnApi;
    /** Null on a card that asks no sentence (a drill's contrast case: its header asks the situation); its choices are still picked under it. */
    sentence: ClozeSentence | null;
    /** Everything above the sentence: mastery, chips, the English cue. */
    header: ReactNode;
    /** Shown in the feedback note under the message, e.g. the grammar point's usage note. */
    feedbackExtra?: ReactNode;
    /** Opens a word's page; the session pauses there instead of ending. */
    onVocabClick?: (vocabId: string) => void;
    /** Replays the card's clip on the replay key (the listening cloze; useQuizFocusManagement). */
    onReplay?: () => void;
    /**
     * Also shows the written form beside a blank answered right (the listening cloze, typed by
     * sound, often in kana): the word is the subject, and it was never shown written.
     */
    revealWhenRight?: boolean;
}

/**
 * The card for every sentence cloze (the vocab production cloze, the listening
 * cloze, the grammar cloze, the grammar choice): a cue, then the sentence with one inline blank per
 * slot, typed or, for a slot with choices, picked from the options under it. The
 * text between the blanks renders through InteractiveSentence like every other
 * sentence in the app: a gloss on hover, a click to the word's page, furigana once
 * answered. A missed blank reveals the right form beside it, linked to its word
 * (with `revealWhenRight`, a blank answered right too).
 */
export function SentenceClozeCard({ api, sentence, header, feedbackExtra, onVocabClick, onReplay, revealWhenRight = false }: SentenceClozeCardProps) {
    const { turn } = api;
    const feedback = turn?.feedback ?? null;

    const { firstInputRef, continueRef } = useQuizFocusManagement(
        {
            feedbackShown: !!feedback,
            // An answer with nothing to read moves on by itself (useExerciseTurn): nothing to focus there.
            skipContinueFocus: !!feedback?.grade.autoAdvance,
            continueFocusDelay: 50,
            onReplay,
        },
        // Showing the translation (unheard) removes the button that had focus: back to the blank.
        [turn?.exercise, feedback, turn?.unheard]
    );

    if (!turn) return null;

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!feedback) api.submit();
        else if (api.showContinue) api.continueToNext();
    };

    return (
        <QuizCardFrame onSubmit={handleSubmit}>
            <CardSection>
                {header}

                {sentence && <p className="text-center text-2xl font-gothic leading-loose text-primary">
                    {splitAtBlanks(sentence).map(part => {
                        if (part.kind === 'text') {
                            return <InteractiveSentence key={part.sentence.id} sentence={part.sentence} onVocabClick={onVocabClick} showFurigana={!!feedback} />;
                        }
                        const slot = turn.exercise.slots[part.index];
                        const grade = feedback?.grade.slots[part.index];
                        const hintLevel = turn.hintLevels[part.index] ?? 0;
                        if (slot?.choices) {
                            return (
                                <ChoiceBlank
                                    key={`blank-${part.index}`}
                                    value={feedback ? slot.reveal : turn.answers[part.index] ?? ''}
                                    borderClass={blankBorderClass(grade, { feedbackShown: !!feedback, revealed: false })}
                                />
                            );
                        }
                        return (
                            <ClozeBlank
                                key={`blank-${part.index}`}
                                // Straight from state: revealing a blank writes the answer into
                                // it (EXERCISE_REVEAL_HINT), so nothing is substituted at render.
                                value={turn.answers[part.index] ?? ''}
                                onChange={value => api.setAnswer(part.index, value)}
                                convertsRomaji={api.convertsRomaji(part.index)}
                                inputRef={part.index === 0 ? firstInputRef : undefined}
                                borderClass={blankBorderClass(grade, { feedbackShown: !!feedback, revealed: hintLevel >= 2 })}
                                feedbackShown={!!feedback}
                                hintLevel={hintLevel}
                                onHint={() => api.revealHint(part.index)}
                                gloss={slot?.gloss ?? ''}
                                given={slot?.given}
                                givenForm={slot?.givenForm}
                                // On anything short of the word itself, strictly right (with revealWhenRight, any answer not already written as it).
                                reveal={slot && grade && ((revealWhenRight && turn.answers[part.index] !== slot.reveal) || grade.result !== 'correct' || grade.synonym) && (
                                    <RevealedForm
                                        slot={slot}
                                        // No furigana repeating what was typed just above it.
                                        reading={slot.reveal === part.surface && turn.answers[part.index] !== part.reading ? part.reading : undefined}
                                        onVocabClick={onVocabClick}
                                    />
                                )}
                            />
                        );
                    })}
                </p>}

                {turn.exercise.slots.map((slot, i) => slot.choices && (
                    <div key={`choices-${i}`} className="mt-6">
                        <SlotChoices
                            slot={slot}
                            value={turn.answers[i] ?? ''}
                            onPick={text => api.setAnswer(i, text)}
                            grade={feedback?.grade.slots[i]}
                        />
                    </div>
                ))}
            </CardSection>

            <CardSection>
                {feedback && (
                    // A neutral or accepted synonym is never drawn as a miss (missStyleOf).
                    <FeedbackNote accentClass={feedback.grade.overall === 'correct' ? resultAccentClass('correct') : missStyleOf(feedback.grade).accentClass} className="mb-4">
                        <p className="text-sm font-sans text-primary"><MixedText text={feedback.grade.message} unbroken /></p>
                        <MistakeNote grade={feedback.grade} className="mt-2" />
                        <RegisterNote exercise={turn.exercise} grade={feedback.grade} className="mt-2" />
                        <LookUpWords words={synonymWords(turn)} onVocabClick={onVocabClick} synonymsOf={synonymsOf(turn)} />
                        {turn.exercise.slots.map((slot, i) => slot.choices && <ChoiceNotes key={`notes-${i}`} slot={slot} />)}
                        {feedbackExtra}
                    </FeedbackNote>
                )}

                {!feedback
                    ? <SubmitButton canSubmit={api.canSubmit} evaluating={turn.isEvaluating} flush />
                    : api.showContinue && <ContinueButton buttonRef={continueRef} flush />}
                {feedback && <MistakeDrillOffer exercise={turn.exercise} grade={feedback.grade} />}
            </CardSection>
        </QuizCardFrame>
    );
}

/** The first word a near-synonym was typed for, whose Synonyms card the note links to. Not a register miss's: no synonym pair links those. */
function synonymsOf(turn: ExerciseTurn): string | undefined {
    const i = (turn.feedback?.grade.slots ?? []).findIndex(grade => grade.synonym && !grade.synonym.register);
    return i >= 0 ? turn.exercise.slots[i]?.word?.vocabId : undefined;
}

/** For each blank answered with a near-synonym: the tested word and the one typed, to look either up. */
function synonymWords(turn: ExerciseTurn): { vocabId: string; written: string }[] {
    return (turn.feedback?.grade.slots ?? []).flatMap((grade, i) => {
        const word = turn.exercise.slots[i]?.word;
        if (!grade.synonym) return [];
        return [
            ...(word?.vocabId ? [{ vocabId: word.vocabId, written: word.headword }] : []),
            { vocabId: grade.synonym.vocabId, written: grade.synonym.written },
        ];
    });
}

/**
 * The right form of a missed blank, right beside it, in the form the sentence uses
 * (食べたら / たべたら), which is what fits the blank. With its reading as furigana,
 * and a link to its word's page when it is a word.
 */
function RevealedForm({ slot, reading, onVocabClick }: { slot: AnswerSlot; reading?: string; onVocabClick?: (vocabId: string) => void }) {
    // A form of a given word shows the change, its ending underlined (飲|まない), as the drill does.
    const form = slot.givenForm && slot.given
        ? <InflectedForm written={slot.reveal} reading={reading} ending={stemChange(slot.given, slot.reveal).formEnding} tone="text-secondary" />
        : <Ruby text={slot.reveal} reading={reading} tone="text-secondary" />;

    const vocabId = slot.word?.vocabId;
    if (!vocabId || !onVocabClick) {
        return <span className="mt-1 text-feedback-correct whitespace-nowrap">{form}</span>;
    }
    return (
        <button
            type="button"
            onClick={() => onVocabClick(vocabId)}
            title={`Open the page for ${slot.word?.headword ?? slot.reveal}`}
            className="mt-1 rounded text-feedback-correct whitespace-nowrap underline decoration-dashed underline-offset-4 decoration-1 hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
            {form}
        </button>
    );
}
