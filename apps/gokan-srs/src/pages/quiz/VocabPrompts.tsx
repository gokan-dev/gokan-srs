import { motion } from "framer-motion";
import { KEIGO_KIND_LABEL, TagsLookup, headwordOf, type ClipOutcome, type Sentence, type Tags, type Vocabulary } from "@gokan/dataset-schema";
import { useResponsive } from "../../context/Responsive/useResponsive";
import { MasteryRing } from "../../components/MasteryRing";
import { JlptChip } from "../../components/JlptChip";
import { TagChip } from "../../components/TagChip";
import { KanjiSpellingNote } from "../../components/KanjiSpellingNote";
import { KeigoLine } from "../../components/KeigoLine";
import type { ExerciseRegister } from "../../services/exercise/types";
import { InteractiveSentence } from "../../components/InteractiveSentence";
import { Headword } from "../../components/quiz/Headword";
import { Ruby } from "../../components/Ruby";
import { ExpandableSenses } from "../../components/quiz/ExpandableSenses";
import { QuizMasteryCorner } from "../../components/quiz/QuizMasteryCorner";
import { PlayControl } from "../../components/PlayButton";
import type { ClipControl } from "../../hooks/useClip";
import { TextButton } from "../../components/ui/TextButton";
import { REPLAY_SHORTCUT } from "../../hooks/useQuizFocusManagement";
import { emphasizeGloss } from "../../utils/productionCloze.utils";
import { glossPromptLines } from "../../utils/synonymContext.utils";
import { getCoarsePosLabels, getUniquePosTags, getUniqueRelatedCompounds } from "./quizFormatting";

// The vocab activity's prompts: what each of its exercises shows above the answer.
// The answering itself (input, hints, feedback) is the shared card's.

interface VocabPromptProps {
    vocab: Vocabulary;
    /** True once the card is answered: the answer and the word's page may show. */
    answered: boolean;
    memoryStrength: number;
    /** Opens the word's page; the session pauses there instead of ending. */
    onOpenWord?: () => void;
}

/** The reading quiz: the written form, with what tells homographs apart. */
export function ReadingPrompt({ vocab, answered, memoryStrength, onOpenWord }: VocabPromptProps) {
    const { isMobile } = useResponsive();
    // The word's page opens from the headword only once the card is answered.
    const openWord = answered ? onOpenWord : undefined;
    const posTags = getUniquePosTags(vocab.senses, true);
    const compounds = getUniqueRelatedCompounds(vocab.senses);

    return (
        <>
            {isMobile ? (
                <div className="mb-4 text-center">
                    <div className="mb-2 flex justify-center">
                        <Headword vocab={vocab} size="md" onClick={openWord} />
                    </div>
                    {(vocab.senses.length > 0 || vocab.jlptLevel) && (
                        <div className="flex flex-wrap justify-center gap-1 items-center">
                            {vocab.jlptLevel && <JlptChip level={vocab.jlptLevel} />}
                            {posTags.slice(0, 3).map(rawTag => (
                                <TagChip key={rawTag} size="sm">{TagsLookup[rawTag as Tags]}</TagChip>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                <>
                    <div className="flex justify-end mb-4">
                        <MasteryRing memoryStrength={memoryStrength} size={50} />
                    </div>

                    <div className="text-center mb-8">
                        <div className="flex justify-center mb-4">
                            <Headword vocab={vocab} size="lg" onClick={openWord} />
                        </div>

                        {/* Disambiguation helpers */}
                        <div className="flex flex-col items-center py-1 gap-3">
                            {(vocab.senses.length > 0 || vocab.jlptLevel) && (
                                <div className="flex flex-wrap justify-center items-center gap-2">
                                    {vocab.jlptLevel && <JlptChip level={vocab.jlptLevel} />}
                                    {posTags.map(rawTag => <TagChip key={rawTag}>{TagsLookup[rawTag as Tags]}</TagChip>)}
                                </div>
                            )}

                            {compounds.length > 0 && (
                                <div className="text-sm text-primary font-gothic">
                                    {compounds.slice(0, 4).join(' ・ ')}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}

            {/* Glosses: feedback only, all senses */}
            {answered && <ExpandableSenses senses={vocab.senses} maxDefs={isMobile ? 3 : 5} />}
        </>
    );
}

interface MeaningPromptProps extends VocabPromptProps {
    /** The context sentence, in context mode. */
    sentence: Sentence | null;
    /** Context mode was asked for: without a sentence, the card says it fell back. */
    contextRequested: boolean;
    onVocabClick?: (vocabId: string) => void;
}

/** The meaning quiz: the word alone, or in its context sentence. */
export function MeaningPrompt({ vocab, answered, memoryStrength, onOpenWord, sentence, contextRequested, onVocabClick }: MeaningPromptProps) {
    const { isMobile } = useResponsive();

    return (
        <>
            <div className="flex flex-col items-center mb-8">
                <div className="flex justify-end w-full mb-4">
                    {!isMobile && (
                        <div className="flex flex-col items-center gap-1 mt-4 opacity-50 hover:opacity-100 transition-opacity">
                            <MasteryRing memoryStrength={memoryStrength} size={50} />
                        </div>
                    )}
                </div>

                <h2 className="text-xl md:text-2xl font-serif text-secondary text-center leading-relaxed max-w-2xl mx-auto">
                    {sentence ? (
                        <>
                            What is the original meaning of <span lang="ja" className="font-mincho text-primary font-semibold mx-1">{headwordOf(vocab)}</span> in this sentence?
                        </>
                    ) : (
                        <>What is the meaning of this word?</>
                    )}
                </h2>
                {/* Context mode is authoritative: a failed sentence load is said, never
                    silently downgraded to the word alone. */}
                {contextRequested && !sentence && (
                    <p className="text-xs text-secondary/70 mt-2 font-sans italic">
                        Context sentence unavailable, showing the standard quiz instead.
                    </p>
                )}
            </div>

            <div className="text-center mb-6">
                {sentence ? (
                    <div className="mb-4">
                        <div className="text-2xl font-serif text-primary mb-2 leading-relaxed">
                            <InteractiveSentence
                                sentence={sentence}
                                targetVocabId={vocab.id}
                                onVocabClick={onVocabClick}
                                showFurigana={answered}
                                allowTargetClickable={answered}
                            />
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col items-center mb-4">
                        <Headword
                            vocab={vocab}
                            size="md"
                            showReading={answered}
                            onClick={answered ? onOpenWord : undefined}
                        />
                        {/* Shown before answering: a word in kana can share its kana with
                            another word (いる is 居る and 要る), and the kanji spelling tells
                            them apart. It is also how the learner meets that spelling. */}
                        <KanjiSpellingNote vocab={vocab} className="mt-3" />
                    </div>
                )}

                {(vocab.senses.length > 0 || vocab.jlptLevel) && (
                    <div className="flex flex-wrap justify-center items-center gap-2 mt-2">
                        {vocab.jlptLevel && <JlptChip level={vocab.jlptLevel} />}
                        {getUniquePosTags(vocab.senses).map(rawTag => (
                            <TagChip key={rawTag}>{TagsLookup[rawTag as Tags]}</TagChip>
                        ))}
                    </div>
                )}
            </div>

            {/* Glosses: feedback only */}
            {answered && (
                <ExpandableSenses
                    senses={vocab.senses}
                    maxDefs={5}
                    heading={<p className="font-semibold text-primary mb-1">Meanings:</p>}
                    footer={sentence?.en[0] && (
                        <div className="mt-4 pt-4 border-t border-divider">
                            <p className="font-semibold text-primary mb-1">Translation:</p>
                            <p className="italic text-secondary">{sentence.en[0].text}</p>
                        </div>
                    )}
                />
            )}
        </>
    );
}

/** A keigo word's kind, as a chip beside its word type on a production card (issue #316): "Humble". */
function RegisterChips({ register }: { register: ExerciseRegister | undefined }) {
    const kinds = [...new Set(register?.lines.map(line => line.kind) ?? [])];
    return kinds.map(kind => <TagChip key={kind}>{KEIGO_KIND_LABEL[kind].name}</TagChip>);
}

/**
 * A keigo word's plain word on a production card, under its chips: "Humble form of いる", in
 * Japanese, since the chip alone leaves いらっしゃる and おいでになる open; a family word's side.
 */
function RegisterLines({ register, className }: { register: ExerciseRegister | undefined; className: string }) {
    if (!register || register.prompt.length === 0) return null;
    return (
        <div className={`space-y-1 ${className}`}>
            {register.prompt.map((line, at) => <KeigoLine key={at} line={line} linked={false} />)}
        </div>
    );
}

/**
 * The production quiz from a gloss: English in, the word out, the only direction
 * that starts from English. Nothing Japanese shows before feedback but a keigo
 * word's plain word (issue #316: "Humble form of いる", never the word itself),
 * which is not the answer and without which the register asked is open: the
 * written form is the answer. When a sentence with the word exists, the
 * production cloze is served instead (ProductionClozeHeader), whose sentence
 * disambiguates near-synonyms a gloss list cannot (必ず vs 常に); the target word
 * stays hidden there too.
 */
export function ProductionPrompt({ vocab, answered, memoryStrength, onOpenWord, register }: VocabPromptProps & { register?: ExerciseRegister }) {
    const { isMobile } = useResponsive();

    // The same lines grading reads as this card's cue (glossPromptLines).
    const promptLines = glossPromptLines(vocab.senses).map(line => line.join(', '));

    return (
        <>
            <div className="flex flex-col items-center mb-6">
                <div className="flex justify-end w-full mb-4">
                    {!isMobile && (
                        <div className="flex flex-col items-center gap-1 mt-4 opacity-50 hover:opacity-100 transition-opacity">
                            <MasteryRing memoryStrength={memoryStrength} size={50} />
                        </div>
                    )}
                </div>

                <h2 className="text-xl md:text-2xl font-serif text-secondary text-center leading-relaxed max-w-2xl mx-auto">
                    Which word means this?
                </h2>
            </div>

            {/* The English prompt. No Japanese on this card before feedback but a keigo word's plain word. */}
            <div className="text-center mb-6">
                <div className={`font-serif text-primary leading-relaxed ${isMobile ? 'text-xl' : 'text-2xl'}`}>
                    {promptLines[0]}
                </div>

                {promptLines.length > 1 && (
                    <div className="mt-3 space-y-1 text-sm text-primary font-sans">
                        {promptLines.slice(1).map((line, index) => (
                            <p key={index}>{line}</p>
                        ))}
                    </div>
                )}

                {/* The word type (verb / noun / adjective) narrows down which of
                    several words with the same gloss is wanted, so it shows before
                    feedback - a plain coarse label, not the full grammatical class. */}
                {(vocab.senses.length > 0 || vocab.jlptLevel || register) && (
                    <div className="flex flex-wrap justify-center items-center gap-2 mt-4">
                        {vocab.jlptLevel && <JlptChip level={vocab.jlptLevel} />}
                        {getCoarsePosLabels(vocab.senses).map(label => <TagChip key={label}>{label}</TagChip>)}
                        <RegisterChips register={register} />
                    </div>
                )}
                <RegisterLines register={register} className="mt-2" />
            </div>

            {/* The written form is the answer, so it appears only with feedback. */}
            {answered && (
                <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center"
                >
                    <button
                        type="button"
                        onClick={() => onOpenWord?.()}
                        disabled={!onOpenWord}
                        title={`Open the page for ${headwordOf(vocab)}`}
                        className="relative inline-flex items-start text-5xl leading-none text-primary font-mincho rounded underline decoration-dashed decoration-1 underline-offset-8 hover:opacity-80 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:no-underline"
                    >
                        <span><Ruby text={headwordOf(vocab)} reading={vocab.reading.primary} tone="text-secondary" /></span>
                    </button>
                    <KanjiSpellingNote vocab={vocab} className="mt-3" />
                </motion.div>
            )}
        </>
    );
}

/**
 * The production cloze's header: mastery, the word type, and the sentence's
 * English translation with the word the blank asks for emphasized (the matching
 * gloss bolded, or a small gloss label when the translation carries no verbatim
 * gloss), since the bare translation was too ambiguous to tell which word to give.
 */
export function ProductionClozeHeader({ vocab, sentence, memoryStrength, register }: { vocab: Vocabulary; sentence: Sentence; memoryStrength: number; register?: ExerciseRegister }) {
    const posLabels = getCoarsePosLabels(vocab.senses);
    const cueEmphasis = emphasizeGloss(sentence.en[0]?.text ?? '', vocab.senses.flatMap(s => s.glosses));

    return (
        <>
            <QuizMasteryCorner memoryStrength={memoryStrength} />

            {/* JLPT level + the word type being produced: a coarse cue that helps
                pick the right word among near-synonyms, without leaking it. */}
            {(vocab.jlptLevel || posLabels.length > 0 || register) && (
                <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
                    {vocab.jlptLevel && <JlptChip level={vocab.jlptLevel} />}
                    {posLabels.map(label => <TagChip key={label}>{label}</TagChip>)}
                    <RegisterChips register={register} />
                </div>
            )}
            <RegisterLines register={register} className="text-center mb-3" />

            <p className="text-center text-sm text-secondary font-sans mb-1">
                Fill in the blank
                {!cueEmphasis.inline && cueEmphasis.labelGlosses.length > 0 && (
                    <span className="text-accent font-semibold"> · {cueEmphasis.labelGlosses.join(' / ')}</span>
                )}
            </p>
            <p className="text-center text-lg text-primary font-serif mb-8">
                {cueEmphasis.inline ? (
                    <>
                        {cueEmphasis.inline.before}
                        <span className="text-accent font-semibold">{cueEmphasis.inline.match}</span>
                        {cueEmphasis.inline.after}
                    </>
                ) : (
                    sentence.en[0]?.text
                )}
            </p>
        </>
    );
}

interface ListeningClozeHeaderProps {
    vocab: Vocabulary;
    sentence: Sentence;
    memoryStrength: number;
    /** The sentence's clip, played once on show by the card. */
    control: ClipControl;
    /** True once the clip has played at least once (the control then reads "Play again"). */
    heard: boolean;
    /** True once the card is answered: the translation comes with the feedback. */
    answered: boolean;
    /**
     * True when the sentence cannot be heard (its clip failed, or the learner asked for the text):
     * the translation shows at once, and the card is answered as the production cloze is.
     */
    unheard: boolean;
    /** Shows the translation instead of the sound (muted, or nowhere to listen), and stops the clip. */
    onUnheard: () => void;
    /** Told how a press's start ended, so a clip that cannot play has the card fall back. */
    onOutcome: (outcome: ClipOutcome) => void;
}

/**
 * The listening cloze's header (issue #165): mastery, the instruction, the play control (the
 * sentence plays once on show; replayed by the control or its key) and, once answered or when the
 * sentence cannot be heard, its translation. Before that no English shows: the sound is the cue.
 */
export function ListeningClozeHeader({ vocab, sentence, memoryStrength, control, heard, answered, unheard, onUnheard, onOutcome }: ListeningClozeHeaderProps) {
    const english = sentence.en[0]?.text;
    return (
        <>
            <QuizMasteryCorner memoryStrength={memoryStrength} />

            {vocab.jlptLevel && (
                <div className="mb-4 flex justify-center">
                    <JlptChip level={vocab.jlptLevel} />
                </div>
            )}

            <p className="text-center text-sm text-secondary font-sans mb-3">
                {unheard ? 'Fill in the blank' : 'Type the word you hear'}
            </p>
            <div className="flex justify-center mb-3">
                <PlayControl control={control} heard={heard} shortcut={REPLAY_SHORTCUT} onOutcome={onOutcome} />
            </div>

            {answered || unheard ? (
                english && <p className="text-center text-lg text-primary font-serif mb-8">{english}</p>
            ) : (
                <p className="text-center mb-8">
                    <TextButton onClick={onUnheard}>Can't listen now? Show the translation</TextButton>
                </p>
            )}
        </>
    );
}
