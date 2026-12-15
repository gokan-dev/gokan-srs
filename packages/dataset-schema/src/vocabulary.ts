import type { AudioRef } from './audio';
import type { KeigoEntry, KeigoForms } from './keigo';
import type { VocabLookalike } from './lookalike';

/** One vocabulary entry, `compiled/vocab/{id}.json`. */
export interface Vocabulary {
    /** JMdict word ID (lexeme-level, stable) */
    id: string;

    /** Primary written form (common kanji form) */
    writtenForm: {
        kanji: string;
        alternatives: string[]; // alternative kanji writings
        containedKanji: string[];
    };

    /** Reading information */
    reading: {
        primary: string;        // main reading shown on intro card
        alternatives: string[]; // other valid readings (rare, secondary)
    };

    /** Frequency information */
    frequency: {
        kanjiRank: number;
        kanaRank?: number;
    };

    /** JLPT level (1=N1 hardest ... 5=N5 easiest), if this word is JLPT-tagged. Descriptive/display-only - not used for learning order. */
    jlptLevel?: number;

    /**
     * Set only when the level is inferred rather than listed: the id of the listed word
     * this one is formed from (一緒に from 一緒, お店 from 店, 早く from 早い), whose level
     * it takes. See inheritJlptLevels in the dataset's scripts/jlpt-derived.ts.
     */
    jlptLevelFrom?: string;

    /** Textbook lessons that teach this word (Genki, Intermediate Japanese), from Waller's JLPT decks. */
    textbooks?: TextbookLesson[];

    /** Learning order constraints */
    progression: {
        kklcStep: number;
    };

    /** IDs of other vocabularies contained within this one (for inheritance) */
    components?: string[];

    /** IDs of other vocabularies this word is a component of */
    parents?: string[];

    /** Linguistic senses (kept separate, structured) */
    senses: Sense[];

    /** Derived helpers for card generation (optional but useful) */
    usageHints?: UsageHints;

    /** If this entry is a unified merged entry from multiple homographs sharing the exact kanji form */
    mergedVocabs?: MergedVocabInfo[];

    /**
     * True if JMdict marks this word (or an absorbed homograph) as common. The dataset
     * always writes it; optional here only because hand-built fixtures and older cached
     * files may lack it.
     */
    isCommon?: boolean;

    /**
     * Near-synonyms for production-quiz grading, embedded at dataset build time
     * (build-synonyms.ts) rather than in a monolithic index - see VocabSynonym.
     * Absent when this word has no near-synonyms; a wrong answer matching one of
     * these grades by the card's context and the pair's tier instead of flat wrong.
     */
    synonyms?: VocabSynonym[];

    /**
     * Learned in kana: ここ, not its rare kanji spelling 此処. Shown by its reading
     * (headwordOf), learnable without knowing any kanji, outside the kanji-driven
     * orders, and with no reading quiz. Decided at dataset build time; absent otherwise.
     */
    usuallyKana?: true;

    /** The word read aloud, when its clip is in the audio bucket. */
    audio?: AudioRef;

    /**
     * Its Tokyo pitch accent, one entry per reading a source covers, in its reading order.
     * Absent when no source covers any of its readings. Drawn through `pitchPaths` (pitchAccent.ts).
     */
    pitchAccent?: PitchAccent[];

    /** The frequent forms it takes in its sentences, the most used first, at most 5. Absent when none is frequent enough. */
    patterns?: WordPattern[];

    /** The senses in which it is keigo, with the kind and plain words (gokan-dataset#69). Read only through keigo.ts. */
    keigo?: KeigoEntry[];

    /** A plain word's keigo forms, by the senses they stand for. Read only through keigo.ts. */
    keigoForms?: KeigoForms[];

    /** The words one look-alike kanji apart, by mixup (gokan-dataset's docs/LOOKALIKES.md). Absent when none qualifies. */
    lookalikes?: VocabLookalike[];
}

/** Where a word's pitch accent comes from: Wiktionary (CC BY-SA 4.0), else UniDic (New BSD). */
export type PitchAccentSource = 'wiktionary' | 'unidic';

/** One reading's pitch accent. */
export interface PitchAccent {
    /** One of the word's readings, as the word writes it. */
    reading: string;
    /** Its accepted patterns, most usual first: 0 heiban (no drop), n a drop after mora n. */
    downsteps: number[];
    source: PitchAccentSource;
}

export interface MergedVocabInfo {
    /** The original JMDict ID of the merged word */
    id: string;
    /** True if this was the highest frequency word that absorbed the others */
    isBase: boolean;
    /** The original primary reading for this specific word */
    originalPrimaryReading: string;
    /** A quick summary of what this specific reading meant (e.g. its main glosses) */
    originalGlosses: string[];
}

export interface Sense {
    /** Part(s) of speech for THIS sense */
    pos: string[];

    /** Register / usage flags (arch, abbr, suffix, etc.) */
    misc: {
        isAbbreviation?: boolean;
        isSuffix?: boolean;
        isPrefix?: boolean;
        isArchaic?: boolean;
        isRare?: boolean;
        rawTags: string[]; // kept for display/debug, not logic
    };

    /** Meanings, grouped by sense */
    glosses: string[];

    /** Structured related terms (for context generation) */
    related: {
        compounds: string[]; // e.g. 中学校, 中国
    };

    /** If this sense only applies to specific readings (used for disambiguating merged vocabs) */
    appliesToReadings?: string[];
}

export interface UsageHints {
    /** Suggested minimal context for intro card */
    examplePattern?: string; // e.g. "〜中", "Xの中"

    /** True if reading depends on context (homograph warning) */
    requiresContext: boolean;
}

/**
 * A pair's out-of-context tier, computed by the dataset build or set by hand:
 * - `interchangeable`: close in general; out of context, the typed word is accepted
 *   as a near miss (`minor_error`);
 * - `confusable`: overlapping in one meaning, distinct words; out of context, neutral
 *   (no credit, no penalty). A curated `confusable` pair is neutral even in context.
 * Whatever the tier, a card whose text uses a shared meaning grades the pair `correct`
 * (except a curated `confusable` one). The app reads pairs only through
 * services/exercise/wordRelation.ts in gokan-srs.
 */
export type SynonymRelation = 'interchangeable' | 'confusable';

/**
 * One near-synonym of a vocab, for production-quiz grading: another vocab id it
 * collides with, plus its relation tier. Delivered per vocab (each `Vocabulary`
 * carries its own `synonyms` list) rather than in one monolithic index, since at full
 * coverage that file is too large to load whole. Symmetric (if A lists B, B lists A).
 */
export interface VocabSynonym {
    id: string;
    /** Out-of-context tier: what the pair earns when the card does not use a shared meaning (see SynonymRelation). */
    relation: SynonymRelation;
    /**
     * Normalized glosses both words carry. A pair is a synonym IN A SENSE: when the
     * card's sentence or printed glosses use one of these, the answer counts as
     * correct. Absent on data built before it.
     */
    shared?: string[];
    /** Shared glosses over the smaller word's gloss count. */
    overlap?: number;
    /** Tier set by hand in the dataset; never upgraded from context. */
    curated?: boolean;
    /**
     * The other word's answerable forms, embedded so grading a wrong answer never
     * fetches its vocab file: written forms (kanji first, empty for a kana-only
     * word), readings (primary first, merged homographs' readings included) and its
     * inflecting POS codes. The build writes them on every entry, so grading is
     * synchronous.
     */
    w: string[];
    r: string[];
    pos?: string[];
    /** The other word is learned in kana (Vocabulary.usuallyKana): name it by `r[0]`. */
    u?: true;
    /**
     * The other word's frequency rank: its 1-based position in `index/frequency.json`,
     * so a word page can order and cut its synonyms without loading that index.
     * Absent when the word is unranked.
     */
    f?: number;
    /**
     * How the two words differ (register, connotation, typical use), one line, the same on both
     * words: written and reviewed by hand in the dataset. Absent for most pairs.
     */
    nuance?: string;
}

/** One of a word's common patterns (不思議に思う, 年を取る), counted from its sentences. */
export interface WordPattern {
    /** As a learner reads it: 不思議な〜 for the form that goes before a noun. */
    text: string;
    /** How many of the word's sentences hold it: those whose match names it (`SentenceMatch.pattern`). */
    sentences: number;
}

/** A lesson of a textbook that teaches a word. Genki runs 1-23 (I: 1-12, II: 13-23). */
export interface TextbookLesson {
    book: 'genki' | 'intermediate-japanese';
    lesson: number;
}
