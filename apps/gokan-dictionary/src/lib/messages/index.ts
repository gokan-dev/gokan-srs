// What the dictionary says, per locale: one typed module per locale (./en.ts), every one held to
// `Messages`, so a catalog missing a key, or a served locale with no catalog, does not build. No
// runtime i18n library: a page reads its catalog as plain values and functions (its locale's,
// from pages/pageLocale.ts, set by the root layout, or messagesFor on the server).
//
// Text the dataset holds (meanings, explanations, examples) is the dataset's, read in the
// locale's language (lib/locale.ts, datasetLanguageOf); this is everything else.

import type { Closeness, FormLabel, LookalikeReason, FrequencyBandName, GrammarChapter, GrammarPoint, GrammarWordClass, KeigoKind, KeigoSide, Kanji, KanjiOrder, Vocabulary } from '@gokan/dataset-schema';
import type { DictionaryPlacement } from '@gokan/analytics';
import type { AppLink } from '../appLinks';
import type { AppShotName } from '../appShots';
import type { FrequencyTierTop } from '../frequencyLists';
import type { DownloadColumns } from '../listDownload';
import type { OrderStep } from '../kanjiOrders';
import type { ServedLocale } from '../locale';
import type { RomajiSpoken } from '../romaji';
import type { GrammarTab, Section, VocabSummary, WordText } from '../types';
import { en } from './en';
import { zhHans } from './zh-hans';

export interface PageMeta {
    title: string;
    description: string;
}

/** The things a page counts: a catalog writes each count with its noun ("1 word", "3 strokes"). */
export type CountedNoun = 'word' | 'stroke' | 'grammar point' | 'point' | 'character' | 'kanji' | 'synonym' | 'sentence';

/**
 * A catalog's sentence in its own word order: the plain runs, and each marked run's text with its
 * language when it is not the page's (a Japanese word, an order's English name), its href when it
 * is a link, and for a link into the app the placement its click is counted under (lib/appLinks.ts).
 * One type for every such sentence, rendered by pages/LinkedText.svelte.
 */
export type LinkedText = readonly (string | { text: string; lang?: string; href?: string; placement?: DictionaryPlacement })[];

/** What a way into the app says (#321's "In Gokan SRS" card, pages/StudyWays.svelte): one sentence, and its one action. */
export interface AppCopy {
    text: LinkedText;
    action: string;
}

/** The figures the home page counts. */
export interface SiteCounts {
    words: number;
    kanji: number;
    grammar: number;
    sentences: number;
}

/** A browse tile: its title, the line under it, and what it holds. */
export interface Tile {
    title: string;
    meta: string;
    blurb: string;
}

export interface Messages {
    /**
     * The site's name in this locale: og:site_name on every page and the home page's WebSite, since
     * no title carries it (#349). Chinese keeps the brand with what it is ("Gokan 日语词典").
     */
    siteName: string;
    count: (n: number, noun: CountedNoun) => string;
    /** A kanji range page's heading (English's title is its own, meta.kanjiRange: zh-hans's is this heading). */
    kanjiRangeHeading: (order: KanjiOrder, range: { first: number; last: number }) => string;
    /** A kanji order page's heading, also its download's name (#295). */
    kanjiOrderHeading: (order: KanjiOrder) => string;
    /** A JLPT level as every page names it (a tile, a breadcrumb step, a chip): "JLPT N5". */
    jlptLabel: (level: number) => string;
    /** The level alone, where JLPT is already said (a list of the other levels): "N5". */
    jlptLevel: (level: number) => string;
    /** What every page has around its content. */
    chrome: {
        skipLink: string;
        /** The link a long page ends with (lib/backToTop.ts): on a phone the header has scrolled away. */
        backToTop: string;
        /** The word after 語感 in the site title. */
        siteTitleWord: string;
        /** The main navigation's accessible name. */
        mainNav: string;
        sections: Record<Section, string>;
        breadcrumb: string;
        /** The breadcrumb's first step, the dictionary home. */
        breadcrumbHome: string;
        /** The breadcrumb step naming a page after the first of a split list (the level's is jlptLabel). */
        pageCrumb: (page: number) => string;
        /** Breadcrumb steps no section or grammar tab names. */
        crumbs: { kanjiOrders: string; search: string };
        footer: (links: { dataset: string; srs: AppLink }) => LinkedText;
        search: { label: string; placeholder: string };
        /** The furigana toggle's two states (client/search.ts reads the second from the button). */
        hideFurigana: string;
        showFurigana: string;
        /** The theme button's names, each what a click does: "Use dark theme" on the light theme. */
        theme: { dark: string; light: string };
        /** A play button's accessible name: a word's, "Play 食べる"; a sentence's, `playSentence`. */
        play: (word: string) => string;
        playSentence: string;
        /** The credit the voice's terms require, on a page that plays its clips: "Audio: VOICEVOX:冥鳴ひまり". */
        voiceCredit: (credit: { text: string; href: string }) => LinkedText;
        grammarTabs: { label: string } & Record<GrammarTab, string>;
        /**
         * The mark on a link from a page in another language to a page served in English only (a
         * kanji, a grammar point), beside the link's text: the link also carries hreflang="en".
         */
        inEnglish: string;
        /** The language switcher's accessible name. */
        languages: string;
        /** A pager's accessible name. */
        pages: string;
        /** A long word list's disclosure: "All 401 words". */
        allWords: (n: number) => string;
    };
    home: {
        heading: string;
        lede: string;
        browse: string;
        tiles: { vocab: Tile; kanji: (kanjiCount: number) => Tile; kanjiOrders: Tile; grammar: (pointCount: number) => Tile };
        commonWords: string;
        counts: (counts: SiteCounts) => string;
        about: string;
        aboutText: (links: { dataset: string; srs: AppLink }) => LinkedText;
        /** The study lists' tiles (#327): the JLPT lists of words, kanji and grammar, the most common words lists. */
        studyLists: string;
        listTiles: { vocabJlpt: Tile; kanjiJlpt: Tile; grammarJlpt: Tile; frequency: Tile };
        /**
         * The home page's section on the app (#327), the one place the dictionary presents it: its
         * heading, its sentence (above `appPoints`), its screenshots' alt text and captions, its button.
         */
        app: {
            heading: string;
            lead: string;
            shots: Record<AppShotName, { alt: string; caption: string }>;
            action: string;
        };
    };
    /**
     * What the app adds over a dictionary or a fixed deck, in three short lines: one entry, read by
     * the home page's app section and by #321's "In Gokan SRS" card (pages/StudyWays.svelte).
     */
    appPoints: readonly string[];
    vocabIndex: {
        intro: (wordCount: number) => string;
        /** What each JLPT level's words are, by level. */
        levelBlurbs: Readonly<Record<number, string>>;
        /** The headings of its two sections of tiles: the JLPT lists, the most common words lists (#297). */
        byLevel: string;
        byFrequency: string;
        /** The link beside By frequency, to the most common words lists' hub. */
        allFrequencyLists: string;
    };
    /** The most common words lists (#297, lib/frequencyLists.ts): their hub and each list's pages. */
    frequencyLists: {
        /** The hub's heading, and its breadcrumb step on a list's page. */
        hubHeading: string;
        crumb: string;
        hubIntro: string;
        /** Where the ranking comes from, in one line, its source linked (`source`). */
        source: (source: string) => LinkedText;
        /** A list's name, by its last rank: "Top 1,000" (a tile, a breadcrumb step, a link to it). */
        tierLabel: (top: number) => string;
        /** A tile's line: how many words a list holds, and the ranks they are (the range unbroken, so a narrow tile wraps before it). */
        tierMeta: (first: number, top: number, wordCount: number) => string;
        /** What each list's words are, by its last rank, on the hub's tiles. */
        tierBlurbs: Readonly<Record<FrequencyTierTop, string>>;
        /** A list's heading; a page after the first says which it is (its breadcrumb step is chrome.pageCrumb). */
        heading: (top: number, page: number) => string;
        /** A list's ranks and how many words it holds. */
        intro: (first: number, top: number, wordCount: number) => string;
        /** After a later list's intro: the lists that hold the words ranked before it (`lists`, linked). Written right after the sentence before it, with no space between (a space after 。 is wrong in Chinese): an English one starts with its own. */
        earlier: (lists: readonly { label: string; href: string }[]) => LinkedText;
        /** Which words a page of a split list holds, by place in the list (the intro has given the count). Written right after the sentence before it, with no space between (a space after 。 is wrong in Chinese): an English one starts with its own. */
        range: (first: number, last: number) => string;
        /** The other lists' links: the nav's accessible name, the words before them. */
        otherLists: string;
        otherListsLead: string;
    };
    vocabJlpt: {
        /** The page's heading; a page after the first says which it is (its breadcrumb step is chrome.pageCrumb). */
        heading: (level: number, page: number) => string;
        intro: (wordCount: number) => string;
        /** Which words a page of a split list holds, by rank. Written right after the sentence before it, with no space between (a space after 。 is wrong in Chinese): an English one starts with its own. */
        range: (first: number, last: number) => string;
        /** The other levels' links (each a jlptLevel): the nav's accessible name, the words before them. */
        otherLevels: string;
        otherLevelsLead: string;
    };
    /**
     * A list page's download (#295, lib/listDownload.ts): the link after the list's heading, what
     * the file holds beside it, the credit a printed list carries, and the file's own words.
     */
    download: {
        link: string;
        /** Beside the link: the whole list, whatever page links it ("All 684 words, in this order"). */
        holds: (n: number, noun: CountedNoun) => string;
        /** Beside a kanji order's or range's link: its words, as the book unlocks them. */
        holdsBySteps: (wordCount: number) => string;
        /** Under a printed list's intro: where it is from, and the licence (`site` is the page's URL, no scheme). */
        printCredit: (site: string) => string;
        /** The deck Anki files the notes in, under one deck for the dictionary: `list` is its first page's heading. */
        deck: (list: string) => string;
        /** The file's comment lines: the list and its page, the dataset, its sources and its licence. */
        fileCredit: (list: string, url: string) => string[];
        columns: DownloadColumns;
        /** Under the link, collapsed: how to import the file into Anki or AnkiDroid, and open it as a spreadsheet. */
        help: { summary: string; steps: string[]; spreadsheet: string };
        /** A kanji order's recommended deck (#321): its name, its Anki deck's, every range's file filing its notes in it. */
        recommendedName: (order: KanjiOrder) => string;
        /** A range's file of it: what its credit names. */
        recommendedRangeName: (order: KanjiOrder, range: { first: number; last: number }) => string;
    };
    /**
     * A kanji order's and range's "Study this order" (#321, pages/StudyWays.svelte): the app and Anki
     * as two cards, two ways to study the same order. Kanji order pages are English only for now.
     */
    studyWays: {
        orderHeading: string;
        rangeHeading: string;
        app: string;
        /** The "In Gokan SRS" card's sentence, above `appPoints`, and its button: an order page's. */
        appOrder: (order: KanjiOrder) => AppCopy;
        /**
         * A range page's: knowing the order up to the range's last step. No word count: the page's
         * intro has just given it.
         */
        appRange: (through: OrderStep) => AppCopy;
        anki: string;
        /** The Anki card's first line: on a range page, which steps its files hold, and the next range's (`next`) continuing the deck. */
        ankiOrder: string;
        ankiRange: (range: { first: number; last: number }, next: { first: number; last: number } | null) => string;
        deckLink: string;
        deckHolds: (wordCount: number) => string;
        allLink: string;
        allHolds: (wordCount: number) => string;
        /** The collapsed help's summary, above the import steps (download.help.steps). */
        help: string;
        /** On the order page: import the range you study, as the deck assumes the book's pace. */
        pace: string;
        /** Words learned in kana are not in the deck: the lists that have them (`jlpt`, `common`, linked). */
        kana: (jlpt: string, common: string) => LinkedText;
    };
    /** A JLPT grammar list page (#293): one level's points in teaching order, under their chapters. */
    grammarJlpt: {
        /** The page's heading; a page after the first says which it is (its breadcrumb step is chrome.pageCrumb). */
        heading: (level: number, page: number) => string;
        /** How many points the level has, and what each row shows. */
        intro: (pointCount: number) => string;
        /** The first page's line on the order, linking the chapter browser (`chapters`). */
        order: (chapters: string) => LinkedText;
        /** A later page's line: which points it holds, in which order, linking the chapter browser. */
        range: (first: number, last: number, chapters: string) => LinkedText;
        /** A chapter heading's link to the chapter's page: "Chapter 9". */
        chapter: (n: number) => string;
        /** Beside a chapter's heading when the chapter began on the page before. */
        continued: string;
        /** The heading over the points no chapter teaches, and the line under it. */
        variants: string;
        variantsNote: string;
        /** The tile line on the grammar index naming a level's page (its title is jlptLabel). */
        tileMeta: (pointCount: number) => string;
        /** The other levels' grammar lists: the nav's accessible name, the words before the links. */
        otherLevels: string;
        otherLevelsLead: string;
        /** The same level's vocabulary list and kanji: the nav's accessible name, the words before the links. */
        sameLevel: (level: number) => string;
        sameLevelLead: (level: number) => string;
    };
    /** A JLPT kanji list page (#294), and the kanji index's tiles that link one per level. */
    kanjiJlpt: {
        /** The page's heading; a page after the first says which it is (its breadcrumb step is chrome.pageCrumb). */
        heading: (level: number, page: number) => string;
        /** How many kanji the level has, in which order, and what each row shows. */
        intro: (kanjiCount: number) => string;
        /** Which kanji a page of a split list holds, by place in the level's list. */
        range: (first: number, last: number) => string;
        /** What a row's book steps are, linking the kanji learning orders (`orders`). */
        books: (orders: string) => LinkedText;
        /** The column heads above the rows on a wide screen (hidden from screen readers: each row says it). */
        columns: { meanings: string; words: string; books: string };
        /** A row's reading labels. */
        on: string;
        kun: string;
        /** Said after a book step's visible "KKLC 13" to a screen reader: where the link leads. */
        stepLink: string;
        /** The kanji index's section of level tiles: its heading, the line under it, a tile's count. */
        tilesHeading: string;
        tilesSupport: string;
        tileMeta: (kanjiCount: number) => string;
        /** The words before the kanji index's links to its own glyph sections, so they do not read as the level tiles' links. */
        jumpLead: string;
        /** The other levels' kanji lists: the nav's accessible name, the words before the links. */
        otherLevels: string;
        otherLevelsLead: string;
        /** The same level's vocabulary and grammar lists: the nav's accessible name, the words before the links. */
        sameLevel: (level: number) => string;
        sameLevelLead: (level: number) => string;
    };
    /**
     * A detail page's tab row below 1024px (pages/DetailTabs.svelte): its accessible name and each
     * section's tab, in the app's words: a word's (Dict to Related), a kanji's (Kanji, Words), a
     * grammar point's (Point, Examples, Related).
     */
    detailTabs: {
        label: string; dict: string; sentences: string; synonyms: string; kanji: string; related: string;
        words: string; point: string; examples: string;
    };
    /** A kanji page's words. */
    kanji: {
        /**
         * The Words section's search field: its hidden label, its placeholder (short, to fit a 320px
         * phone, so it names no language), and the line under it that says English reaches only the
         * rows that ship a gloss (the first `englishRows`: the kanji page budget). A line, not the
         * placeholder: it shows at every width, and still after the reader types.
         */
        wordsSearch: { label: string; placeholder: string; note: (englishRows: number) => string };
    };
    /**
     * "Do not confuse with" on a kanji's and a word's page (#352): its title, the disclosure past
     * its first rows, and a row's reason line, the shared parts (@gokan/dataset-schema's
     * `kanjiLookalikeReason`, `wordLookalikeReason`) in the catalog's words, its Japanese runs marked.
     */
    lookalikes: {
        title: string;
        showMore: (n: number) => string;
        reason: (reason: readonly LookalikeReason[]) => LinkedText;
    };
    /** A grammar point page's words. */
    grammar: {
        /** The Point tab's link to Examples: "All 1,417 examples". */
        allExamples: (n: number) => string;
        examplesSearch: { label: string; placeholder: string };
        /** The heading over how a point is formed, its steps or its plain formation (issue #361). */
        howToForm: string;
        /** A step's label, the kind of word it is for: "Godan verbs". */
        stepLabels: Record<GrammarWordClass, string>;
        /** A step's table's first column. */
        dictionaryForm: string;
    };
    /** A word page's words. */
    vocab: {
        /** Before the kanji spelling of a word learned in kana. */
        usuallyKana: string;
        /** Before the other readings, and before the other spellings. */
        alsoRead: string;
        alsoWritten: string;
        /** A word's pitch accent, for screen readers: its patterns, most usual first (0 heiban, n a drop after mora n). */
        pitchAccent: (downsteps: number[]) => string;
        sections: {
            meanings: string; commonPatterns: string; examples: string; closestSynonyms: string; sentences: string; synonyms: string;
            forms: string; kanji: string; related: string; madeOf: string; usedIn: string; inKeigo: string;
        };
        /** Meanings past the first three, in place. */
        showAllMeanings: (n: number) => string;
        rareMeanings: (n: number) => string;
        /** A capped list's disclosure: the rest of what the page ships. */
        showMore: (n: number) => string;
        /** The Synonyms section's meaning groups past the first two. */
        showMoreMeanings: (n: number) => string;
        /** A synonym group's title, before its glosses: "For meaning 1". */
        forMeaning: (n: number) => string;
        /** Under the Synonyms section when the page ships fewer than the word has. */
        synonymsNotListed: (n: number) => string;
        /** A synonym's label, beside its sign (= ≈ ≠): how close it is in the meaning it is listed under. */
        closeness: Record<Closeness, string>;
        /**
         * The header's facts: how common the word is (the band's name and its round top), the step
         * of a kanji order it comes in at (#327, linking that step on its range page, the order by its
         * search name, so "Frequency" never reads as a rank), its textbook lessons.
         */
        kanjiOrder: { label: string; step: (order: KanjiOrder, step: number) => LinkedText };
        howCommon: { label: string; bands: Record<FrequencyBandName, string>; reference: (top: { top: number; beyond: boolean } | null) => string };
        textbooks: string;
        /**
         * A section's search field: its placeholder, per section since each says only the languages
         * its rows are searched in (short enough to show whole at 320px: check:layout), and each
         * section's hidden label.
         */
        search: { placeholders: { sentences: string; synonyms: string; related: string }; sentences: string; synonyms: string; related: string };
        /** The Forms table: its columns, its rows, and every other form's name. */
        forms: { plain: string; polite: string; present: string; negative: string; past: string; pastNegative: string; labels: Record<FormLabel, string> };
        /**
         * The keigo map (#315): a keigo word's line, under the senses it covers or once atop its
         * meanings, and the In keigo table of its set (its Plain row, a row per kind saying when it
         * is used, each cell's "+N more"), or a family word's pair (your own, someone else's).
         */
        inKeigo: {
            kinds: Record<KeigoKind, { name: string; use: string }>;
            /** "Humble form of いる", "Honorific form of いる, 行く and 来る": each plain word linked when it has a page. */
            formOf: (kind: KeigoKind, plain: readonly { word: string; href?: string }[]) => LinkedText;
            /** A kind alone, for a word that stands for no plain word in use: "Beautified word". */
            word: (kind: KeigoKind) => string;
            /** A family word's line, by its side (`KeigoLine`'s `side`): whose family it is said of. */
            saidOf: Record<KeigoSide, string>;
            plain: string;
            own: string;
            others: string;
            more: (n: number) => string;
            /** An empty cell, for a screen reader. */
            none: string;
        };
        /** Under the Kanji used tiles, on a page in another language: their pages are in English. */
        kanjiInEnglish: string;
        /** A section's credit line, naming the sources of what it shows. */
        credit: (sourceNames: readonly string[]) => string;
        /** English's own sources, credited on a page in another language: its meanings', its sentences'. */
        englishMeaningsSource: string;
        sentencesSource: string;
        /**
         * The line closing an English word page's header when its romaji is shared (#278): the
         * romaji page, then the other words read so (each its own page, with its first gloss), the
         * first few of them and how many more: "Also read hashi: 箸 chopsticks, 端 edge".
         */
        sharedRomaji: (romaji: { text: string; href: string }, others: readonly { word: string; gloss: string; href: string }[], more: number) => LinkedText;
    };
    /** A romaji page (#278, English only): the words one romaji is shared by. */
    romajiPage: {
        /** Its heading: "hashi in Japanese". */
        heading: (romaji: string) => LinkedText;
        /**
         * The sentence under it: how many words are read so, in kana and romaji, and what tells them
         * apart: their spelling, and spoken, their kana when they differ (for some words only, when
         * others share theirs), else their pitch accent when it differs (romajiSpoken, lib/romaji.ts).
         */
        intro: (count: number, readings: readonly string[], romaji: string, spoken: RomajiSpoken) => LinkedText;
        /** A row's note, what tells the word apart: its level, how common it is, its pitch accent in words. */
        note: (word: { jlpt?: number; top: { top: number; beyond: boolean } | null; downsteps?: readonly number[] }) => string;
        /** After the list: where each word's page leads. */
        outro: string;
    };
    /** The dataset's text sources by id (SourceRef.source), as a credit line names them. */
    sources: Readonly<Partial<Record<string, string>>>;
    /**
     * A word page's Meanings in another language, one label per group: its own sources' definitions,
     * its equivalents, then English's meanings.
     */
    meaningGroups: { definitions: string; equivalents: string; english: string };
    /** The search results page, before its script has found anything (client/search.ts writes the rest). */
    searchPage: {
        heading: string;
        /** Without JavaScript: where to browse instead. */
        noScript: (links: { vocab: string; kanji: string; grammar: string }) => LinkedText;
    };
    /** A page that could not be shown: 404, or any other status. */
    error: {
        heading: (status: number) => string;
        explanation: (status: number) => string;
        browse: (links: { vocab: string; kanji: string; grammar: string; home: string }) => LinkedText;
    };
    /** Each page type's title and description. */
    meta: {
        home: () => PageMeta;
        search: () => PageMeta;
        error: (status: number) => PageMeta;
        /** A word page; on a page in another language, `text` is the word's text in it. */
        vocab: (vocab: Vocabulary, text?: WordText) => PageMeta;
        kanji: (kanji: Kanji, vocabCount: number) => PageMeta;
        grammar: (point: GrammarPoint) => PageMeta;
        vocabIndex: (vocabCount: number) => PageMeta;
        /** A JLPT list page; pages after the first say which page they are, so their titles stay distinct. */
        vocabJlpt: (level: number, wordCount: number, page?: number) => PageMeta;
        /** The most common words lists' hub (#297), over its lists' last ranks. */
        vocabCommon: (tiers: readonly number[]) => PageMeta;
        /** A most common words list's page (#297); pages after the first say which page they are. */
        vocabFrequency: (first: number, top: number, wordCount: number, page?: number) => PageMeta;
        kanjiIndex: (kanjiCount: number) => PageMeta;
        /** A JLPT kanji list page (#294); pages after the first say which page they are. */
        kanjiJlpt: (level: number, kanjiCount: number, page?: number) => PageMeta;
        kanjiOrders: (orders: readonly KanjiOrder[]) => PageMeta;
        kanjiOrder: (order: KanjiOrder, kanjiCount: number, wordCount: number) => PageMeta;
        kanjiRange: (order: KanjiOrder, range: { first: number; last: number }, wordCount: number) => PageMeta;
        grammarIndex: (pointCount: number) => PageMeta;
        /** A JLPT grammar list page (#293); pages after the first say which page they are. */
        grammarJlpt: (level: number, pointCount: number, page?: number) => PageMeta;
        grammarFamiliesIndex: (familyCount: number) => PageMeta;
        grammarFamily: (familyName: string, memberCount: number) => PageMeta;
        grammarChaptersIndex: (chapterCount: number, pointCount: number) => PageMeta;
        grammarChapter: (chapter: GrammarChapter) => PageMeta;
        grammarConjugationsIndex: (formCount: number, pointCount: number) => PageMeta;
        /** A romaji page, over its words, most frequent first: "hashi in Japanese: 端 (edge), 橋 (bridge)...". */
        romaji: (romaji: string, words: readonly VocabSummary[]) => PageMeta;
    };
}

/**
 * Every locale's catalog: a locale without one is a type error, so any locale the build is told to
 * serve (VITE_DICTIONARY_LOCALES) has one.
 */
const CATALOG: Record<ServedLocale, Messages> = { en, 'zh-hans': zhHans };

export function messagesFor(locale: ServedLocale): Messages {
    return CATALOG[locale];
}

/**
 * Every fixed string of a catalog (its functions' output aside): what the rendered-page checks look
 * for (documentShell.ts), English's on a page in another language, a locale's own outside its lang.
 */
export function catalogStrings(messages: Messages): string[] {
    const found = new Set<string>();
    const visit = (value: unknown): void => {
        if (typeof value === 'string') found.add(value.trim());
        else if (value !== null && typeof value === 'object') for (const child of Object.values(value)) visit(child);
    };
    visit(messages);
    found.delete('');
    return [...found];
}
