// The props of each page component (src/pages/*Page.svelte): the contract between the page's
// builder (lib/server/pages.ts) and the component it renders. In TypeScript rather than in each
// component, so the builders are typed by them: a .svelte import reaches a .ts file's linting as
// an untyped module.

import type { AudioIndex, GrammarConjugationIndex, GrammarExample, GrammarPoint, Kanji, KeigoTable, KanjiOrder, KanjiOrderId, PitchAccent, Sentence, Vocabulary } from '@gokan/dataset-schema';
import type { ConjugationTable } from './grammarConjugations';
import type { ChapterIndexRow, ChapterLocator } from './grammarChapters';
import type { FamilyPageData } from './grammarFamilies';
import type { LevelGroup } from './grammarBrowse';
import type { FrequencyTier } from './frequencyLists';
import type { GrammarExampleRow, LevelPageGroup } from './grammarLevels';
import type { VariantSibling } from './grammarVariants';
import type { KanjiLevelRow } from './kanjiLevels';
import type { KanjiRange, OrderStep, StepRange } from './kanjiOrders';
import type { Lookalike } from './lookalikes';
import type { WordSynonyms } from './synonyms';
import type { GrammarSummary, SentenceTranslation, VocabSummary, WordText } from './types';

/**
 * The voice a detail page's clips are read in (index/audio.json): the extension its play buttons'
 * URLs end in, and the credit its footer shows. Null on a page that plays nothing (no item of it
 * has a clip, or the dataset has none), which then has no button, no credit and no player script.
 */
export type PageVoice = Pick<AudioIndex, 'extension' | 'credit' | 'termsUrl'> | null;

/** HomePage.svelte */
export interface HomePageProps {
  vocabCount: number;
  kanjiCount: number;
  grammarCount: number;
  sentenceCount: number;
  /** The most frequent N5 words, as a concrete entry point. */
  featured: VocabSummary[];
}

/** VocabPage.svelte */
export interface VocabPageProps {
  vocab: Vocabulary;
  /**
   * The step of an order the word comes in at (wordOrderStep), with its order's length for the
   * step's link (stepHref): a header fact linking that step (#327). None when no order unlocks it.
   */
  orderStep: (OrderStep & { orderLength: number }) | null;
  components: VocabSummary[];
  parents: VocabSummary[];
  /** Already ordered and capped (lib/sentenceOrder.ts). */
  sentences: Sentence[];
  /** Grouped by meaning, capped, only the words the page can link (lib/synonyms.ts). */
  synonyms: WordSynonyms;
  /**
   * Do not confuse with (#352): the word's look-alikes in the dataset's order (lib/lookalikes.ts),
   * each linked only when the page can link it, its gloss in the page's language when it has one.
   */
  lookalikes: Lookalike[];
  /** On a page in another language: the word's text in it (shown renderings only). English's page has none. */
  text?: WordText;
  /** On a page in another language: each sentence's translation, by sentence id. */
  translations?: Record<string, SentenceTranslation>;
  /**
   * On a page in another language: the words its sentences name with no page in it, and the kanji
   * it is written with that have no page in any language, shown without a link (its Made of and
   * Used in lists leave such words out). English's page still links them (a 404), left to a
   * change of its own.
   */
  withoutPage?: { words: string[]; kanji: string[] };
  /**
   * On an English page (#278): the reading in Hepburn (lib/romaji.ts), and, when its romaji is
   * shared, the page listing those words (its romaji) and the other words on it. A page in another
   * language has none.
   */
  romaji?: { reading: string; shared: { romaji: string; others: VocabSummary[] } | null };
  /**
   * On a word with keigo (#315): its set's In keigo table (keigoTableOf, its cells ordered by the
   * frequency index), and the words its keigo names that have no page here, shown without a link.
   */
  keigo?: { table: KeigoTable | null; unlinked: string[] };
  voice: PageVoice;
}

/** One word of a romaji page: its row, and what tells it apart from the others read the same. */
export interface RomajiWord {
  summary: VocabSummary;
  jlpt?: number;
  /** Its frequency rank (wordFrequencyRank): how common it is. */
  rank: number;
  /** Its primary reading's pitch accent, when the dataset has one. */
  pitch?: PitchAccent;
}

/** RomajiPage.svelte: the words one romaji is shared by (lib/romaji.ts). */
export interface RomajiPageProps {
  romaji: string;
  /** Most frequent first. */
  words: RomajiWord[];
}

/** VocabIndexPage.svelte */
export interface VocabIndexPageProps {
  levels: { level: number; count: number }[];
  /** The most common words lists (#297), in tier order. */
  tiers: FrequencyTierCount[];
  totalCount: number;
}

/** A most common words list (lib/frequencyLists.ts) and how many words it holds, for its tile. */
export interface FrequencyTierCount extends FrequencyTier {
  count: number;
}

/** VocabCommonPage.svelte: the most common words lists' hub (#297). */
export interface VocabCommonPageProps {
  tiers: FrequencyTierCount[];
}

/** VocabFrequencyPage.svelte: one page of a most common words list (#297). */
export interface VocabFrequencyPageProps {
  tier: FrequencyTier;
  /** This page's words, most frequent first, each with its JLPT level when it has one. */
  words: VocabSummary[];
  /** The list's word count across every page. */
  total: number;
  page: number;
  pageCount: number;
  /** 1-based place in the list of this page's first word. */
  firstRow: number;
  /** Every list, in tier order: the ones before this one named in its intro, the others linked at its foot. */
  allTiers: FrequencyTier[];
}

/** VocabJlptPage.svelte */
export interface VocabJlptPageProps {
  level: number;
  /** This page's words, in frequency order. */
  words: VocabSummary[];
  /** The level's word count across every page. */
  total: number;
  page: number;
  pageCount: number;
  /** 1-based rank of this page's first word. */
  firstRank: number;
  /** Every level, for the cross-links at the foot of the page. */
  allLevels: number[];
}

/** KanjiPage.svelte */
export interface KanjiPageProps {
  kanji: Kanji;
  /** Every word containing the kanji, most frequent first. */
  words: VocabSummary[];
  /** Do not confuse with (#352): the kanji's look-alikes in the dataset's order (lib/lookalikes.ts). */
  lookalikes: Lookalike[];
  /** Every kanji with a page, so a component that is one (子 in 学) links to it. */
  kanjiWithPages: ReadonlySet<string>;
  /** Each learning order's length: a book position links to its range page when the book is an order. */
  orderLengths: ReadonlyMap<KanjiOrderId, number>;
}

/** KanjiIndexPage.svelte */
export interface KanjiIndexPageProps {
  /** Groups in presentation order (N5 first); `level` is null for kanji outside the JLPT lists. */
  groups: { level: number | null; kanji: Kanji[] }[];
}

/** KanjiJlptPage.svelte: one page of a JLPT level's kanji list (#294). */
export interface KanjiJlptPageProps {
  level: number;
  /** This page's kanji, the most common first (the JLPT kanji order). */
  rows: KanjiLevelRow[];
  /** The level's kanji count across every page. */
  total: number;
  page: number;
  pageCount: number;
  /** 1-based positions of this page's first and last kanji in the level's list. */
  first: number;
  last: number;
  /** Every level with kanji, for the cross-links at the foot of the page. */
  allLevels: number[];
}

/** KanjiOrdersPage.svelte */
export interface KanjiOrdersPageProps {
  /** Every order, the most followed first (KANJI_ORDERS), with what it covers. */
  orders: { order: KanjiOrder; kanjiCount: number; wordCount: number }[];
}

/** KanjiOrderPage.svelte */
export interface KanjiOrderPageProps {
  order: KanjiOrder;
  ranges: KanjiRange[];
  kanjiCount: number;
  wordCount: number;
  /** How many words its recommended deck holds (#321, lib/recommendedDeck.ts). */
  deckWordCount: number;
}

/** KanjiRangePage.svelte */
export interface KanjiRangePageProps {
  order: KanjiOrder;
  range: StepRange;
  /** Each step of the range: its kanji, the head of the words it unlocks, and how many it unlocks. */
  steps: { step: number; character: string; words: VocabSummary[]; total: number }[];
  /** Every word the range unlocks, listed or not. */
  wordCount: number;
  /** How many words the range's steps of the recommended deck hold (#321). */
  deckWordCount: number;
  /** Every range of the order, for the pager. */
  ranges: StepRange[];
}

/** GrammarPage.svelte */
export interface GrammarPageProps {
  point: GrammarPoint;
  related: GrammarSummary[];
  /** Where this point sits in the teaching order; null when it isn't in it (a non-canonical variant). */
  chapterLocator: ChapterLocator | null;
  /** This point's realization variants, e.g. それでは/それじゃ/じゃ; [] when it has none. */
  variants: VariantSibling[];
  /** This point's conjugation drill table, for `kind: 'inflection'` points that have one. */
  conjugation: GrammarConjugationIndex[string] | null;
  /** Capped corpus-mined sentence pool; [] when the point has none. */
  minedExamples: GrammarExample[];
  /** The pool's true size before the cap. */
  minedExamplesTotalCount: number;
  voice: PageVoice;
}

/** GrammarIndexPage.svelte */
export interface GrammarIndexPageProps {
  /** Every point, grouped N5 first, in teaching order within a level. */
  groups: LevelGroup<GrammarSummary>[];
  total: number;
}

/** GrammarJlptPage.svelte: one page of a JLPT level's grammar list (#293). */
export interface GrammarJlptPageProps {
  level: number;
  /** This page's points in teaching order, under the chapter that teaches each, each with one example. */
  groups: LevelPageGroup<GrammarExampleRow>[];
  /** The level's point count across every page. */
  total: number;
  page: number;
  pageCount: number;
  /** 1-based positions of this page's first and last points in the level's list. */
  first: number;
  last: number;
  /** Every level with points, for the cross-links at the foot of the page. */
  allLevels: number[];
}

/** GrammarFamiliesIndexPage.svelte */
export interface GrammarFamiliesIndexPageProps {
  /** Largest first: the clusters a learner most needs told apart. */
  families: FamilyPageData[];
}

/** GrammarFamilyPage.svelte */
export interface GrammarFamilyPageProps {
  family: FamilyPageData;
}

/** GrammarChaptersIndexPage.svelte */
export interface GrammarChaptersIndexPageProps {
  /** Every chapter in teaching order, grouped under the level of its place in the curriculum. */
  groups: LevelGroup<ChapterIndexRow>[];
  chapterCount: number;
}

/** GrammarChapterPage.svelte */
export interface GrammarChapterPageProps {
  chapter: ChapterIndexRow;
  totalChapters: number;
  /** Adjacent chapters in teaching order, for prev/next navigation. Null at either end. */
  previous: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
}

/** GrammarConjugationsIndexPage.svelte */
export interface GrammarConjugationsIndexPageProps {
  tables: ConjugationTable[];
  formCount: number;
}

/** ErrorPage.svelte */
export interface ErrorPageProps {
    /** The response's status: 404 for no such page, anything else for a failure. */
    status: number;
}
