import type { ReactNode, Ref } from "react";
import { ArrowDown } from "lucide-react";
import { blankWidthEm } from "../../utils/blankWidth";
import { AnswerInput } from "./AnswerInput";

interface ClozeBlankProps {
    value: string;
    onChange: (value: string) => void;
    /** A Japanese blank with "Type romaji as kana" on (ExerciseTurnApi.convertsRomaji). */
    convertsRomaji: boolean;
    inputRef?: Ref<HTMLInputElement>;
    /** Tailwind border classes for the underline (see blankBorderClass). */
    borderClass: string;
    feedbackShown: boolean;
    /** 0 none, 1 gloss shown, 2 answer revealed (the input then holds the answer). */
    hintLevel: number;
    onHint: () => void;
    gloss: string;
    /** The dictionary form the blank asks a form of (AnswerSlot.given), shown over it. */
    given?: string;
    /** Shown under the blank once answered, e.g. the correct form. */
    reveal?: ReactNode;
}

/**
 * One inline answer blank in a sentence: an underline input sized from what is typed
 * (never from the answer, which would leak its length), a "?" hint that shows the gloss
 * then the answer, and a slot under it for the correct form after answering. Shared by
 * the grammar cloze and the vocab production cloze. A blank that asks for a form of
 * a named word carries that word directly over it, with the drill's arrow (飲む ↓), and
 * starts from it as its placeholder until answered: the field visibly belongs to the word
 * it changes (issue #279). The form's name goes in the card's cue line, never over the
 * blank, so the label stays no wider than the field and the sentence reads as one line.
 * The word is centred over the field alone. Once answered the given word has done its work:
 * the label goes, an empty field (a reveal) goes too, leaving the revealed form inline on the
 * sentence's line, and a typed answer sits over the right form, which stays on that line.
 */
export function ClozeBlank({ value, onChange, convertsRomaji, inputRef, borderClass, feedbackShown, hintLevel, onHint, gloss, given, reveal }: ClozeBlankProps) {
    const revealed = hintLevel >= 2;
    const answered = feedbackShown || revealed;
    const showsGiven = !!given && !answered;
    // An answered given blank left empty holds nothing worth drawing: only its reveal.
    if (given && answered && !value) {
        return <span data-answered-given className="inline-flex mx-0.5 align-baseline">{feedbackShown && reveal}</span>;
    }
    const input = (
        <AnswerInput
            inputRef={inputRef}
            value={value}
            onValueChange={onChange}
            convertsRomaji={convertsRomaji}
            disabled={answered}
            // Once answered the blank holds nothing: the given word as its placeholder would read as its answer.
            placeholder={answered ? undefined : given}
            // Wide enough for the placeholder: the given word is on screen already, so it leaks nothing.
            style={{ width: `${blankWidthEm(value || given || '')}em` }}
            className={`border-b-2 bg-transparent text-center focus:outline-none transition-colors font-gothic caret-accent placeholder:text-input-placeholder ${given ? 'placeholder:font-gothic' : 'placeholder:font-sans'} ${borderClass}`}
        />
    );
    // An answered given blank stacks the typed answer over the right form as plain rows of an
    // inline-block, whose baseline is its last row's: the right form sits on the sentence's line,
    // and the text after the blank (。) with it, rather than between the two rows.
    if (given && answered) {
        return (
            <span data-answered-given className="inline-block mx-0.5 text-center align-baseline">
                <span className="block">{input}</span>
                {feedbackShown && reveal && <span className="block mt-1">{reveal}</span>}
            </span>
        );
    }
    return (
        <span className={`inline-flex flex-col items-center mx-0.5 ${showsGiven ? 'align-bottom pt-5' : 'align-middle'}`}>
            <span className="inline-flex items-center gap-1">
                {/* The given word is centred over the field alone, not the field and its "?",
                    and set above it out of flow, so it never widens the blank. */}
                <span className="relative inline-flex">
                    {showsGiven && (
                        <span data-given className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 inline-flex items-center gap-1 text-base text-secondary font-gothic whitespace-nowrap leading-none">
                            <span lang="ja">{given}</span>
                            <ArrowDown className="w-3.5 h-3.5 text-tertiary" aria-hidden="true" />
                        </span>
                    )}
                    {input}
                </span>
                {!answered && (
                    <button
                        type="button"
                        onClick={onHint}
                        className="text-xs text-secondary hover:text-primary transition-colors font-gothic w-4 h-4 rounded-full border border-divider flex items-center justify-center shrink-0"
                        aria-label="Show hint"
                    >
                        ?
                    </button>
                )}
            </span>
            {!feedbackShown && hintLevel === 1 && (
                <span className="text-xs text-secondary font-sans mt-1 whitespace-nowrap">
                    {gloss || 'No hint available'}
                </span>
            )}
            {feedbackShown && reveal}
        </span>
    );
}
