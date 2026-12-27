import { FORMALITY_LABEL, type GrammarFormality } from "../../utils/grammarFormality.utils";
import type { ReactNode } from "react";
import { ArrowDown } from "lucide-react";
import type { GrammarContrastCase, GrammarPoint } from "@gokan/dataset-schema";
import type { ConjugationPair, GrammarBlankPlan, GrammarConjugationPrompt } from "../../context/quiz/grammarReducer";
import { JlptChip } from "../../components/JlptChip";
import { Chip } from "../../components/ui/Chip";
import { ContrastCaseText } from "../../components/ContrastCaseText";
import { MixedText } from "../../components/MixedText";
import { QuizMasteryCorner } from "../../components/quiz/QuizMasteryCorner";
import { InflectedForm } from "../../components/quiz/InflectedForm";
import { stemChange } from "../../utils/stemEnding.utils";
import { looksIchidanLabel, wordClassLabel } from "../../utils/grammarWordClass.utils";
import type { ExerciseCue } from "../../components/quiz/cues";
import { PointLink } from "./PointLink";

const SITUATION_CUE: ExerciseCue = 'Choose what fits the situation best';

// The grammar activity's prompts: what each of its exercises shows above the answer.
// The answering itself (inputs, hints, feedback) is the shared card's.

interface GrammarCardHeaderProps {
    point: Pick<GrammarPoint, 'id' | 'jlptLevel'>;
    /** Null shows no ring: a drill's card moves no mastery. */
    memoryStrength: number | null;
    /** The point's page is a spoiler until the card is answered (see PointLink). */
    answered: boolean;
    /** The register of the form shown, when the card asks for one. */
    formalityLevel?: GrammarFormality;
    /** Which of the point's equivalent forms this card drills. */
    realization?: GrammarBlankPlan['realization'];
    children?: ReactNode;
}

/** The top of every grammar card: mastery, JLPT, the register asked for, the link to the point once answered. */
export function GrammarCardHeader({ point, memoryStrength, answered, formalityLevel, realization, children }: GrammarCardHeaderProps) {
    return (
        <>
            {memoryStrength !== null && <QuizMasteryCorner memoryStrength={memoryStrength} />}
            <div className="mb-4">
                <div className="flex items-center justify-center gap-2">
                    <JlptChip level={point.jlptLevel} />
                    {/* The structured formality, never the free-text usage note, which names the form on some points and would hand over the answer (#42). */}
                    {formalityLevel && (
                        <Chip>{FORMALITY_LABEL[formalityLevel]}</Chip>
                    )}
                    {realization && realization.total > 1 && realization.metAnother && (
                        <span
                            className="text-xs font-sans text-tertiary"
                            title="This rule has several equivalent forms. One is drilled per review, and they share one mastery score."
                        >
                            form {realization.index} of {realization.total}
                        </span>
                    )}
                    <PointLink pointId={point.id} revealed={answered} />
                </div>
                {children}
            </div>
        </>
    );
}

/**
 * Under a drill card's feedback, after a wrong pick: the contrast case that covers the
 * pair, when the dataset has one. On a sentence card the option's own note says why it does
 * not fit; on a case card this block is the only explanation.
 * `guidanceOnly` on a case card, whose question is the case's situation.
 */
export function DrillContrastNote({ contrast, guidanceOnly = false }: { contrast: GrammarContrastCase; guidanceOnly?: boolean }) {
    return <ContrastCaseText contrast={contrast} label="Which one, and when" guidanceOnly={guidanceOnly} className="mt-3" />;
}

/**
 * A grammar point's usage note on its card (under the feedback, or under the study card's header,
 * `centered`). English with Japanese runs in it ("は marks the topic (私は学生です)."): the English in
 * the UI sans, as every English cue is, each Japanese run in a Japanese face (MixedText). Upright:
 * a CJK face has no italic, and a synthetic oblique of it reads badly.
 */
export function UsageNote({ note, centered = false }: { note: string; centered?: boolean }) {
    return (
        <p className={`text-xs font-sans text-secondary ${centered ? 'text-center mt-1 max-w-sm mx-auto' : 'mt-2'}`}><MixedText text={note} /></p>
    );
}

/** The cue above a sentence: what to do, then the English it starts from (none while a choice card is unanswered: the sentence is read). */
export function SentenceCue({ instruction, form, english }: {
    instruction: ExerciseCue;
    /** The form a blank asks of its given word (AnswerSlot.givenForm), named once here, not over the blank. */
    form?: string;
    english?: string;
}) {
    return (
        <>
            <p className={`text-center text-sm text-secondary font-sans ${english ? 'mb-1' : 'mb-8'}`}>
                {instruction}
                {/* The name wraps as one unit after the dot, never inside (causative- / passive). */}
                {form && <span className="text-tertiary"> · <span className="whitespace-nowrap">{form}</span></span>}
            </p>
            {english && <p className="text-center text-lg text-primary font-serif mb-8">{english}</p>}
        </>
    );
}

/**
 * A drill's contrast-case card asks a situation, not a sentence: what to do, then the case's
 * situation (English, its Japanese runs in a Japanese face), the points picked among under it.
 * "Best": the card is graded on the case's preference, and a wrong option may fit, less well.
 */
export function SituationCue({ situation }: { situation: string }) {
    return (
        <>
            <p className="text-center text-sm text-secondary font-sans mb-1">{SITUATION_CUE}</p>
            <p className="text-center text-lg text-primary font-sans mb-2"><MixedText text={situation} /></p>
        </>
    );
}

/** The drill's form name, which its answer field is described by (one drill on screen at a time). */
export const CONJUGATION_FORM_LABEL_ID = "conjugation-form";

/**
 * The transformation drill's prompt, for `kind: 'inflection'` points: the ones
 * whose identity is a derivation rather than a fixed marker, so a sentence cloze
 * has nothing invariant to blank. A dictionary form, then the form asked for.
 * On the point's first review a solved pair from the same point sits beside it,
 * laid out the same (issue #279): the learner copies a pattern rather than decoding
 * a label. Once answered, the asked pair is solved too, its changed ending underlined.
 */
export function ConjugationPrompt({ prompt, answered }: { prompt: GrammarConjugationPrompt; answered: boolean }) {
    const asked = <PairColumn pair={prompt} solved={answered} beside={!!prompt.model} />;
    // On a base-form drill the class waits for the answer, then says when the verb only looks ichidan.
    // Until then its line keeps its height, invisible (to screen readers too) over a plain "Verb" that
    // gives nothing away, so the pair, the field and the feedback do not move down on answering.
    const classShown = !prompt.classHidden || answered;
    return (
        <>
            <p className={`text-center text-xs text-tertiary font-sans mb-1 ${classShown ? '' : 'invisible'}`} data-word-class>
                {classShown
                    ? <MixedText text={prompt.classHidden && prompt.looksIchidan ? looksIchidanLabel() : wordClassLabel(prompt.wordClass)} />
                    : 'Verb'}
            </p>
            {/* Named once: both pairs always ask the same form, so each column keeps only its arrow. */}
            <p id={CONJUGATION_FORM_LABEL_ID} data-form-label className="type-label text-center mb-3">{prompt.formLabel}</p>
            {prompt.model ? (
                <div className="grid grid-cols-2 divide-x divide-divider">
                    <div className="px-2" role="group" aria-label="Example">
                        <PairColumn pair={prompt.model} solved model />
                    </div>
                    <div className="px-2">{asked}</div>
                </div>
            ) : asked}
        </>
    );
}

/**
 * One dictionary form, the arrow, and the form: solved (its ending underlined, as the
 * dictionary form's, its reading as furigana), or a "?" while it is the question. The model
 * is drawn in the secondary tone, so the asked pair stays the one in front.
 */
function PairColumn({ pair, solved, model = false, beside = false }: {
    pair: ConjugationPair;
    solved: boolean;
    model?: boolean;
    /** Drawn beside a model: its open question is a "?" level with the model's answer. */
    beside?: boolean;
}) {
    const change = stemChange(pair.lemma, pair.target);
    const tone = model ? 'text-secondary' : 'text-primary';
    // Two pairs share the card's width: a long form (書かせられる) wraps at its stem rather than
    // overflow a phone, and below 360px its ending, kept whole, only fits at text-xl.
    const size = model || beside ? 'text-xl min-[360px]:text-2xl sm:text-3xl' : 'text-3xl';
    return (
        <div className="text-center">
            <p lang="ja" className={`${size} font-mincho ${tone} leading-snug`}>
                {solved ? <InflectedForm written={pair.lemma} ending={change.lemmaEnding} /> : pair.lemma}
            </p>
            <p lang="ja" className="text-sm text-tertiary font-gothic mt-1">{pair.lemmaReading}</p>
            <div className="mt-3">
                <ArrowDown className="inline-block w-5 h-5 text-tertiary" aria-hidden="true" />
            </div>
            {solved ? (
                <p lang="ja" className={`${size} font-mincho ${tone} leading-loose mt-1`}>
                    <InflectedForm written={pair.target} reading={pair.targetReading} ending={change.formEnding} tone="text-tertiary" />
                </p>
            ) : beside && (
                // Level with the model's form, so the two pairs read across.
                <p className={`${size} font-mincho text-tertiary leading-loose mt-1`} aria-hidden="true">?</p>
            )}
        </div>
    );
}

/** The drill's answer, with every other form accepted. */
export function ConjugationAnswer({ prompt, size }: { prompt: GrammarConjugationPrompt; size: 'sm' | 'lg' }) {
    return (
        <>
            <AnswerWithReading written={prompt.target} reading={prompt.targetReading} ending={stemChange(prompt.lemma, prompt.target).formEnding} size={size} />
            {size === 'lg' && prompt.alternatives && prompt.alternatives.length > 0 && (
                <p className="text-xs text-tertiary font-sans mt-2">
                    also accepted: {prompt.alternatives.join(', ')}
                </p>
            )}
        </>
    );
}

/**
 * The correct answer with its reading above it as furigana.
 *
 * The reading is the whole point: this drill's answers are kanji-stemmed, so
 * showing only the written form hides a READING error entirely. A learner who
 * answered たくないです for 高くないです was shown 高くないです back and had no way
 * to see that the mistake was in たか, not in the inflection they were being
 * tested on.
 *
 * Falls back to the written form alone when the two are identical, which is the
 * case for any kana-only answer (するとく, 見たい's kana twin) - furigana that
 * repeats the line below it is just noise.
 */
function AnswerWithReading({ written, reading, ending, size }: { written: string; reading: string; ending: string; size: 'sm' | 'lg' }) {
    const main = size === 'lg' ? 'text-2xl' : 'text-base';

    // Ruby already renders plain text without a reading: this return is for the line height,
    // leading-loose only where a reading needs the room.
    if (!reading || reading === written) {
        return <p className={`${main} font-mincho text-primary`}><InflectedForm written={written} ending={ending} /></p>;
    }

    return (
        <p className={`${main} font-mincho text-primary leading-loose`}>
            <InflectedForm written={written} reading={reading} ending={ending} tone="text-tertiary" />
        </p>
    );
}
