// src/services/exercise/types.ts
//
// The exercise engine's vocabulary. Every quiz the app serves (reading, meaning,
// production, both clozes, the conjugation drill) is an Exercise: a prompt plus
// answer slots. What differs between exercises is data on the slots, never a
// separate grading path, so a rule added to the grader reaches every exercise.
import type { AudioRef, GrammarContrastCase, KeigoKind, KeigoLine, KeigoSide, Sentence, SynonymRelation, Vocabulary } from '@gokan/dataset-schema';
import type { DrillPointInfo } from '../../models/grammar.model';
import type { AnswerResult, Leniency } from '../../utils/answerMatching';
import type { ClozeSentence } from '../../utils/clozeSentence.utils';
import type { InflectableWord } from '../../utils/inflection.utils';
import type { ProductionCloze } from '../../utils/productionCloze.utils';
import type { QuizMode, QuizType } from '../../utils/srs.utils';
import type { ProductionCue } from '../../utils/synonymContext.utils';
import type { GrammarBlankPlan, GrammarConjugationPrompt } from '../../context/quiz/grammarReducer';
import type { DemonstrativeParadigm } from './demonstratives';
import type { AskedForm, Diagnosis } from './diagnosis';
import type { SynonymOutcome, WordRelation } from './wordRelation';

type GrammarRealization = NonNullable<GrammarBlankPlan['realization']>;

/** Every exercise the app serves. A switch over it must name each one, so a new kind fails to compile until it is handled. */
export type ExerciseKind = 'reading' | 'meaning' | 'production' | 'production-cloze' | 'listening-cloze' | 'grammar-cloze' | 'grammar-choice' | 'form-choice' | 'conjugation' | 'study';

/** The item an exercise reviews: one direction of a word, or a grammar point. Its SRS entry is what a `review` effect moves. */
export type HostItem =
    | { kind: 'vocab'; vocabId: string; quizType: QuizType; quizMode: QuizMode }
    | { kind: 'grammar'; grammarId: string };

/**
 * What grading reads off a word: its forms, and `senses` for the part-of-speech
 * tags the inflection generator needs. A word without `senses` simply has no
 * inflections, and only its dictionary forms are accepted.
 */
export type WordForms = Pick<Vocabulary, 'reading' | 'writtenForm' | 'mergedVocabs' | 'usuallyKana'> & Partial<Pick<Vocabulary, 'senses'>>;

/** One near-synonym of a slot's word, graded like the word itself when the answer misses it. */
export interface SynonymCandidate {
    vocabId: string;
    relation: SynonymRelation;
    vocab: WordForms;
    /** The pair as the dataset states it, read by relationOf (wordRelation.ts). */
    shared?: string[];
    curated?: boolean;
}

/**
 * How another form of the slot's word grades (食べた for 食べて). Production tests
 * the word, so any form is `correct`; a sentence blank also tests the conjugation,
 * so it is a near miss; the conjugation drill tests nothing else, so it is `off`.
 */
export type OtherFormGrade = 'correct' | 'minor_error' | 'off';

/**
 * `core` slots decide the exercise's result (worst of them). `support` slots only
 * scale the reward: a grammar sentence's vocab blanks never turn a demonstrated
 * construction into a failure.
 */
export type SlotRole = 'core' | 'support';

/**
 * The register another word of a keigo set is in, as an answer to the slot's word: its plain word
 * (いる for おる), another keigo form of that plain word (いらっしゃる, honorific), or the other side of
 * a family pair (母 for お母さん).
 */
export type RegisterOf =
    | { type: 'plain' }
    | { type: 'form'; kind: KeigoKind }
    | { type: 'pair'; kind: KeigoKind };

/** A word of the slot word's keigo set that answers it in another register: right meaning, wrong register. */
export interface RegisterCandidate {
    vocabId: string;
    vocab: WordForms;
    register: RegisterOf;
}

/**
 * The slot word's keigo in the sense the card asks (services/exercise/keigo.ts), resolved when the
 * exercise is built (issue #316).
 */
export interface SlotRegister {
    /**
     * The register the card asks for, or null on a cloze whose sentence does not say which sense it
     * asks (おる's 楽しみにしております): its keigo set's words are still another register, never a
     * typo, but the card claims none.
     */
    kind: KeigoKind | null;
    /** Whose family a pair word is said of, or null for a word that is no pair's side. */
    side: KeigoSide | null;
    /** The words that answer it in another register, graded a near miss. */
    candidates: RegisterCandidate[];
    /**
     * The bare noun of a beautified word (茶 for お茶): the word itself, since bikago is optional
     * in most speech, so its forms are accepted.
     */
    optional: WordForms[];
}

/** Set on a slot that asks for one dictionary word. */
export interface SlotWord {
    /**
     * The word this slot practises, credited when it is answered right. Absent on a
     * grammar marker, which practises the point rather than the word.
     */
    vocabId?: string;
    /** Names the word in feedback ("the word being tested was 狭い (せまい)"). */
    label: string;
    /** Names the word in the session ticker, where a credit to it is listed. */
    headword: string;
    lemma: InflectableWord | null;
    otherForm: OtherFormGrade;
    /** Its near-synonyms, tried only once the answer has missed the word itself. Empty turns the rule off. */
    candidates: SynonymCandidate[];
    /** Its keigo in the sense asked, when it is keigo there: another register is a near miss. */
    register?: SlotRegister;
}

/**
 * A conjugated word inside a slot's text (ある in があります), with the text around
 * it: the same text with the word in another of its forms is the right construction
 * in another conjugation. Only politeness changed (がある): correct, unless the card
 * asks for a register. Anything else (がありません, があった): a near miss.
 */
export interface SlotInflection {
    /** The slot's text before the word, in each spelling (written, kana). `''` when the word starts it. */
    lead: string[];
    word: InflectableWord;
    /** The word as the slot's text has it, inflection included (あります), in each spelling. */
    form: string[];
    /** The slot's text after the word's inflection, in each spelling. `''` when the word ends it. */
    tail: string[];
    /** True when the card asks for no register (no formality hint, or neutral), so plain for polite is right. */
    registerFree: boolean;
}

/** One option of a slot answered by picking (AnswerSlot.choices). */
export interface SlotChoice {
    text: string;
    /**
     * Why it does not fit, shown once the card is answered. On the right one only on a form
     * choice card, where every option says what form it is and what it means.
     */
    note?: string;
    /** The grammar point whose marker it is, when it is a wrong one (a contrast drill names what was picked by it). */
    pointId?: string;
    /** The contrast case that teaches the asked point against this one, shown after it is picked. */
    contrast?: GrammarContrastCase;
}

/** See AnswerSlot.script. */
export type AnswerScript = 'japanese' | 'english';

/** One answer the learner types. Built once when the exercise is built, so grading stays pure and synchronous. */
export interface AnswerSlot {
    /** Forms graded `correct` (a typo of one is a `minor_error`). */
    accept: string[];
    /** Forms that are right but not ideal (the wrong register, the dictionary form of a conjugated word): `minor_error` at best. */
    near: string[];
    leniency: Leniency;
    /** The script the answer is typed in: a Japanese answer's field converts romaji to kana as it is typed. */
    script: AnswerScript;
    role: SlotRole;
    /** What a fully revealed hint writes into the input, and the form a missed slot shows. */
    reveal: string;
    /** The first hint level. Empty when there is none. */
    gloss: string;
    /**
     * A dictionary form the blank shows, when the slot asks for the form of a word it
     * names: する beside a blank that wants してから. The word is given, so the answer
     * is how it connects.
     */
    given?: string;
    /**
     * The form asked of `given`, named as the conjugation drill names it ("Negative"), on an
     * inflection point's sentence card: named once in the card's cue line, as the drill names
     * it once above its pairs, with only the given word and the arrow over the blank (issue #279).
     */
    givenForm?: string;
    /**
     * The options, when the slot is answered by picking one instead of typing: the
     * right one (in `accept`) among forms the learner could confuse it with. Only
     * the exact text of a choice answers it. Picking is recognition, so a card
     * decided by choices earns a reduced gain (gradeExercise's strengthModifier,
     * which a grammar review applies; a vocab review takes none yet, so a vocab
     * exercise with choices needs applyEffects to pass it on first).
     */
    choices?: SlotChoice[];
    word?: SlotWord;
    /** The conjugated words of a grammar marker, each a near miss in any other conjugation. */
    inflections?: SlotInflection[];
    /** On a demonstrative's meaning slot, its series: a sibling's meaning is a neutral miss. */
    paradigm?: DemonstrativeParadigm;
    /**
     * On a slot asking one form of one verb (the conjugation drill, an inflection point's sentence
     * blank): the word and the form, so a wrong form is named (diagnosis.ts, issue #359).
     */
    asks?: AskedForm;
}

/** A slot answered with one of its word's near-synonyms instead of the word. */
export interface SynonymAnswer {
    vocabId: string;
    /** The typed word's headword, for the link to its page. */
    written: string;
    /** The typed word with its reading, for the feedback message. */
    label: string;
    /** What it earns (outcomeOf, or `register`). `confusable` is neutral: no credit, no penalty. */
    outcome: SynonymOutcome;
    /** The pair read against the cue: its tier, its shared meanings, the one the cue uses. Null on a register miss, which no synonym pair links. */
    relation: WordRelation | null;
    /** Set on a register miss (outcome `register`): the register the typed word is in. */
    register?: RegisterOf;
    /**
     * How the answer matched the word: one of its forms or an inflection of one
     * (`form`), or only through a typo or the lenient kanji skeleton (`loose`). Both
     * grade the same; only a `form` match names the word in a mix-up record.
     */
    match: SynonymMatch;
}

/** See SynonymAnswer.match. */
export type SynonymMatch = 'form' | 'loose';

/** A demonstrative's meaning slot answered with a sibling's meaning (それ answered "this"). Neutral: no credit, no penalty. */
export interface SiblingAnswer {
    /** The answer as typed, for the note. */
    answer: string;
    /** The siblings it names ("that" is both それ and あれ). */
    words: string[];
}

export interface SlotGrade {
    result: AnswerResult;
    /** The accepted form shown next to the answer: the one it matched, or `reveal`. */
    shown: string;
    synonym?: SynonymAnswer;
    sibling?: SiblingAnswer;
    /** A wrong typed form, named: what was written and how it differs from what was asked. Never changes `result`. */
    diagnosis?: Diagnosis;
}

/**
 * The session an exercise is answered in. A contrast drill (issue #249) is practice
 * outside the SRS: effectsOf decides nothing for it, so its answers write nothing.
 */
export type ExerciseMode = 'srs' | 'drill';

/**
 * A keigo word's lines, on a vocab exercise of it (issue #316): the production card and cloze show
 * them before answering (the kind as a chip, the plain word), when the sense asked is keigo; every
 * card's feedback says them (`note`).
 */
export interface ExerciseRegister {
    /** Its lines: their kinds are the production card's chips. */
    lines: KeigoLine[];
    /**
     * The lines the production card writes out before answering: all but a beautified word's
     * plain word (茶 for お茶), which is an accepted answer, so its chip alone says it.
     */
    prompt: KeigoLine[];
    /**
     * "おる is the humble form of いる.": the feedback's sentence, over the lines the card did not
     * write out before answering. Absent on a production card whose prompt showed them all.
     */
    note?: string;
}

interface ExerciseBase {
    /** The item this exercise reviews. */
    host: HostItem;
    /** Absent is `srs`: every exercise the sessions build. */
    mode?: ExerciseMode;
    /** Names the item in the session ticker. */
    label: string;
    slots: AnswerSlot[];
    /** The text in front of the learner, which decides whether a near-synonym answers a slot. */
    cue: ProductionCue;
    /** The asked word's keigo, on a vocab exercise of a keigo word. */
    register?: ExerciseRegister;
}

/**
 * One exercise: what it asks (slots), what decides a synonym (cue), and what its card
 * shows, keyed by kind. ExerciseCard switches on `kind`, so a new kind fails to compile
 * until it has a card.
 */
export type Exercise = ExerciseBase & (
    | { kind: 'reading' }
    /** `sentence` is the context sentence; `contextRequested` without one shows the fallback note. */
    | { kind: 'meaning'; sentence: Sentence | null; contextRequested: boolean }
    | { kind: 'production' }
    | { kind: 'production-cloze'; cloze: ProductionCloze; sentence: ClozeSentence }
    /**
     * The sentence is heard and shown with the word blanked; its translation comes with the
     * feedback (or at once, when the clip cannot play). `audio` is the sentence's clip, always set.
     */
    | { kind: 'listening-cloze'; cloze: ProductionCloze; sentence: ClozeSentence; audio: AudioRef }
    /** `point`: the point asked, on a chapter practice's card (issue #354), which names its own point, as a drill's choice card does. */
    | { kind: 'grammar-cloze'; sentence: ClozeSentence; realization?: GrammarRealization; point?: DrillPointInfo }
    /**
     * The sentence in Japanese only, its pattern picked among the forms it is confused with.
     * `point`: the point asked, on a contrast drill's card, which names its own point (a session's card shows the session's).
     * A drill's contrast-case card has no sentence (`null`): its `situation` is asked instead, the points picked among for it.
     */
    | { kind: 'grammar-choice'; sentence: ClozeSentence | null; situation?: string; point?: DrillPointInfo }
    /**
     * An inflection point's sentence, its form picked among the same word in the forms it is
     * confused with (issue #358, services/exercise/formChoice.ts). The translation is in front of
     * the learner from the start: 読まない and 読めない both fit most sentences, and only the meaning
     * says which one is asked. `point`: as on a grammar choice.
     */
    | { kind: 'form-choice'; sentence: ClozeSentence; point?: DrillPointInfo }
    | { kind: 'conjugation'; prompt: GrammarConjugationPrompt; point?: DrillPointInfo }
    /** Nothing in the point's examples can be blanked: the sentence is shown to read. */
    | { kind: 'study'; sentence: Sentence }
);

/** The exercise as the grader reads it. */
export type GradedExercise = Pick<Exercise, 'kind' | 'label' | 'slots' | 'cue'>;

/** The exercise as its effects read it: what was asked, of which item. */
export type AnsweredExercise = Pick<Exercise, 'kind' | 'host' | 'label' | 'slots' | 'cue' | 'mode'>;

export interface ExerciseGrade {
    slots: SlotGrade[];
    /** The exercise's result: the worst of its deciding core slots. */
    overall: AnswerResult;
    /** Scales the strength gain by how many support slots were right; 1 when there is nothing to scale. */
    strengthModifier: number;
    /** True only when every slot was answered strictly right with the word itself, so there is nothing to read. */
    autoAdvance: boolean;
    message: string;
}
