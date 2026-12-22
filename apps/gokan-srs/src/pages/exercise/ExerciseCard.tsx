import { useEffect, useEffectEvent, useState } from "react";
import type { ClipOutcome, Vocabulary } from "@gokan/dataset-schema";
import { useQuiz } from "../../context/useQuiz";
import type { ExerciseTurnApi } from "../../context/quiz/useExerciseTurn";
import type { Exercise, SlotGrade } from "../../services/exercise/types";
import { useClip } from "../../hooks/useClip";
import { CONSTANTS } from "../../commons/constants";
import { SingleAnswerCard } from "../../components/quiz/SingleAnswerCard";
import { SentenceClozeCard } from "../../components/quiz/SentenceClozeCard";
import { StudyCard } from "../../components/quiz/StudyCard";
import { formatReadingList } from "../quiz/quizFormatting";
import { ListeningClozeHeader, MeaningPrompt, ProductionClozeHeader, ProductionPrompt, ReadingPrompt } from "../quiz/VocabPrompts";
import { CONJUGATION_FORM_LABEL_ID, ConjugationAnswer, ConjugationPrompt, DrillContrastNote, GrammarCardHeader, SentenceCue, SituationCue, UsageNote } from "../grammar/GrammarPrompts";

/**
 * Reading and production from a gloss both take the word's reading, in kana: a near miss shows what it was close to, a miss every reading.
 * `convertsRomaji` (ExerciseTurnApi.convertsRomaji) says whether romaji may be typed, which the placeholder names.
 */
const kanaAnswer = (vocab: Vocabulary, convertsRomaji: boolean) => ({
    inputLabel: 'Reading (hiragana)',
    inputPlaceholder: convertsRomaji ? CONSTANTS.quiz.romajiAnswerPlaceholder : CONSTANTS.quiz.hiraganaAnswerPlaceholder,
    correctAnswer: (grade: SlotGrade | null) => (
        <span className="text-2xl">
            {grade?.result === 'minor_error' ? grade.shown : formatReadingList(vocab.reading)}
        </span>
    ),
});

interface ExerciseCardProps {
    api: ExerciseTurnApi;
    /** Opens a word's page; the session pauses there instead of ending. */
    onVocabClick: (vocabId: string) => void;
}

/**
 * The one place a card is chosen for an exercise. Every exercise is answered
 * through one of three shells (SingleAnswerCard, SentenceClozeCard, StudyCard);
 * its kind only picks the shell and the prompt. The switch names every kind, so
 * a new one fails to compile until it has a card here.
 */
export function ExerciseCard({ api, onVocabClick }: ExerciseCardProps) {
    const { state, currentProgress, currentGrammarProgress } = useQuiz();
    const exercise = api.turn?.exercise;
    if (!exercise) return null;

    const answered = !!api.turn?.feedback;
    const vocab = state.currentVocab;
    const point = state.currentGrammarPoint;
    const grammarStrength = currentGrammarProgress?.entry.memoryStrength ?? 0;

    switch (exercise.kind) {
        case 'reading':
            if (!vocab) return null;
            return (
                <SingleAnswerCard
                    api={api}
                    kind="reading"
                    {...kanaAnswer(vocab, api.convertsRomaji(0))}
                    onVocabClick={onVocabClick}
                >
                    <ReadingPrompt vocab={vocab} answered={answered} memoryStrength={currentProgress?.reading.memoryStrength ?? 0} onOpenWord={() => onVocabClick(vocab.id)} />
                </SingleAnswerCard>
            );

        case 'meaning':
            if (!vocab) return null;
            return (
                <SingleAnswerCard
                    api={api}
                    kind="meaning"
                    inputLabel="Meaning (English)"
                    inputPlaceholder="Type the meaning..."
                    correctAnswer={grade => grade?.shown || 'No meaning found'}
                    onVocabClick={onVocabClick}
                >
                    <MeaningPrompt
                        vocab={vocab}
                        answered={answered}
                        memoryStrength={currentProgress?.meaning.memoryStrength ?? 0}
                        onOpenWord={() => onVocabClick(vocab.id)}
                        sentence={exercise.sentence}
                        contextRequested={exercise.contextRequested}
                        onVocabClick={onVocabClick}
                    />
                </SingleAnswerCard>
            );

        case 'production':
            if (!vocab) return null;
            return (
                <SingleAnswerCard
                    api={api}
                    kind="production"
                    {...kanaAnswer(vocab, api.convertsRomaji(0))}
                    onVocabClick={onVocabClick}
                >
                    <ProductionPrompt vocab={vocab} answered={answered} memoryStrength={currentProgress?.production?.memoryStrength ?? 0} onOpenWord={() => onVocabClick(vocab.id)} register={exercise.register} />
                </SingleAnswerCard>
            );

        case 'production-cloze':
            if (!vocab) return null;
            return (
                <SentenceClozeCard
                    api={api}
                    sentence={exercise.sentence}
                    header={<ProductionClozeHeader vocab={vocab} sentence={exercise.cloze.sentence} memoryStrength={currentProgress?.production?.memoryStrength ?? 0} register={exercise.register} />}
                    onVocabClick={onVocabClick}
                />
            );

        case 'listening-cloze':
            if (!vocab) return null;
            return (
                <ListeningCloze
                    // A new card is a new clip, even on the same sentence (another word of it): it
                    // plays on show again, says "Play" again, and the fallback does not carry over.
                    key={`${vocab.id}:${exercise.sentence.sentence.id}`}
                    api={api}
                    vocab={vocab}
                    exercise={exercise}
                    memoryStrength={currentProgress?.reading.memoryStrength ?? 0}
                    onVocabClick={onVocabClick}
                />
            );

        case 'grammar-cloze': {
            // A chapter practice's card names its own point (issue #354) and moves no mastery.
            const shown = exercise.point ?? point;
            if (!shown) return null;
            return (
                <SentenceClozeCard
                    api={api}
                    sentence={exercise.sentence}
                    header={(
                        <>
                            <GrammarCardHeader
                                point={shown}
                                memoryStrength={exercise.mode === 'drill' ? null : grammarStrength}
                                answered={answered}
                                // The register of the realization shown: the only thing
                                // telling どこにも from どこへも on the card.
                                formalityLevel={exercise.realization?.formalityLevel ?? shown.formalityLevel}
                                realization={exercise.realization}
                            />
                            <SentenceCue
                                instruction="Translate into Japanese"
                                form={exercise.slots.find(s => s.givenForm)?.givenForm}
                                english={exercise.sentence.sentence.en[0]?.text ?? ''}
                            />
                        </>
                    )}
                    feedbackExtra={shown.usageNote && (
                        <UsageNote note={shown.usageNote} />
                    )}
                    onVocabClick={onVocabClick}
                />
            );
        }

        case 'grammar-choice': {
            // A drill's card names its own point (the drill's, not the session's) and moves no mastery.
            const shown = exercise.point ?? point;
            if (!shown) return null;
            const picked = exercise.slots[0]?.choices?.find(c => c.text === api.turn?.answers[0]);
            const contrast = answered ? picked?.contrast : undefined;
            return (
                <SentenceClozeCard
                    api={api}
                    sentence={exercise.sentence}
                    header={(
                        <>
                            <GrammarCardHeader point={shown} memoryStrength={exercise.mode === 'drill' ? null : grammarStrength} answered={answered} />
                            {exercise.sentence ? (
                                // The translation would answer the card: it comes with the feedback.
                                <SentenceCue
                                    instruction="Choose what fits the sentence"
                                    english={answered ? exercise.sentence.sentence.en[0]?.text : undefined}
                                />
                            ) : exercise.situation && <SituationCue situation={exercise.situation} />}
                        </>
                    )}
                    feedbackExtra={(contrast || shown.usageNote) && (
                        <>
                            {contrast && <DrillContrastNote contrast={contrast} guidanceOnly={!exercise.sentence} />}
                            {shown.usageNote && <UsageNote note={shown.usageNote} />}
                        </>
                    )}
                    onVocabClick={onVocabClick}
                />
            );
        }

        case 'form-choice': {
            const shown = exercise.point ?? point;
            if (!shown) return null;
            return (
                <SentenceClozeCard
                    api={api}
                    sentence={exercise.sentence}
                    header={(
                        <>
                            <GrammarCardHeader point={shown} memoryStrength={exercise.mode === 'drill' ? null : grammarStrength} answered={answered} />
                            {/* Every option is the same word: the translation says which form is meant. The form is never named before answering, since its name would be the answer. */}
                            <SentenceCue instruction="Choose what fits the sentence" english={exercise.sentence.sentence.en[0]?.text} />
                        </>
                    )}
                    feedbackExtra={shown.usageNote && <UsageNote note={shown.usageNote} />}
                    onVocabClick={onVocabClick}
                />
            );
        }

        case 'conjugation': {
            const shown = exercise.point ?? point;
            if (!shown) return null;
            return (
                <SingleAnswerCard
                    api={api}
                    kind="conjugation"
                    // The form's name is above the pairs, once: the label does not repeat it.
                    inputLabel="Your answer"
                    // The word the form is made from: the field starts where the change does.
                    inputPlaceholder={exercise.prompt.lemma}
                    placeholderLang="ja"
                    // A screen reader hears the form asked with the field, as a sighted learner sees it above.
                    inputDescribedBy={CONJUGATION_FORM_LABEL_ID}
                    correctAnswer={() => <ConjugationAnswer prompt={exercise.prompt} size={answered ? 'lg' : 'sm'} />}
                    revealable
                    onVocabClick={onVocabClick}
                >
                    <GrammarCardHeader point={shown} memoryStrength={exercise.mode === 'drill' ? null : grammarStrength} answered={answered} />
                    <ConjugationPrompt prompt={exercise.prompt} answered={answered} />
                </SingleAnswerCard>
            );
        }

        case 'study':
            if (!point) return null;
            return (
                <StudyCard
                    api={api}
                    sentence={exercise.sentence}
                    header={(
                        <>
                            {/* The study view has no answer to spoil. */}
                            <GrammarCardHeader point={point} memoryStrength={grammarStrength} answered>
                                {point.usageNote && <UsageNote note={point.usageNote} centered />}
                            </GrammarCardHeader>
                            <SentenceCue instruction="No quizzable words in this example. Study it instead." english={exercise.sentence.en[0]?.text ?? ''} />
                        </>
                    )}
                    onVocabClick={onVocabClick}
                />
            );
    }
}

interface ListeningClozeProps {
    api: ExerciseTurnApi;
    vocab: Vocabulary;
    exercise: Extract<Exercise, { kind: 'listening-cloze' }>;
    memoryStrength: number;
    onVocabClick: (vocabId: string) => void;
}

/**
 * The listening cloze on the sentence cloze card (issue #165): its sentence plays once on show,
 * replays on its control or the replay key, and, when it cannot be heard (the clip failed, or the
 * learner asked for the text, which stops it), shows its translation, so the card is answered as
 * the production cloze is rather than blocking the session; that answer credits nothing
 * (`turn.unheard`, effects.ts). A clip blocked from playing by itself (autoplay) is not a failure:
 * the control is there to press. A right answer shows the word as written, with its reading.
 */
function ListeningCloze({ api, vocab, exercise, memoryStrength, onVocabClick }: ListeningClozeProps) {
    const control = useClip(exercise.audio.clip);
    // `played` resolves when playback starts: the clip counts as heard once that play has ended
    // (played through, or stopped), so the control says "Play" for the whole first play.
    const [started, setStarted] = useState(false);
    const [heard, setHeard] = useState(false);
    if (started && !control.playing && !heard) setHeard(true);
    const unheard = api.turn?.unheard === true;
    const onOutcome = (outcome: ClipOutcome) => {
        if (outcome === 'played') setStarted(true);
        else if (outcome === 'failed') api.markUnheard();
    };

    const playOnShow = useEffectEvent(() => { void control.play().then(onOutcome); });
    useEffect(() => playOnShow(), []);

    return (
        <SentenceClozeCard
            api={api}
            sentence={exercise.sentence}
            header={(
                <ListeningClozeHeader
                    vocab={vocab}
                    sentence={exercise.cloze.sentence}
                    memoryStrength={memoryStrength}
                    control={control}
                    heard={heard}
                    answered={!!api.turn?.feedback}
                    unheard={unheard}
                    onUnheard={() => {
                        control.stop();
                        api.markUnheard();
                    }}
                    onOutcome={onOutcome}
                />
            )}
            onVocabClick={onVocabClick}
            onReplay={() => void control.play().then(onOutcome)}
            revealWhenRight
        />
    );
}
