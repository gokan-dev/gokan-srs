// The dictionary in English: every word of its chrome (header, footer, breadcrumb, search field,
// tabs, the error page) and of its titles and descriptions. The site's first locale; another is
// one more module like this one, held to the same Messages type (./index.ts).

import { CLOSENESS_LABEL, FORM_LABELS, LOOKALIKE_WORDS, KEIGO_KIND_LABEL, KEIGO_WORDS, headwordOf, keigoListJoin, pitchAccentLabel, secondaryForm } from '@gokan/dataset-schema';
import type { GrammarChapter, GrammarPoint, Kanji, KanjiOrder, LookalikeReason, Vocabulary } from '@gokan/dataset-schema';
import { orderNameRun } from '../kanjiOrders';
import { politeFormOf } from '../politeForm';
import { firstGloss, romajiOf } from '../romaji';
import type { RomajiSpoken } from '../romaji';
import { DESCRIPTION_LENGTH, HAS_JAPANESE, conjugationForm, explanationSentence, fitProse, fitTitle, glossCopy, grammarSaid, quotedGlosses, sentenceCase, shortenedList, titleProblem, truncate, truncateAtWord, truncateList, withoutNotes } from '../seo';
import type { VocabSummary } from '../types';
import type { CountedNoun, LinkedText, Messages } from './index';
import { linkedList } from './linkedList';
import { japanese, lookalikeReasonLine } from './lookalikeReason';

const jlptLevel = (level: number) => `N${level}`;
const jlptLabel = (level: number) => `JLPT ${jlptLevel(level)}`;
/**
 * Pitch accent words kept whole by no-break spaces, for the romaji page's narrow note, where
 * "Pitch accent:" ended one line and "heiban" began the next, or "drop after / mora 2" split: the
 * note then breaks only at a " · ", or after the "or" between two patterns, too wide together
 * for a phone. Not in the shared pitchAccentLabel: it is also both apps' screen-reader label.
 */
const nonBreakingPitch = (words: string) => words.replaceAll(' ', '\u00a0').replaceAll(',\u00a0or\u00a0', ', or ');

// Titles lead with the words a learner types ("思う meaning", "を問わず meaning", "て-form
// conjugation") and put the English meaning on the result line itself: Search Console showed
// the old Japanese-only titles surfacing almost solely for Japanese-language queries, where
// the big Japanese dictionaries win. No title carries the site's name (#349): a result already
// shows it above the title, so it only pushed the meaning out. Each stays within English's limit
// (TITLE_LIMITS, lib/seo.ts), a meaning or a list of words cut to the room left (fitTitle).

/**
 * The end of a romaji page's intro: what tells its words apart when spoken. Words whose kana differ
 * (きんえん, きねん: both "kinen") are told apart by them, never "only the context"; when some share
 * their kana, the readings are credited only with some.
 */
const SPOKEN_APART: Record<RomajiSpoken, string> = {
    readings: ', but when spoken, their readings do.',
    differs: ', but when spoken, their pitch accent does.',
    same: ', but when spoken, only the context does.',
    unknown: '.',
    // Some kana in common (人員 じんいん, 辞任 じにん, 自認 じにん): the readings tell only some apart.
    'partly-differs': ', but when spoken, their readings tell some of them apart, and their pitch accent the rest.',
    'partly-same': ', but when spoken, their readings tell some of them apart, and only the context the rest.',
    'partly-unknown': ', but when spoken, their readings tell some of them apart.',
};

/** A number grouped as in English: 1,000. */
const grouped = (n: number) => n.toLocaleString('en');

/** A capped list's disclosure: "Show 4 more". */
const showMore = (n: number) => `Show ${grouped(n)} more`;

/** One part of a look-alike's reason, in the app's words (LOOKALIKE_WORDS, @gokan/dataset-schema). */
function lookalikePart(part: LookalikeReason): LinkedText {
    switch (part.kind) {
        case 'shape': return [LOOKALIKE_WORDS.shape[part.route]];
        case 'reading': return part.readings.length > 0 ? [`${LOOKALIKE_WORDS.reading} `, japanese(part.readings.join('、'))] : [LOOKALIKE_WORDS.reading];
        case 'radical': return part.radical ? [`${LOOKALIKE_WORDS.radical} `, japanese(part.radical)] : [LOOKALIKE_WORDS.radical];
        case 'kanji': return [japanese(part.other), ` ${LOOKALIKE_WORDS.insteadOf} `, japanese(part.own)];
        case 'sameSound': return [`${LOOKALIKE_WORDS.sameSound} `, japanese(part.reading)];
        case 'closeSound': return [LOOKALIKE_WORDS.closeSound];
        case 'closeMeaning': return [LOOKALIKE_WORDS.closeMeaning];
    }
}

/** A look-alike's reason line, its first word capitalized as the app's ("Similar shape · same reading ケン"). */
function lookalikeReason(reason: readonly LookalikeReason[]): LinkedText {
    const line = lookalikeReasonLine(reason, lookalikePart);
    const [first, ...rest] = line;
    // A line opening on a kanji ("志 instead of 思") has no first word to capitalize.
    return typeof first === 'string' ? [first.charAt(0).toUpperCase() + first.slice(1), ...rest] : line;
}

/** A most common words list's name, by its last rank (lib/frequencyLists.ts). */
const tierLabel = (top: number) => `Top ${grouped(top)}`;

/** Nouns whose plural is the singular: "80 kanji". */
const UNCHANGED_PLURAL: ReadonlySet<CountedNoun> = new Set(['kanji']);

/** `n` with `noun` in the singular for exactly one, else with an s (none for "kanji"); the number grouped as in English. */
function count(n: number, noun: CountedNoun): string {
    return `${n.toLocaleString('en')} ${noun}${n === 1 || UNCHANGED_PLURAL.has(noun) ? '' : 's'}`;
}

/** A sentence from its runs, the plain ones next to each other joined into one. */
function sentence(...runs: (string | LinkedText)[]): LinkedText {
    const joined: LinkedText[number][] = [];
    for (const run of runs.flat()) {
        const last = joined.at(-1);
        if (typeof run === 'string' && typeof last === 'string') joined[joined.length - 1] = last + run;
        else if (run !== '') joined.push(run);
    }
    return joined;
}

/** A count opening a sentence: spelled out to ten ("Three words"), in figures past it. */
function countAtStart(n: number, noun: CountedNoun): string {
    const spelled = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n];
    return spelled === undefined ? count(n, noun) : `${spelled} ${noun}${n === 1 ? '' : 's'}`;
}

/** How common a word is, by its round top: "Top 5,000 words" (a word page's facts, a romaji page's rows). */
function frequencyReference(top: { top: number; beyond: boolean } | null): string {
    return top === null ? 'Not in the frequency list' : top.beyond ? `Beyond the top ${top.top.toLocaleString('en')}` : `Top ${top.top.toLocaleString('en')} words`;
}

/** A word on a romaji page's title: "橋 (bridge)", or the word alone with no gloss. */
function wordWithGloss(word: VocabSummary): string {
    const gloss = firstGloss(word.gloss);
    return gloss ? `${word.word} (${gloss})` : word.word;
}

/** A range page's heading; its title says the same in fewer words (meta.kanjiRange). */
function kanjiRangeHeading(order: KanjiOrder, range: { first: number; last: number }): string {
    return `${order.searchName} vocabulary: words you can read after kanji ${range.first} to ${range.last}`;
}

export const en: Messages = {
    siteName: 'Gokan Dictionary',
    count,
    kanjiRangeHeading,
    kanjiOrderHeading: order => `${order.searchName} vocabulary by kanji step`,
    jlptLabel,
    jlptLevel,
    chrome: {
        skipLink: 'Skip to content',
        backToTop: 'Back to top',
        siteTitleWord: 'Dictionary',
        mainNav: 'Main',
        sections: { vocab: 'Vocabulary', kanji: 'Kanji', grammar: 'Grammar' },
        breadcrumb: 'Breadcrumb',
        breadcrumbHome: 'Dictionary',
        pageCrumb: page => `Page ${page}`,
        crumbs: { kanjiOrders: 'Orders', search: 'Search' },
        // The line break is the footer's original source indentation, kept so its output stays as
        // it was. A change here re-uploads the prerendered list pages; the word, kanji and grammar
        // pages render on request (#209) and pick it up as CloudFront refreshes them.
        footer: links => [
            'Data from the open, CC BY-SA-licensed ',
            { text: 'gokan-dataset', href: links.dataset },
            '.\n      To learn these words with spaced repetition, try ',
            { text: 'Gokan SRS', ...links.srs },
            '.',
        ],
        search: { label: 'Search the dictionary', placeholder: 'Search the dictionary' },
        hideFurigana: 'Hide furigana',
        showFurigana: 'Show furigana',
        theme: { dark: 'Use dark theme', light: 'Use light theme' },
        play: word => `Play ${word}`,
        playSentence: 'Play sentence',
        voiceCredit: credit => ['Audio: ', { text: credit.text, lang: 'ja', href: credit.href }, '.'],
        grammarTabs: { label: 'Browse grammar', level: 'By level', families: 'Families', curriculum: 'Curriculum', conjugations: 'Conjugations' },
        // Never shown: every page an English page links is in English.
        inEnglish: 'In English',
        languages: 'Language',
        pages: 'Pages',
        allWords: n => `All ${n.toLocaleString('en')} words`,
    },
    home: {
        heading: 'Japanese dictionary',
        lede: 'Look up any word, kanji or grammar point, or see the words each step of your kanji book unlocks.',
        browse: 'Browse',
        tiles: {
            vocab: { title: 'Vocabulary', meta: 'By JLPT level', blurb: 'Readings, meanings, forms and example sentences.' },
            kanji: kanjiCount => ({ title: 'Kanji', meta: count(kanjiCount, 'character'), blurb: 'The words that use each character.' }),
            kanjiOrders: { title: 'Kanji learning orders', meta: 'KKLC, RTK and more', blurb: 'The words you can read at each step of your kanji book.' },
            grammar: pointCount => ({ title: 'Grammar', meta: count(pointCount, 'point'), blurb: 'Patterns, explanations and worked examples.' }),
        },
        commonWords: 'Common words',
        counts: ({ words, kanji, grammar, sentences }) => `${words.toLocaleString('en')} words · ${kanji.toLocaleString('en')} kanji · ${grammar.toLocaleString('en')} grammar points · ${sentences.toLocaleString('en')} example sentences`,
        about: 'About',
        aboutText: links => [
            'Built on the open, CC BY-SA-licensed ',
            { text: 'gokan-dataset', href: links.dataset },
            ': JMdict definitions, Tatoeba sentences, JLPT levels, and pitch accents from Wiktionary and UniDic. To remember what you look up, learn it with spaced repetition in ',
            { text: 'Gokan SRS', ...links.srs },
            '.',
        ],
        studyLists: 'Study lists',
        listTiles: {
            vocabJlpt: { title: 'JLPT vocabulary', meta: 'N5 to N1 · Anki decks', blurb: 'Every word of a level, in one list.' },
            kanjiJlpt: { title: 'JLPT kanji', meta: 'N5 to N1', blurb: 'Every kanji of a level, with its common words.' },
            grammarJlpt: { title: 'JLPT grammar', meta: 'N5 to N1', blurb: 'Every pattern of a level, with an example.' },
            frequency: { title: 'Most common words', meta: 'Top 1,000 to 10,000 · Anki decks', blurb: 'The words met most often, most frequent first.' },
        },
        app: {
            heading: 'Study with Gokan SRS',
            lead: 'Tell Gokan your kanji book and how far you are, and it schedules the words you can read.',
            shots: {
                'gokan-home-hub': { alt: 'Screenshot of the Gokan SRS hub on a phone', caption: "Today's reviews and new words." },
                'gokan-home-grammar-library': { alt: 'Screenshot of the Gokan SRS grammar library on a phone', caption: 'The grammar library, with your status on each point.' },
                'gokan-home-statistics': { alt: 'Screenshot of the Gokan SRS statistics on a phone', caption: 'Your statistics: growth and JLPT coverage.' },
            },
            action: 'Try Gokan SRS',
        },
    },
    appPoints: [
        'You type the reading and the meaning, small typos forgiven.',
        'Example sentences read aloud, and grammar practice.',
        'New words come in the order of the kanji you know.',
    ],
    vocabIndex: {
        intro: wordCount => `${wordCount.toLocaleString('en')} words with readings, meanings and example sentences. Browse the JLPT lists or the most common words, or search for any word.`,
        levelBlurbs: {
            5: 'Everyday words, basic verbs and core vocabulary.',
            4: 'Common daily vocabulary, building on N5.',
            3: 'The bridge to intermediate Japanese.',
            2: 'Vocabulary for news, work and study.',
            1: 'Advanced and specialised vocabulary.',
        },
        byLevel: 'By JLPT level',
        byFrequency: 'By frequency',
        allFrequencyLists: 'All lists of most common words',
    },
    frequencyLists: {
        hubHeading: 'Most common Japanese words',
        crumb: 'Most common words',
        hubIntro: 'The words met most often in Japanese, most frequent first, in lists by rank. Each list holds only the words past the one before it, so no word is on two lists.',
        source: source => [
            'Ranked by how often each word appears in ', { text: source, href: 'https://jpdb.io' },
            "'s corpus of Japanese media, the ranking each word page's How common uses. It also ranks particles and spellings that are not words of their own here, so a list holds fewer words than its ranks.",
        ],
        tierLabel,
        tierMeta: (first, top, wordCount) => `${count(wordCount, 'word')}, ranked ${grouped(first)}\u00a0to\u00a0${grouped(top)}`,
        tierBlurbs: {
            1_000: 'The words in almost every conversation. Start here.',
            2_000: 'Everyday words past the core.',
            5_000: 'With the lists before it, enough to follow most of what you read and hear.',
            10_000: 'Wider reading: news, novels and work.',
        },
        heading: (top, page) => `${grouped(top)} most common Japanese words${page > 1 ? `, page ${page}` : ''}`,
        intro: (first, top, wordCount) => `The words ranked ${grouped(first)} to ${grouped(top)} in how often they are met, most frequent first: ${count(wordCount, 'word')}.`,
        earlier: lists => [' The ones ranked before them are on ', ...linkedList(lists, { between: ', ', last: ' and ' }), '.'],
        range: (first, last) => ` This page: words ${grouped(first)} to ${grouped(last)} of the list.`,
        otherLists: 'Other lists',
        otherListsLead: 'Other lists:',
    },
    vocabJlpt: {
        heading: (level, page) => `${jlptLabel(level)} vocabulary${page > 1 ? `, page ${page}` : ''}`,
        intro: wordCount => `${wordCount.toLocaleString('en')} words, most frequent first.`,
        range: (first, last) => ` Words ${first.toLocaleString('en')} to ${last.toLocaleString('en')}.`,
        otherLevels: 'Other levels',
        otherLevelsLead: 'Other levels:',
    },
    download: {
        link: 'Download for Anki or a spreadsheet',
        holds: (n, noun) => `All ${count(n, noun)}, in this order`,
        holdsBySteps: wordCount => `All ${count(wordCount, 'word')}, step by step as the book unlocks them`,
        printCredit: site => `Gokan dictionary, ${site} · CC\u00a0BY-SA\u00a04.0`,
        deck: list => `Gokan::${list}`,
        fileCredit: (list, url) => [
            `${list}, from the Gokan dictionary: ${url}`,
            'Data: gokan-dataset (https://github.com/gokan-dev/gokan-dataset), CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).',
            'Meanings and kanji from JMdict and KANJIDIC2 (EDRDG), example sentences from Tatoeba, grammar from hanabira.org.',
            'Share it under the same licence, with a link to the page above.',
        ],
        columns: {
            headword: 'Headword', reading: 'Reading', meaning: 'Meaning', kanjiSpelling: 'Kanji spelling', jlpt: 'JLPT', step: 'Step', example: 'Example', translation: 'Translation',
            kanji: 'Kanji', meanings: 'Meanings', on: 'On', kun: 'Kun', words: 'Words', pattern: 'Pattern', tags: 'Tags',
        },
        help: {
            summary: 'How to import it into Anki',
            steps: [
                'In Anki (2.1.55 or later), choose File, then Import. In AnkiDroid (2.16 or later), open the menu on the deck list, then Import.',
                'Pick the downloaded file. The separator and the deck are already set. Check that the note type is Basic.',
                'Select Import. The deck appears under Gokan, each card with an entry on the front and its meaning on the back.',
            ],
            spreadsheet: 'A spreadsheet (Excel, LibreOffice) opens the file as it is, one row per entry.',
        },
        recommendedName: order => `${order.label} recommended vocabulary`,
        recommendedRangeName: (order, { first, last }) => `${order.label} recommended vocabulary, steps ${first} to ${last}`,
    },
    studyWays: {
        orderHeading: 'Study this order',
        rangeHeading: 'Study these steps',
        app: 'In Gokan SRS',
        appOrder: order => ({
            text: sentence('Study vocabulary with ', [orderNameRun(order, 'proseName', 'en')], ', from your first kanji.'),
            action: 'Start with this order',
        }),
        appRange: ({ order, step }) => ({
            text: sentence('Know ', [orderNameRun(order, 'proseName', 'en')], ` up to step ${step}? Gokan starts you with the words those kanji unlock.`),
            action: `Start after step ${step}`,
        }),
        anki: 'In Anki',
        ankiOrder: 'The same order as a fixed deck, with your own Anki settings.',
        ankiRange: ({ first, last }, next) => `Steps ${first} to ${last} as a fixed deck.${next ? ` The file for steps ${next.first} to ${next.last} continues it, with no word twice.` : ''}`,
        deckLink: 'Recommended deck',
        deckHolds: wordCount => `${count(wordCount, 'word')}, in the order Gokan teaches them`,
        allLink: 'Every word',
        allHolds: wordCount => `${count(wordCount, 'word')}, step by step, also for a spreadsheet`,
        help: 'About the files, and importing',
        pace: "Import the range you are studying: the deck assumes you learn the kanji at the book's pace.",
        kana: (jlpt, common) => [
            'Words usually written in kana (', { text: 'この', lang: 'ja' }, ', ', { text: 'ここ', lang: 'ja' }, ') are not in the deck: the ',
            { text: 'JLPT lists', href: jlpt }, ' and the ', { text: 'most common words', href: common }, ' have them.',
        ],
    },
    grammarJlpt: {
        heading: (level, page) => `${jlptLabel(level)} grammar${page > 1 ? `, page ${page}` : ''}`,
        intro: pointCount => `${count(pointCount, 'grammar point')}, each with its meaning and an example sentence.`,
        order: chapters => ['Listed in the order they are taught, chapter by chapter, so the list is also an order to study them in. ', { text: 'Browse the chapters', href: chapters }, '.'],
        range: (first, last, chapters) => [`Points ${first.toLocaleString('en')} to ${last.toLocaleString('en')}, in the order they are taught. `, { text: 'Browse the chapters', href: chapters }, '.'],
        chapter: n => `Chapter ${n}`,
        continued: 'continued',
        variants: 'Variant forms',
        variantsNote: 'Each is taught with the point it is a form of, so it has no chapter of its own.',
        tileMeta: pointCount => count(pointCount, 'point'),
        otherLevels: 'Other grammar levels',
        otherLevelsLead: 'Other levels:',
        sameLevel: level => `${jlptLabel(level)} vocabulary and kanji`,
        sameLevelLead: level => `Also at ${jlptLevel(level)}:`,
    },
    kanjiJlpt: {
        heading: (level, page) => `${jlptLabel(level)} kanji${page > 1 ? `, page ${page}` : ''}`,
        intro: kanjiCount => `${count(kanjiCount, 'kanji')}, most common first, each with its meanings, readings and up to two of its most common words.`,
        range: (first, last) => `Kanji ${first.toLocaleString('en')} to ${last.toLocaleString('en')}.`,
        books: orders => ['KKLC and RTK give each kanji\'s step in Kodansha Kanji Learner\'s Course and Remembering the Kanji. ', { text: 'A step leads to the words you can read at that point in the book', href: orders }, '.'],
        columns: { meanings: 'Meanings and readings', words: 'Common words', books: 'Kanji books' },
        on: 'On',
        kun: 'Kun',
        stepLink: ': the words you can read at this step',
        tilesHeading: 'Kanji lists by JLPT level',
        tilesSupport: 'Each kanji with its meanings, readings, common words and step in KKLC and RTK.',
        tileMeta: kanjiCount => count(kanjiCount, 'kanji'),
        jumpLead: 'Jump to:',
        otherLevels: 'Other kanji levels',
        otherLevelsLead: 'Other levels:',
        sameLevel: level => `${jlptLabel(level)} vocabulary and grammar`,
        sameLevelLead: level => `Also at ${jlptLevel(level)}:`,
    },
    detailTabs: {
        label: 'Sections', dict: 'Dict', sentences: 'Sentences', synonyms: 'Synonyms', kanji: 'Kanji', related: 'Related',
        words: 'Words', point: 'Point', examples: 'Examples',
    },
    kanji: {
        wordsSearch: { label: 'Search the words', placeholder: 'Search the words', note: englishRows => `English searches the first ${englishRows.toLocaleString('en')} words.` },
    },
    lookalikes: { title: 'Do not confuse with', showMore, reason: lookalikeReason },
    grammar: {
        allExamples: n => `All ${n.toLocaleString('en')} examples`,
        examplesSearch: { label: 'Search the examples', placeholder: 'English or Japanese' },
    },
    vocab: {
        usuallyKana: 'Usually written in kana. Kanji spelling',
        alsoRead: 'also',
        alsoWritten: 'Also written',
        // The words the app's screen readers say too (@gokan/dataset-schema), so the two never drift.
        pitchAccent: pitchAccentLabel,
        sections: {
            meanings: 'Meanings', commonPatterns: 'Common patterns', examples: 'Examples', closestSynonyms: 'Closest synonyms', sentences: 'Sentences', synonyms: 'Synonyms',
            forms: 'Forms', kanji: 'Kanji', related: 'Related', madeOf: 'Made of', usedIn: 'Used in', inKeigo: 'In keigo',
        },
        showAllMeanings: n => `Show all ${n} meanings`,
        rareMeanings: n => `Rare and archaic meanings (${n})`,
        showMore,
        showMoreMeanings: n => `Show ${n} more ${n === 1 ? 'meaning' : 'meanings'}`,
        forMeaning: n => `For meaning ${n}`,
        synonymsNotListed: n => `${count(n, 'synonym')} more, less close, not listed here.`,
        // The app's own words (CLOSENESS_LABEL), so the two products label a pair alike.
        closeness: { interchangeable: CLOSENESS_LABEL.interchangeable.label, close: CLOSENESS_LABEL.close.label, distinct: CLOSENESS_LABEL.distinct.label },
        // The order's search name, never its label: "Frequency step 1873" beside How common reads as a rank.
        kanjiOrder: { label: 'Kanji order', step: (order, step) => sentence([orderNameRun(order, 'searchName', 'en')], ` step ${step}`) },
        howCommon: {
            label: 'How common',
            bands: { 'Very common': 'Very common', Common: 'Common', 'Less common': 'Less common', Rare: 'Rare' },
            reference: frequencyReference,
        },
        textbooks: 'Textbooks',
        search: {
            placeholders: { sentences: 'English or Japanese', synonyms: 'English or Japanese', related: 'English or Japanese' },
            sentences: 'Search sentences', synonyms: 'Search synonyms', related: 'Search related words',
        },
        forms: { plain: 'Plain', polite: 'Polite', present: 'Present', negative: 'Negative', past: 'Past', pastNegative: 'Past negative', labels: FORM_LABELS },
        inKeigo: {
            // The app's own words (KEIGO_KIND_LABEL, KEIGO_WORDS), so the two products say a keigo line alike.
            kinds: KEIGO_KIND_LABEL,
            formOf: (kind, plain) => sentence(
                KEIGO_WORDS.formOf(kind),
                plain.flatMap(({ word, href }, at): LinkedText => [keigoListJoin(at, plain.length), { text: word, lang: 'ja', ...(href ? { href } : {}) }]),
            ),
            word: KEIGO_WORDS.word,
            saidOf: KEIGO_WORDS.saidOf,
            plain: KEIGO_WORDS.plain,
            own: KEIGO_WORDS.own,
            others: KEIGO_WORDS.others,
            more: KEIGO_WORDS.more,
            none: KEIGO_WORDS.none,
        },
        kanjiInEnglish: 'Kanji pages are in English.',
        credit: sourceNames => `Sources: ${sourceNames.join(', ')}`,
        englishMeaningsSource: 'JMdict',
        sentencesSource: 'Tatoeba',
        sharedRomaji: (romaji, others, more) => sentence(
            'Also read ',
            [{ text: romaji.text, href: romaji.href, lang: 'ja-Latn' }],
            ': ',
            others.flatMap((other, at): LinkedText => [at > 0 ? ', ' : '', { text: other.word, href: other.href, lang: 'ja' }, other.gloss ? ` ${other.gloss}` : '']),
            more > 0 ? `, and ${more.toLocaleString('en')} more` : '',
        ),
    },
    romajiPage: {
        heading: romaji => [{ text: romaji, lang: 'ja-Latn' }, ' in Japanese'],
        intro: (n, readings, romaji, spoken) => sentence(
            `${countAtStart(n, 'word')} are read `,
            readings.flatMap((reading, at): LinkedText => [at > 0 ? ' or ' : '', { text: reading, lang: 'ja' }]),
            ` (${romaji}). When written, their spelling tells them apart`,
            SPOKEN_APART[spoken],
        ),
        note: ({ jlpt, top, downsteps }) => [...(jlpt ? [jlptLevel(jlpt)] : []), frequencyReference(top), ...(downsteps ? [nonBreakingPitch(pitchAccentLabel(downsteps))] : [])].join(' · '),
        outro: "Each word's page has its meanings, example sentences and kanji.",
    },
    sources: { zhwiktionary: 'Chinese Wiktionary', jawiktionary: 'Japanese Wiktionary', wikidata: 'Wikidata', wikipedia: 'Wikipedia', 'tatoeba-cmn': 'Tatoeba', gokan: 'Gokan' },
    meaningGroups: { definitions: 'Definitions', equivalents: 'Equivalents', english: 'English meanings' },
    searchPage: {
        heading: 'Search',
        noScript: links => [
            'Search needs JavaScript. You can still browse the ',
            { text: 'vocabulary by JLPT level', href: links.vocab },
            ', the ',
            { text: 'kanji', href: links.kanji },
            ' or the ',
            { text: 'grammar points', href: links.grammar },
            '.',
        ],
    },
    error: {
        heading: status => (status === 404 ? 'Page not found' : 'Page unavailable'),
        explanation: status => (status === 404
            ? 'There is no page at this address. The link may be mistyped, or the entry may have moved.'
            : 'This page could not be shown just now. Try again in a moment.'),
        browse: links => [
            'Browse the ',
            { text: 'vocabulary by JLPT level', href: links.vocab },
            ', the ',
            { text: 'kanji', href: links.kanji },
            ' or the ',
            { text: 'grammar points', href: links.grammar },
            ', or go to the ',
            { text: 'dictionary home', href: links.home },
            '.',
        ],
    },
    meta: {
        home() {
            return {
                title: 'Japanese Dictionary by the Kanji You Know: KKLC, RTK and JLPT',
                description: 'Free Japanese dictionary that follows your kanji book: the words you can read at each step of KKLC, RTK and more. Readings, English meanings, JLPT levels and example sentences.',
            };
        },
        /** The search results page: kept out of search engines (noindex), but it still needs a title. */
        search() {
            return {
                title: 'Search the Japanese dictionary',
                description: 'Search the Japanese dictionary in kanji, kana, romaji or English.',
            };
        },
        /** A page that could not be shown: no such page (404), or a failure (any other status). Never indexed. */
        error(status: number) {
            return status === 404
                ? { title: 'Page not found', description: 'There is no page at this address in the Japanese dictionary.' }
                : { title: 'Page unavailable', description: 'This page of the Japanese dictionary could not be shown.' };
        },
        vocab(vocab: Vocabulary) {
            const meaning = vocab.senses[0]?.glosses.slice(0, 2).join(', ');
            const jlpt = vocab.jlptLevel ? ` | ${jlptLabel(vocab.jlptLevel)}` : '';
            // "思う (おもう)", or "ここ (此処)" for a word learned in kana: both spellings stay searchable.
            const label = `${headwordOf(vocab)} (${secondaryForm(vocab)})`;
            const title = fitTitle('en', { lead: `${label} meaning`, joiner: ': ', middle: meaning, tail: jlpt });

            // The description opens with the romaji too, which learners who do not read kana search
            // by (#278): "勉強 (べんきょう, benkyou)"; a verb's with its polite form, searched as
            // much as the dictionary form ("modorimasu in english", #349).
            const polite = politeFormOf(vocab);
            const word = `${headwordOf(vocab)} (${secondaryForm(vocab)}, ${romajiOf(vocab.reading.primary)})`;
            if (!meaning) return { title, description: `${word}: Japanese dictionary entry with readings, meanings, and example sentences.` };
            // A verb's polite form takes the room of the JLPT level: its page's forms are named instead.
            const tails = polite
                ? ['" in English. Its forms, readings, every meaning, and example sentences.', '" in English. Forms, readings and examples.', '" in English.']
                : ['" in English. Readings, every meaning, JLPT level, and example sentences with each word linked.', '" in English. Readings, meanings and examples.', '" in English.'];
            // The polite form in full, then its romaji alone (what the searches type), then none.
            const politeSaid = polite ? [`, polite ${polite.written} (${polite.romaji}),`, `, polite ${polite.romaji},`, ''] : [''];
            const openings = politeSaid.map(said => `${word}${said} means "`);
            // Within DESCRIPTION_LENGTH, the meaning quoted whole (its first gloss at least): the
            // tail shortened first, then the polite form; then a gloss's notes in parentheses left
            // out ("student council (details vary...)"); cut inside the quote only when nothing fits.
            const shapes = openings.flatMap(opening => tails.map(tail => ({ opening, tail, room: DESCRIPTION_LENGTH - opening.length - tail.length })));
            const lastResort = { opening: openings[openings.length - 1], tail: '".' };
            const meanings = [meaning, withoutNotes(meaning)];
            for (const said of meanings) {
                for (const { opening, tail, room } of [...shapes, { ...lastResort, room: DESCRIPTION_LENGTH - lastResort.opening.length - lastResort.tail.length }]) {
                    const quoted = shortenedList(said, candidate => candidate.length <= room, () => '');
                    if (quoted !== '') return { title, description: `${opening}${quoted}${tail}` };
                }
            }
            const room = DESCRIPTION_LENGTH - lastResort.opening.length - lastResort.tail.length;
            return { title, description: `${lastResort.opening}${truncateList(withoutNotes(meaning), room)}${lastResort.tail}` };
        },
        kanji(kanji: Kanji, vocabCount: number) {
            const jlpt = kanji.steps.jlpt ? ` (${jlptLabel(kanji.steps.jlpt)})` : '';
            // Searched as "学 kanji meaning": the character, the word "kanji", then what it means.
            const meaning = kanji.meanings.slice(0, 3).join(', ');
            const title = meaning
                ? fitTitle('en', { lead: `${kanji.character} kanji meaning`, joiner: ': ', middle: meaning, tail: jlpt })
                : `${kanji.character} kanji${jlpt}`;

            // Readings as typed into a search box: まな.ぶ is まなぶ, a suffix reading's dash dropped.
            const readings = [...new Set([...kanji.readings.on, ...kanji.readings.kun.map(reading => reading.replace(/[.-]/g, ''))])].slice(0, 4);
            const opening = meaning ? `The kanji ${kanji.character} means "${meaning}"` : `The kanji ${kanji.character}`;
            const read = readings.length > 0 ? `, read ${readings.join(', ')}` : '';
            const strokes = count(kanji.strokeCount, 'stroke');
            const words = vocabCount > 0 ? `, and the ${vocabCount} word${vocabCount === 1 ? ' that uses' : 's that use'} it` : '';
            const description = `${opening}${read}. Its ${strokes}, components and readings${words}.`;

            return { title, description };
        },
        grammar(point: GrammarPoint) {
            const level = ` | ${jlptLabel(point.jlptLevel)} grammar`;
            const quoted = quotedGlosses(point.shortExplanation);
            const gloss = quoted === undefined ? undefined : glossCopy(quoted);
            const { pattern, romaji, derives } = grammarSaid(point);
            const label = romaji ? `${pattern} (${romaji})` : pattern;
            const title = derives
                // A conjugation is searched by its name ("causative form", "te-form"), not its pattern.
                ? fitTitle('en', { lead: `${sentenceCase(derives)} conjugation and usage`, tail: level })
                : gloss
                    ? fitTitle('en', { lead: `${label} meaning`, joiner: ': ', middle: gloss, tail: level, alone: `${label} meaning and usage` })
                    : fitTitle('en', { lead: `${label} meaning and usage`, tail: level });

            // In a word page's shape, the one search engines show as written (#349): the pattern, its
            // romaji (the queries are in romaji: "nanika meaning in english") and what it means, then
            // the short explanation as a sentence, then its level. A conjugation means its form, named in words (conjugationForm); one whose pattern is
            // English alone ("Negative Polite Form") is named by its form only.
            const form = derives ? conjugationForm(derives) : undefined;
            const opening = form
                ? HAS_JAPANESE.test(pattern) ? `${label} means the ${form} in Japanese.` : `${sentenceCase(`the ${form}`)} in Japanese.`
                : gloss ? `${label} means "${gloss}" in Japanese.` : `${label} means, in Japanese:`;
            // The explanation within what is left of DESCRIPTION_LENGTH: its last sentences or
            // clauses dropped (fitProse), then the closing shortened. One that still does not fit is
            // left out where the opening says what the point means, and only where the explanation
            // is all it means cut at a word: never inside a word nor with a bracket left open.
            const explanation = explanationSentence(point.shortExplanation);
            const closings = [`${jlptLabel(point.jlptLevel)} grammar with examples.`, `${jlptLabel(point.jlptLevel)} grammar.`];
            const described = (said: string, closing: string) => ({ title, description: [opening, said, closing].filter(part => part !== '').join(' ') });
            const roomBefore = (closing: string) => DESCRIPTION_LENGTH - opening.length - closing.length - 2;
            for (const closing of closings) {
                const fitted = fitProse(explanation, roomBefore(closing));
                if (fitted !== '') return described(fitted, closing);
            }
            return gloss || form ? described('', closings[0]) : described(truncateAtWord(explanation, roomBefore(closings[1])), closings[1]);
        },
        vocabIndex(vocabCount: number) {
            return {
                title: 'Japanese Vocabulary Dictionary',
                description: `${vocabCount.toLocaleString('en')} Japanese words with readings, English meanings, JLPT levels, and example sentences. Browse by JLPT level or search.`,
            };
        },
        /** A JLPT list page; pages after the first say which page they are, so their titles stay distinct. */
        vocabJlpt(level: number, wordCount: number, page = 1) {
            const pageLabel = page > 1 ? `, page ${page}` : '';
            return {
                title: `${jlptLabel(level)} Vocabulary List (${wordCount.toLocaleString('en')} words)${pageLabel}`,
                description: `The complete ${jlptLabel(level)} vocabulary list${pageLabel}: ${wordCount.toLocaleString('en')} words ordered by frequency, each with its reading, English meaning, and example sentences.`,
            };
        },
        vocabCommon(tiers: readonly number[]) {
            return {
                title: `Most Common Japanese Words: Top ${tiers.join(', ')} Lists`,
                description: `The most common Japanese words, most frequent first, in ${tiers.length} lists up to the top ${grouped(tiers[tiers.length - 1] ?? 0)}, each word with its reading, English meaning and JLPT level.`,
            };
        },
        /** A most common words list (#297): the words learners search it by ("1000 most common japanese words"). */
        vocabFrequency(first: number, top: number, wordCount: number, page = 1) {
            const pageLabel = page > 1 ? `, page ${page}` : '';
            return {
                // A later page names less of what it holds, so "10000 ... page 7" stays within the limit.
                title: `${top} Most Common Japanese Words with Meanings${page > 1 ? pageLabel : ' and Examples'}`,
                description: `The Japanese words ranked ${grouped(first)} to ${grouped(top)} by frequency${pageLabel}: ${count(wordCount, 'word')}, most frequent first, each with its reading, English meaning, JLPT level and example sentences.`,
            };
        },
        kanjiIndex(kanjiCount: number) {
            return {
                title: 'Kanji List by JLPT Level',
                description: `All ${kanjiCount.toLocaleString('en')} kanji, grouped by JLPT level, each with its KKLC step and the vocabulary that uses it.`,
            };
        },
        /** A JLPT kanji list page (#294): the words learners search it by ("n5 kanji list with meaning"). */
        kanjiJlpt(level: number, kanjiCount: number, page = 1) {
            const pageLabel = page > 1 ? `, page ${page}` : '';
            return {
                title: `${jlptLabel(level)} Kanji List (${grouped(kanjiCount)}) with Meanings and Readings${pageLabel}`,
                description: `All ${count(kanjiCount, 'kanji')} of ${jlptLabel(level)}${pageLabel}, most common first, each with its meanings, on and kun readings, up to two common words and its step in KKLC and RTK.`,
            };
        },
        kanjiOrders(orders: readonly KanjiOrder[]) {
            const named = orders.slice(0, 2).map(order => order.label).join(', ');
            return {
                title: `Vocabulary by kanji learning order: ${named} and more`,
                description: `${orders.length} kanji learning orders, ${named} among them, with the words you can read at each step: every word listed at the step of its last kanji.`,
            };
        },
        kanjiOrder(order: KanjiOrder, kanjiCount: number, wordCount: number) {
            const name = order.searchName;
            return {
                // The page's heading (kanjiOrderHeading): "list" said nothing the result's line does not.
                title: `${name} vocabulary by kanji step`,
                description: `${name} (${order.description}): ${kanjiCount.toLocaleString('en')} kanji in steps of 100, and the ${count(wordCount, 'word')} you can read after each, every word at the step of its last kanji.`,
            };
        },
        kanjiRange(order: KanjiOrder, range: { first: number; last: number }, wordCount: number) {
            const name = order.searchName;
            const kanjiCount = range.last - range.first + 1;
            return {
                title: `${name} vocabulary for kanji ${range.first} to ${range.last}`,
                description: `The ${kanjiCount} kanji of ${name} steps ${range.first} to ${range.last} and the ${count(wordCount, 'word')} they unlock, under the kanji that completes each, most frequent first, with readings and meanings.`,
            };
        },
        grammarIndex(pointCount: number) {
            return {
                title: 'Japanese Grammar Points by JLPT Level',
                description: `All ${pointCount} Japanese grammar points, organized from JLPT N5 to N1, each with its formation pattern, explanation, and example sentences.`,
            };
        },
        /** A JLPT grammar list page: the words learners search it by ("n3 grammar list", "with examples"). */
        grammarJlpt(level: number, pointCount: number, page = 1) {
            const pageLabel = page > 1 ? `, page ${page}` : '';
            return {
                title: `${jlptLabel(level)} Grammar List (${pointCount.toLocaleString('en')} points) with Examples${pageLabel}`,
                description: `All ${count(pointCount, 'grammar point')} of ${jlptLabel(level)}${pageLabel}, each with its meaning and an example sentence, in the order they are taught, chapter by chapter.`,
            };
        },
        grammarFamiliesIndex(familyCount: number) {
            return {
                title: 'Japanese Grammar Families: Near-Synonyms Compared',
                description: `${familyCount} groups of Japanese grammar near-synonyms, such as でも, しかし and けれども, each compared on its own page.`,
            };
        },
        grammarFamily(familyName: string, memberCount: number) {
            return {
                title: fitTitle('en', { lead: familyName, tail: ': Japanese Grammar Comparison' }),
                description: `${familyName}: ${memberCount} related Japanese grammar points compared side by side, with guidance on which one to reach for and why.`,
            };
        },
        grammarChaptersIndex(chapterCount: number, pointCount: number) {
            return {
                title: `Japanese Grammar Curriculum: ${chapterCount} Chapters`,
                description: `The full JLPT N5-N1 grammar teaching order: ${chapterCount} chapters covering ${pointCount} grammar points, grouped the way they are actually taught together.`,
            };
        },
        grammarChapter(chapter: GrammarChapter) {
            const title = fitTitle('en', { lead: chapter.title, tail: ` | Grammar Chapter${chapter.jlptLevel ? ` (${jlptLevel(chapter.jlptLevel)})` : ''}` });
            const summary = chapter.summary.replace(/\s+/g, ' ').trim();
            const description = `${chapter.title}: ${truncate(summary, 120)} ${count(chapter.points.length, 'grammar point')} taught together in this chapter.`;

            return { title, description };
        },
        grammarConjugationsIndex(formCount: number, pointCount: number) {
            return {
                title: 'Japanese Verb and Adjective Conjugation Reference',
                description: `${formCount} conjugation forms across ${pointCount} inflection patterns (te-form, potential, causative, and more), each with a full table of example verbs and adjectives.`,
            };
        },
        romaji(romaji: string, words: readonly VocabSummary[]) {
            // The most frequent words first, as many as fit: the first two always, the point of the
            // page being that there are several, cut to the limit when even they are too long.
            const named: string[] = [];
            for (const word of words) {
                const next = [...named, wordWithGloss(word)].join(', ');
                if (named.length >= 2 && titleProblem(`${romaji} in Japanese: ${next}`, 'en') !== null) break;
                named.push(wordWithGloss(word));
            }
            // "橋 (はし, bridge)": the kana for a word written with kanji, then its first gloss.
            const listed = words.map(word => {
                const said = [word.reading ?? '', firstGloss(word.gloss)].filter(part => part !== '').join(', ');
                return said ? `${word.word} (${said})` : word.word;
            }).join(', ');
            return {
                title: fitTitle('en', { lead: `${romaji} in Japanese`, joiner: ': ', middle: named.join(', ') }),
                description: `${romaji} can be ${count(words.length, 'word')} in Japanese: ${truncate(listed, 100)}. Their meanings, JLPT levels, how common each is, and their pitch accent.`,
            };
        },
    },
};
