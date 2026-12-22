// Every page's props and document, built from the data it is given: what each route's `load`
// returns, and the catalog of every page (the routes' prerender entries and the sitemap). Two
// halves, as the site is served: `entityPagesOf` builds a word, kanji or grammar point page from
// EntityData alone (the source a page rendered on request has, over HTTP), and `pagesOf` adds the
// list pages and the catalog, which need the whole dataset (DictionaryData, the checkout, at
// build). The indexes several pages share are built once per source and kept, so 40k pages do not
// rebuild them. Pure of I/O but what the source does: the source is chosen in dictionary.ts, the
// asset hrefs added by the server hook, so this runs on fixtures in a test.

import { FREQUENCY_TIERS, frequencyRanks, headwordOf, keigoTableOf, keigoWordIds, JLPT_LEVELS, secondaryForm, KANJI_ORDERS, kanjiOrder, kanjiOrderSlug, kanjiStepIndex, orderPositions, primaryPitchAccent, summaryGloss, synonymEntriesOf, wordFrequencyRank } from '@gokan/dataset-schema';
import type { AudioRef, GrammarPoint, Kanji, KanjiOrder, KanjiOrderId, KanjiOrderList } from '@gokan/dataset-schema';
import { buildChapterIndexRows, buildChapterLocatorIndex } from '../grammarChapters';
import { conjugationTables } from '../grammarConjugations';
import { buildFamilyPages } from '../grammarFamilies';
import { grammarSummaryOf, groupByLevel, inTeachingOrder } from '../grammarBrowse';
import { groupByChapter, levelExampleOf, levelPointsInOrder, type GrammarExampleRow } from '../grammarLevels';
import { buildVariantSiblings } from '../grammarVariants';
import { kanjiByLevel, kanjiLevelRow } from '../kanjiLevels';
import { kanjiLookalikes, wordLookalikes } from '../lookalikes';
import { kanjiRanges, wordOrderStep, WORDS_PER_KANJI, type KanjiRange, type OrderStep } from '../kanjiOrders';
import { ankiListOf, ankiText, grammarTable, kanjiTable, listIdOf, listPagePath, wordTable, type DownloadList, type DownloadTable, type GrammarDownloadRow, type WordDownloadRow } from '../listDownload';
import { deckRange, deckSize, recommendedDeck, type DeckStep } from '../recommendedDeck';
import { listDownloadFileName } from '../listDownloadFiles';
import { wordsByTier, type RankedWord } from '../frequencyLists';
import { FREQUENCY_PAGE_SIZE, GRAMMAR_JLPT_PAGE_SIZE, JLPT_PAGE_SIZE, KANJI_JLPT_PAGE_SIZE, paginate } from '../pagination';
import { searchGrammarRow, searchKanjiRow, searchWordRow, splitSearchIndex } from '../searchIndex';
import { datasetLanguageOf, DEFAULT_LOCALE, SERVED_LOCALES, type ServedLocale } from '../locale';
import { messagesFor, type Messages, type PageMeta } from '../messages';
import { romajiGroups, romajiOf } from '../romaji';
import { wordTextSummary } from '../senses';
import { orderSentences } from '../sentenceOrder';
import { wordSynonyms } from '../synonyms';
import type { Alternate, DictionaryData, EntityData, GrammarSummary, LocaleText, PageKey, SearchIndexFile, SearchWordRow, VocabSummary, WordText } from '../types';
import { absoluteUrl, kanjiRangeSlug, localeUrls } from '../urls';
import { vocabSummaryFrom } from '../vocabSummary';
import type { PageScript, PageStyle } from './assets';
import { kept, keptBy } from './kept';
import { sentenceTranslationsOf } from './localeText';
import type {
    GrammarChapterPageProps, GrammarChaptersIndexPageProps, GrammarConjugationsIndexPageProps, GrammarFamiliesIndexPageProps, GrammarFamilyPageProps, GrammarIndexPageProps, GrammarJlptPageProps, GrammarPageProps, HomePageProps, KanjiIndexPageProps, KanjiJlptPageProps, KanjiOrderPageProps, KanjiOrdersPageProps, KanjiPageProps, KanjiRangePageProps, PageVoice, RomajiPageProps, VocabCommonPageProps, VocabFrequencyPageProps, VocabIndexPageProps, VocabJlptPageProps, VocabPageProps,
} from '../pageProps';

// Pools go up to 60 sentences across 477 points (see gokan-dataset's Corpus-mined sentences
// note): capped here to bound page size.
const MAX_MINED_EXAMPLES = 25;
/** Common N5 words on the home page. */
const FEATURED_WORDS = 12;

/**
 * What a page decides about its document: everything but its body and what every page links (the
 * shared stylesheet, the search script, analytics). Its stylesheet and script by name; the server
 * hook resolves them to the built files.
 */
export interface PageDocument {
    /** The page's language: <html lang>. */
    locale: ServedLocale;
    /** Which page this is, for a page type more than one locale serves: its counterparts are found by it. */
    key?: PageKey;
    /**
     * The page in every served locale that has it, this one included (route.ts adds them from
     * `key`): the hreflang alternates and the language switcher. None when no other locale has it.
     */
    alternates?: Alternate[];
    title: string;
    description: string;
    /** Site-relative, with the base path: the canonical link and og:url. */
    canonicalPath: string;
    style?: PageStyle;
    script?: PageScript;
    /** The page has a play button: it links the player script (client/player.ts) too. */
    player?: boolean;
    structuredData?: object;
    noindex?: boolean;
}

// A page's key and its alternates are lib/types.ts's: the language switcher (pages/) reads them too.
export type { Alternate, PageKey } from '../types';

/** A page's path in `locale`. */
export function pathOf(key: PageKey, locale: ServedLocale): string {
    const urls = localeUrls(locale);
    switch (key.type) {
        case 'home': return urls.homePath();
        case 'vocabIndex': return urls.vocabIndexPath();
        case 'vocabJlpt': return urls.vocabJlptPath(key.level, key.page);
        case 'vocabCommon': return urls.vocabCommonPath();
        case 'vocabFrequency': return urls.vocabFrequencyPath(key.top, key.page);
        case 'vocab': return urls.vocabPath(key.id);
    }
}

/** What a page builder returns: its page component's props, and the document around them. */
export interface Rendered<Props> {
    props: Props;
    document: PageDocument;
}

/** A page that could not be built from what was asked: an unknown id, or a page past the last. */
export class PageNotFound extends Error {}

/** The document of a page that could not be shown (ErrorPage.svelte): never indexed. */
export function errorDocument(status: number, pathname: string, locale: ServedLocale): PageDocument {
    const meta = messagesFor(locale).meta.error(status);
    return { locale, title: meta.title, description: meta.description, canonicalPath: pathname, noindex: true };
}

/** What a locale's pages are written with: its paths, its titles and descriptions, and its documents. */
function writtenIn(locale: ServedLocale) {
    return {
        urls: localeUrls(locale),
        messages: messagesFor(locale),
        meta: messagesFor(locale).meta,
        documentOf: (canonicalPath: string, meta: PageMeta, options: Pick<PageDocument, 'key' | 'style' | 'script' | 'player' | 'structuredData' | 'noindex'> = {}): PageDocument => (
            { locale, title: meta.title, description: meta.description, canonicalPath, ...options }
        ),
    };
}

/** Resolves related-vocab ids to summaries; an id with no word file is left out. */
function resolveSummaries(ids: readonly string[], summaryById: ReadonlyMap<string, VocabSummary>): VocabSummary[] {
    return ids.map(id => summaryById.get(id)).filter((summary): summary is VocabSummary => summary !== undefined);
}

/**
 * The text layer a locale's pages read: none for English, whose text every value already carries;
 * another locale's from its source, which must be read in its language.
 */
function localeTextOf(source: EntityData, locale: ServedLocale): LocaleText | null {
    if (locale === DEFAULT_LOCALE) return null;
    if (source.localeText?.language !== datasetLanguageOf(locale)) throw new Error(`[pages] ${locale}'s pages need a source read in ${datasetLanguageOf(locale)}.`);
    return source.localeText;
}

/**
 * A page's word rows in its language: each with its gloss in it (localGloss, the locale's one
 * summary of the word), for a page in another language, whose rows list only words with text in
 * it; English's rows as they are.
 */
async function inLanguageOf(words: VocabSummary[], text: LocaleText | null): Promise<VocabSummary[]> {
    if (text === null) return words;
    return Promise.all(words.map(async word => {
        const localGloss = await text.wordSummary(word.id);
        return localGloss ? { ...word, localGloss } : word;
    }));
}

/**
 * Which pages a locale has: English every page; another locale its word pages, its home and its
 * vocabulary lists, so far (#170: kanji, grammar and kanji order pages are not in its sprint, and a
 * URL for one answers 404). Wraps a page builder so it is a PageNotFound outside English.
 */
function pagesInEnglishOnly(locale: ServedLocale) {
    return <Args extends unknown[], Page>(build: (...args: Args) => Page | Promise<Page>) => async (...args: Args): Promise<Page> => {
        if (locale !== DEFAULT_LOCALE) throw new PageNotFound(`no ${locale} page here yet: only its word pages are served`);
        return build(...args);
    };
}

/** A word's step with its order's length, which its link on the range page needs (stepHref). */
function withLength(orderStep: OrderStep | null, orders: readonly { order: { id: KanjiOrderId }; list: readonly unknown[] }[]): (OrderStep & { orderLength: number }) | null {
    if (orderStep === null) return null;
    const length = orders.find(({ order }) => order.id === orderStep.order.id)?.list.length;
    // The step was found in that order's positions, so the order is there: a missing one is a broken build.
    if (length === undefined) throw new Error(`[pages] no ${orderStep.order.id} order for a word's step`);
    return { ...orderStep, orderLength: length };
}

/** The indexes an entity page reads, each built on first use and kept for the source. */
function entityIndexesOf(source: EntityData) {
    const kanjiList = kept(async () => source.kanjiList());
    const frequencyIndex = kept(async () => source.frequencyIndex());
    const kanjiOrderLists = kept(async () => Promise.all(KANJI_ORDERS.map(async order => ({ order, list: await source.kanjiOrder(order.id) }))));
    /** Each order with its kanji by step, KANJI_ORDERS order: where a word page and a kanji page find their step. */
    const positionedOrders = kept(async () => (await kanjiOrderLists()).map(({ order, list }) => ({ order, list, positions: orderPositions(list) })));
    const summaries = kept(async () => source.wordSummaries());
    return {
        summaries,
        /** The romaji two or more words share (lib/romaji.ts): a romaji page each, and a word page's link to its own. */
        romaji: kept(async () => romajiGroups(await frequencyIndex(), await summaries())),
        grammarSummaries: kept(async () => source.grammarSummaries()),
        kanjiList,
        kanjiByCharacter: kept(async (): Promise<ReadonlyMap<string, Kanji>> => new Map((await kanjiList()).map(kanji => [kanji.character, kanji]))),
        kanjiVocabIndex: kept(async () => source.kanjiVocabIndex()),
        frequencyIndex,
        /** Each word's frequency rank: what orders a keigo table's cells, whose embedded forms carry none. */
        keigoRanks: kept(async () => frequencyRanks(await frequencyIndex())),
        kanjiOrderLists,
        positionedOrders,
        /** Each order's words by step (kanjiStepIndex: the rule the app's kanji-driven order follows), by order id. */
        orderSteps: kept(async () => {
            const frequency = await frequencyIndex();
            return new Map((await kanjiOrderLists()).map(({ order, list }) => {
                const unlocked = kanjiStepIndex(frequency, list);
                return [order.id, { order, list, unlocked }];
            }));
        }),
        audioIndex: kept(async () => source.audioIndex()),
        grammarIndexes: kept(async () => {
            const [teachingOrder, variantGroups, conjugationIndex] = await Promise.all([
                source.grammarTeachingOrder(), source.grammarVariantGroups(), source.grammarConjugations(),
            ]);
            return { teachingOrder, variantGroups, conjugationIndex, chapterLocatorIndex: buildChapterLocatorIndex(teachingOrder) };
        }),
    };
}

type EntityIndexes = ReturnType<typeof entityIndexesOf>;

/** The pages rendered on request: a word, a kanji, a grammar point. */
export type EntityPages = ReturnType<typeof entityPagesOf>;

/**
 * The entity pages over one source. Whether an entity exists, and what a page lists of other
 * entries, come from the summary indexes (every word, every grammar point), never from reading
 * every file: a page rendered on request reads its own entity's files and those indexes only.
 */
export function entityPagesOf(source: EntityData, locale: ServedLocale, indexes: EntityIndexes = entityIndexesOf(source)) {
    const { summaries, grammarSummaries, kanjiByCharacter, kanjiVocabIndex, positionedOrders, grammarIndexes, audioIndex, romaji, keigoRanks } = indexes;

    /** The voice of a page whose items are `items`: none when no item has a clip (PageVoice). */
    async function voiceOf(items: readonly { audio?: AudioRef }[]): Promise<PageVoice> {
        if (!items.some(item => item.audio)) return null;
        const index = await audioIndex();
        // A dataset lists a clip only with its index (docs/ARCHITECTURE.md, Audio): a clip without one is a broken dataset.
        if (index === null) throw new Error('[pages] an item lists a clip, but the dataset has no index/audio.json');
        return { extension: index.extension, credit: index.credit, termsUrl: index.termsUrl };
    }
    const { urls, meta, documentOf } = writtenIn(locale);

    const text = localeTextOf(source, locale);

    /** The page's text in the locale's language, or null for English: a word without any has no page in it. */
    async function wordTextOf(id: string): Promise<{ text: LocaleText; word: WordText } | null> {
        if (text === null) return null;
        const word = await text.wordText(id);
        if (word === null) throw new PageNotFound(`no ${locale} text shown for word ${id}`);
        return { text, word };
    }

    /** Whether the locale has a page for a word: every word in English, one with text shown in it in another. */
    async function servesWord(id: string): Promise<boolean> {
        if (!(await summaries()).has(id)) return false;
        return text === null || (await text.wordText(id)) !== null;
    }

    /**
     * An English page's romaji (#278): the reading in Hepburn, and the romaji page its word is on
     * with the other words there. A page in another language has none (its readers search in their
     * own script, not in romaji).
     */
    async function romajiOfWord(id: string, reading: string, summaryById: ReadonlyMap<string, VocabSummary>): Promise<VocabPageProps['romaji']> {
        if (text !== null) return undefined;
        const { byRomaji, groupOf } = await romaji();
        const key = groupOf.get(id);
        const others = key === undefined ? [] : resolveSummaries((byRomaji.get(key) ?? []).filter(other => other !== id), summaryById);
        return { reading: romajiOf(reading), shared: key === undefined ? null : { romaji: key, others } };
    }

    async function vocabPage(id: string): Promise<Rendered<VocabPageProps>> {
        const summaryById = await summaries();
        if (!summaryById.has(id)) throw new PageNotFound(`no word ${id}`);
        const localized = await wordTextOf(id);
        const [vocab, allSentences, translations, byCharacter, orders] = await Promise.all([
            source.vocab(id), source.sentencesFor(id), localized?.text.sentenceTranslations(id), localized ? kanjiByCharacter() : null, positionedOrders(),
        ]);
        const vocabMeta = meta.vocab(vocab, localized?.word);
        const sentences = orderSentences(allSentences ?? [], id, headwordOf(vocab));
        const components = resolveSummaries(vocab.components ?? [], summaryById);
        const parents = resolveSummaries(vocab.parents ?? [], summaryById);
        const sentenceWords = [...new Set(sentences.flatMap(sentence => Object.keys(sentence.matches ?? {})))];
        // A page in another language links only the words with a page in it (lib/localeLinks.ts):
        // its lists leave the others out, its sentences show them unlinked.
        const synonymIds = synonymEntriesOf(vocab).map(synonym => synonym.vocabId).filter(other => summaryById.has(other));
        const keigoTable = keigoTableOf(vocab, await keigoRanks());
        const keigoIds = keigoWordIds(vocab, keigoTable);
        const lookalikeIds = (vocab.lookalikes ?? []).map(entry => entry.id).filter(other => summaryById.has(other));
        const inLocale = localized ? new Set(await localized.text.withPages([...new Set([...components, ...parents].map(word => word.id).concat(sentenceWords.filter(other => summaryById.has(other)), synonymIds, keigoIds.filter(other => summaryById.has(other)), lookalikeIds))])) : null;
        const linkable = (words: VocabSummary[]) => (inLocale ? words.filter(word => inLocale.has(word.id)) : words);
        const voice = await voiceOf([vocab, ...sentences]);
        const wordRomaji = await romajiOfWord(id, vocab.reading.primary, summaryById);
        // Every look-alike is listed, a word the page cannot link unlinked (its gloss English's).
        const lookalikes = wordLookalikes(vocab, summaryById, other => (inLocale ? inLocale.has(other) : summaryById.has(other)));
        const lookalikeRows = await inLanguageOf(lookalikes.map(lookalike => lookalike.row), text);
        return {
            props: {
                vocab,
                orderStep: withLength(wordOrderStep({ containedKanji: vocab.writtenForm.containedKanji, usuallyKana: vocab.usuallyKana }, orders), orders),
                components: await inLanguageOf(linkable(components), text),
                parents: await inLanguageOf(linkable(parents), text),
                sentences,
                synonyms: wordSynonyms(vocab, other => (inLocale ? inLocale.has(other) : summaryById.has(other))),
                lookalikes: lookalikes.map((lookalike, index) => ({ ...lookalike, row: lookalikeRows[index] })),
                voice,
                // English's props stay as they were: only a page in another language carries its text.
                ...(localized && translations && inLocale ? {
                    text: localized.word,
                    translations: sentenceTranslationsOf(sentences, translations, localized.text.language),
                    withoutPage: {
                        words: sentenceWords.filter(other => !inLocale.has(other)),
                        kanji: vocab.writtenForm.containedKanji.filter(character => !byCharacter?.has(character)),
                    },
                } : {}),
                ...(wordRomaji ? { romaji: wordRomaji } : {}),
                // Only on a word with keigo, so every other page's props stay as they were.
                ...(keigoTable || keigoIds.length > 0 ? { keigo: { table: keigoTable, unlinked: keigoIds.filter(other => !(inLocale ? inLocale.has(other) : summaryById.has(other))) } } : {}),
            },
            document: documentOf(urls.vocabPath(id), vocabMeta, {
                key: { type: 'vocab', id },
                style: 'vocab',
                script: 'detailTabs',
                player: voice !== null,
                structuredData: {
                    '@context': 'https://schema.org',
                    '@type': 'DefinedTerm',
                    name: headwordOf(vocab),
                    // The romaji a learner searches it by, on an English page (#278).
                    ...(wordRomaji ? { alternateName: wordRomaji.reading } : {}),
                    description: vocabMeta.description,
                },
            }),
        };
    }

    const englishOnly = pagesInEnglishOnly(locale);

    async function kanjiPage(character: string): Promise<Rendered<KanjiPageProps>> {
        const [byCharacter, kanjiVocab, summaryById, orders] = await Promise.all([
            kanjiByCharacter(), kanjiVocabIndex(), summaries(), positionedOrders(),
        ]);
        const kanji = byCharacter.get(character);
        if (kanji === undefined) throw new PageNotFound(`no kanji ${character}`);
        // Every word, most frequent first (the index's order); the page collapses all but the first.
        const words = resolveSummaries(kanjiVocab[kanji.character] ?? [], summaryById);
        return {
            props: {
                kanji,
                words,
                lookalikes: kanjiLookalikes(kanji, byCharacter),
                kanjiWithPages: new Set(byCharacter.keys()),
                // A kanji page links each book position to its range page, which needs the order's length.
                orderLengths: new Map(orders.map(({ order, list: orderList }) => [order.id, orderList.length])),
            },
            document: documentOf(urls.kanjiPath(kanji.character), meta.kanji(kanji, words.length), { style: 'kanji', script: 'detailTabs' }),
        };
    }

    async function grammarPage(id: string): Promise<Rendered<GrammarPageProps>> {
        const summaryById = await grammarSummaries();
        if (!summaryById.has(id)) throw new PageNotFound(`no grammar point ${id}`);
        const [point, { chapterLocatorIndex, variantGroups, conjugationIndex }, minedExamples] = await Promise.all([
            source.grammarPoint(id), grammarIndexes(), source.grammarMinedExamples(id),
        ]);
        const minedExamplesPool = minedExamples ?? [];
        const shownMined = minedExamplesPool.slice(0, MAX_MINED_EXAMPLES);
        const voice = await voiceOf([...point.examples, ...shownMined]);
        return {
            props: {
                point,
                related: (point.family?.relatedPoints ?? [])
                    .map(relatedId => summaryById.get(relatedId))
                    .filter((other): other is GrammarSummary => other !== undefined),
                chapterLocator: chapterLocatorIndex.get(id) ?? null,
                variants: buildVariantSiblings(point, variantGroups, summaryById),
                conjugation: conjugationIndex[id] ?? null,
                minedExamples: shownMined,
                minedExamplesTotalCount: minedExamplesPool.length,
                voice,
            },
            document: documentOf(urls.grammarPath(id), meta.grammar(point), {
                style: 'grammar',
                script: 'detailTabs',
                player: voice !== null,
                structuredData: {
                    '@context': 'https://schema.org',
                    '@type': 'DefinedTerm',
                    name: point.title,
                    description: point.shortExplanation,
                    inDefinedTermSet: 'Japanese grammar',
                },
            }),
        };
    }

    return { vocabPage, servesWord, kanjiPage: englishOnly(kanjiPage), grammarPage: englishOnly(grammarPage) };
}

/** Every page the site has in one locale, over one source of the whole dataset (read in its language). */
export type Pages = ReturnType<typeof pagesOf>;

export function pagesOf(source: DictionaryData, locale: ServedLocale) {
    const { urls, messages, meta, documentOf } = writtenIn(locale);
    const text = localeTextOf(source, locale);
    const englishOnly = pagesInEnglishOnly(locale);

    // -------------------------------------------------------------------------- shared indexes

    const indexes = entityIndexesOf(source);
    const { summaries, kanjiList, kanjiVocabIndex, kanjiOrderLists, frequencyIndex, orderSteps, grammarIndexes, romaji } = indexes;
    const entityPages = entityPagesOf(source, locale, indexes);
    const vocabIds = kept(async () => source.vocabIds());
    const knownVocabIds = kept(async (): Promise<ReadonlySet<string>> => new Set(await vocabIds()));
    const contrasts = kept(async () => source.grammarContrasts());

    /** Every point by id, loaded in full (766 small files): the list pages show what each says. */
    const grammarPoints = kept(async () => {
        const points = new Map<string, GrammarPoint>();
        for (const id of await source.grammarIds()) points.set(id, await source.grammarPoint(id));
        return points;
    });

    /** Every point grouped by level, in the order the curriculum teaches it. */
    const pointsInOrder = kept(async () => inTeachingOrder([...(await grammarPoints()).values()], (await grammarIndexes()).teachingOrder.order));
    const familyPages = kept(async () => buildFamilyPages([...(await grammarPoints()).values()], await contrasts()));
    const chapterRows = kept(async () => buildChapterIndexRows((await grammarIndexes()).teachingOrder, await grammarPoints()));

    /** Each JLPT level's points in teaching order, under their chapters (#293), N5 first; a level with none left out. */
    const grammarLevels = kept(async () => {
        const byLevel = levelPointsInOrder((await grammarIndexes()).teachingOrder, await grammarPoints());
        return JLPT_LEVELS.map(level => ({ level, points: byLevel.get(level) ?? [] })).filter(group => group.points.length > 0);
    });

    /** Each JLPT level's kanji, the most common first (#294: the JLPT kanji order), N5 first; a level with none left out. */
    const kanjiLevels = kept(async () => {
        const [list, orders] = await Promise.all([kanjiList(), kanjiOrderLists()]);
        const byLevel = kanjiByLevel(list, orders.find(({ order }) => order.id === 'jlpt')?.list ?? []);
        return JLPT_LEVELS.map(level => ({ level, kanji: byLevel.get(level) ?? [] })).filter(group => group.kanji.length > 0);
    });

    /** Every word with a page in the locale, in its order: every word in English, those with text shown in another. */
    const localeWordIds = kept(async () => (text === null ? vocabIds() : text.wordIds()));
    const inLocale = kept(async (): Promise<ReadonlySet<string> | null> => (text === null ? null : new Set(await localeWordIds())));

    /** Each JLPT level's words with a page in the locale, frequency-ordered; a level with none is left out. */
    const jlptLevelWords = kept(async () => {
        const [index, summaryById, served] = await Promise.all([source.vocabJlptIndex(), summaries(), inLocale()]);
        return JLPT_LEVELS.map(level => ({
            level,
            // The index carries only {id, containedKanji}; an id with no summary is dropped rather than rendered blank.
            words: resolveSummaries((index[level] ?? []).map(entry => entry.id).filter(id => served === null || served.has(id)), summaryById),
        })).filter(group => group.words.length > 0);
    });

    /**
     * Each most common words list's words with a page in the locale (#297, lib/frequencyLists.ts),
     * most frequent first; a list with none is left out. A word's rank is the one its page's How
     * common shows (wordFrequencyRank), so the two agree. The frequency index is in that rank's
     * order, so the words past the last list are never read. That order is the dataset's sort (its
     * own copy of the formula), so a word out of it is refused: stopping early would silently drop
     * every word ranked after it.
     */
    const frequencyTierWords = kept(async () => {
        const [index, summaryById, served] = await Promise.all([frequencyIndex(), summaries(), inLocale()]);
        const lastRank = FREQUENCY_TIERS[FREQUENCY_TIERS.length - 1];
        const ranked: RankedWord[] = [];
        let previous: RankedWord | null = null;
        for (const { id } of index) {
            const rank = wordFrequencyRank(await source.vocab(id));
            if (previous !== null && rank < previous.rank) {
                throw new Error(`frequency index out of rank order: word ${id} (rank ${rank}) comes after word ${previous.id} (rank ${previous.rank})`);
            }
            previous = { id, rank };
            if (rank > lastRank) break;
            if (served === null || served.has(id)) ranked.push({ id, rank });
        }
        return wordsByTier(ranked).map(({ tier, ids }) => ({ tier, words: resolveSummaries(ids, summaryById) })).filter(group => group.words.length > 0);
    });
    const tierCounts = async () => (await frequencyTierWords()).map(({ tier, words }) => ({ ...tier, count: words.length }));

    /** One order's ranges of steps, by kanjiStepIndex: the rule the app's kanji-driven order follows. */
    const orderRanges = kept(async () => new Map([...(await orderSteps()).values()].map(({ order, list, unlocked }) => [order.id, { order, list, ranges: kanjiRanges(list, unlocked) }])));

    /** Each order's recommended deck (#321), built on first use: a few seconds an order, so only for the orders a build asks. */
    const orderDeck = keptBy(async (orderId: string): Promise<DeckStep[]> => {
        const found = (await kanjiOrderLists()).find(({ order }) => order.id === orderId);
        if (found === undefined) throw new PageNotFound(`no kanji order ${orderId}`);
        return recommendedDeck(await frequencyIndex(), found.list);
    });

    /** Every example sentence across the locale's words, for the home page's count. */
    const sentenceCount = kept(async () => {
        let count = 0;
        for (const id of await localeWordIds()) count += (await source.sentencesFor(id))?.length ?? 0;
        return count;
    });

    function orderBySlug(slug: string): KanjiOrder {
        const order = KANJI_ORDERS.find(candidate => kanjiOrderSlug(candidate.id) === slug);
        if (order === undefined) throw new PageNotFound(`no kanji order ${slug}`);
        return order;
    }

    async function rangesOf(orderId: KanjiOrderId): Promise<{ order: KanjiOrder; list: KanjiOrderList; ranges: KanjiRange[] }> {
        const found = (await orderRanges()).get(orderId);
        if (found === undefined) throw new PageNotFound(`no kanji order ${orderId}`);
        return found;
    }

    const wordCountOf = (ranges: readonly KanjiRange[]) => ranges.reduce((sum, range) => sum + range.wordCount, 0);

    // -------------------------------------------------------------------------- grammar lists

    async function grammarIndexPage(): Promise<Rendered<GrammarIndexPageProps>> {
        const points = await grammarPoints();
        // The filter (client/grammarFilter.ts) works over these rows.
        return {
            props: { groups: groupByLevel((await pointsInOrder()).map(grammarSummaryOf)), total: points.size },
            document: documentOf(urls.grammarIndexPath(), meta.grammarIndex(points.size), { style: 'grammarIndex', script: 'grammarFilter' }),
        };
    }

    /**
     * One page of a JLPT level's grammar list (#293): its points in the order they are taught, under
     * the chapter that teaches each, every row with one example sentence, so the list is an order
     * to study them in as well as a reference.
     */
    async function grammarJlptPage(level: number, page: number): Promise<Rendered<GrammarJlptPageProps>> {
        const levels = await grammarLevels();
        const points = levels.find(group => group.level === level)?.points;
        const pages = points ? paginate(points, GRAMMAR_JLPT_PAGE_SIZE) : [];
        const pagePoints = pages[page - 1] as typeof pages[number] | undefined;
        if (points === undefined || pagePoints === undefined) throw new PageNotFound(`no grammar page ${page} of N${level}`);
        const firstIndex = (page - 1) * GRAMMAR_JLPT_PAGE_SIZE;
        const entries = await Promise.all(pagePoints.map(async ({ point, chapter }) => {
            // The corpus is read only for a point with no curated example (a conjugation form).
            const example = levelExampleOf(point, point.examples.length > 0 ? null : await source.grammarMinedExamples(point.id));
            const item: GrammarExampleRow = { ...grammarSummaryOf(point), ...(example ? { example } : {}) };
            return { chapter, item };
        }));
        const groups = groupByChapter(entries, points[firstIndex - 1]?.chapter ?? null);
        return {
            props: {
                level,
                groups,
                total: points.length,
                page,
                pageCount: pages.length,
                first: firstIndex + 1,
                last: firstIndex + pagePoints.length,
                allLevels: levels.map(group => group.level),
            },
            document: documentOf(urls.grammarJlptPath(level, page), meta.grammarJlpt(level, points.length, page), { style: 'grammarJlpt' }),
        };
    }

    async function grammarFamiliesIndexPage(): Promise<Rendered<GrammarFamiliesIndexPageProps>> {
        const families = await familyPages();
        return { props: { families }, document: documentOf(urls.grammarFamiliesIndexPath(), meta.grammarFamiliesIndex(families.length), { style: 'grammarFamily' }) };
    }

    /** One near-synonym family, comparing its members: an "X vs Y grammar" page no single point's can be. */
    async function grammarFamilyPage(id: string): Promise<Rendered<GrammarFamilyPageProps>> {
        const family = (await familyPages()).find(candidate => candidate.id === id);
        if (family === undefined) throw new PageNotFound(`no grammar family ${id}`);
        return { props: { family }, document: documentOf(urls.grammarFamilyPath(family.id), meta.grammarFamily(family.name, family.members.length), { style: 'grammarFamily' }) };
    }

    async function grammarChaptersIndexPage(): Promise<Rendered<GrammarChaptersIndexPageProps>> {
        const rows = await chapterRows();
        const { teachingOrder } = await grammarIndexes();
        return {
            props: { groups: groupByLevel(rows), chapterCount: rows.length },
            document: documentOf(urls.grammarChaptersIndexPath(), meta.grammarChaptersIndex(rows.length, teachingOrder.order.length), { style: 'grammarChapters' }),
        };
    }

    /** The authored teaching order as a browsable curriculum: "what order will I meet these in". */
    async function grammarChapterPage(id: string): Promise<Rendered<GrammarChapterPageProps>> {
        const rows = await chapterRows();
        const index = rows.findIndex(row => row.id === id);
        if (index < 0) throw new PageNotFound(`no grammar chapter ${id}`);
        const { teachingOrder } = await grammarIndexes();
        const previous = rows[index - 1] ?? null;
        const next = rows[index + 1] ?? null;
        return {
            props: {
                chapter: rows[index],
                totalChapters: rows.length,
                previous: previous ? { id: previous.id, title: previous.title } : null,
                next: next ? { id: next.id, title: next.title } : null,
            },
            document: documentOf(urls.grammarChapterPath(id), meta.grammarChapter(teachingOrder.chapters[index]), { style: 'grammarChapters' }),
        };
    }

    /** The inflection points as one table per word type: a landing page for "Japanese potential form". */
    async function grammarConjugationsIndexPage(): Promise<Rendered<GrammarConjugationsIndexPageProps>> {
        const { conjugationIndex } = await grammarIndexes();
        const formCount = Object.keys(conjugationIndex).length;
        return {
            props: { tables: conjugationTables(conjugationIndex, await grammarPoints()), formCount },
            document: documentOf(
                urls.grammarConjugationsIndexPath(),
                meta.grammarConjugationsIndex(new Set(Object.values(conjugationIndex).map(entry => entry.form)).size, formCount),
                { style: 'grammarConjugations' },
            ),
        };
    }

    // -------------------------------------------------------------------------- kanji lists

    async function kanjiIndexPage(): Promise<Rendered<KanjiIndexPageProps>> {
        const list = await kanjiList();
        const groups: { level: number | null; kanji: Kanji[] }[] = [
            ...JLPT_LEVELS.map(level => ({ level, kanji: list.filter(kanji => kanji.steps.jlpt === level) })),
            { level: null, kanji: list.filter(kanji => kanji.steps.jlpt === undefined) },
        ].filter(group => group.kanji.length > 0);
        return { props: { groups }, document: documentOf(urls.kanjiIndexPath(), meta.kanjiIndex(list.length), { style: 'kanjiIndex' }) };
    }

    /**
     * One page of a JLPT level's kanji list (#294): its kanji the most common first, each with its
     * meanings, readings, two of its most common words and its step in KKLC and RTK, linked to the
     * range page that shows the words that step unlocks.
     */
    async function kanjiJlptPage(level: number, page: number): Promise<Rendered<KanjiJlptPageProps>> {
        const [levels, kanjiVocab, summaryById, orders] = await Promise.all([kanjiLevels(), kanjiVocabIndex(), summaries(), kanjiOrderLists()]);
        const kanji = levels.find(group => group.level === level)?.kanji;
        const pages = kanji ? paginate(kanji, KANJI_JLPT_PAGE_SIZE) : [];
        const pageKanji = pages[page - 1] as typeof pages[number] | undefined;
        if (kanji === undefined || pageKanji === undefined) throw new PageNotFound(`no kanji page ${page} of N${level}`);
        const orderLengths = new Map(orders.map(({ order, list }) => [order.id, list.length]));
        const firstIndex = (page - 1) * KANJI_JLPT_PAGE_SIZE;
        return {
            props: {
                level,
                rows: pageKanji.map(entry => kanjiLevelRow(entry, kanjiVocab[entry.character] ?? [], summaryById, orderLengths)),
                total: kanji.length,
                page,
                pageCount: pages.length,
                first: firstIndex + 1,
                last: firstIndex + pageKanji.length,
                allLevels: levels.map(group => group.level),
            },
            document: documentOf(urls.kanjiJlptPath(level, page), meta.kanjiJlpt(level, kanji.length, page), { style: 'kanjiJlpt' }),
        };
    }

    async function kanjiOrdersPage(): Promise<Rendered<KanjiOrdersPageProps>> {
        const orders = [...(await orderRanges()).values()].map(({ order, list, ranges }) => ({ order, kanjiCount: list.length, wordCount: wordCountOf(ranges) }));
        return { props: { orders }, document: documentOf(urls.kanjiOrdersPath(), meta.kanjiOrders(KANJI_ORDERS)) };
    }

    /** One learning order: the words each step unlocks, in ranges of steps. */
    async function kanjiOrderPage(slug: string): Promise<Rendered<KanjiOrderPageProps>> {
        const { order, list, ranges } = await rangesOf(orderBySlug(slug).id);
        const wordCount = wordCountOf(ranges);
        return {
            props: { order, ranges, kanjiCount: list.length, wordCount, deckWordCount: deckSize(await orderDeck(order.id)) },
            document: documentOf(urls.kanjiOrderPath(order.id), meta.kanjiOrder(order, list.length, wordCount), { style: 'kanjiOrders' }),
        };
    }

    async function kanjiRangePage(slug: string, rangeSlug: string): Promise<Rendered<KanjiRangePageProps>> {
        const { order, ranges } = await rangesOf(orderBySlug(slug).id);
        const range = ranges.find(candidate => kanjiRangeSlug(candidate) === rangeSlug);
        if (range === undefined) throw new PageNotFound(`no range ${rangeSlug} in ${slug}`);
        const summaryById = await summaries();
        return {
            props: {
                order,
                range: { first: range.first, last: range.last },
                steps: range.steps.map(({ step, character, wordIds }) => ({
                    step,
                    character,
                    words: resolveSummaries(wordIds.slice(0, WORDS_PER_KANJI), summaryById),
                    total: wordIds.length,
                })),
                wordCount: range.wordCount,
                deckWordCount: deckSize(deckRange(await orderDeck(order.id), range)),
                ranges: ranges.map(({ first, last }) => ({ first, last })),
            },
            document: documentOf(urls.kanjiRangePath(order.id, range), meta.kanjiRange(order, range, range.wordCount), { style: 'kanjiOrders' }),
        };
    }

    // -------------------------------------------------------------------------- vocabulary lists, home, search

    /** One page of a JLPT level's words: split so no list is too heavy for a phone (N1 is ~2,800 words). */
    async function vocabJlptPage(level: number, page: number): Promise<Rendered<VocabJlptPageProps>> {
        const levels = await jlptLevelWords();
        const words = levels.find(group => group.level === level)?.words;
        const pages = words ? paginate(words, JLPT_PAGE_SIZE) : [];
        const pageWords = pages[page - 1] as VocabSummary[] | undefined;
        if (words === undefined || pageWords === undefined) throw new PageNotFound(`no page ${page} of N${level}`);
        return {
            props: {
                level,
                words: await inLanguageOf(pageWords, text),
                total: words.length,
                page,
                pageCount: pages.length,
                firstRank: (page - 1) * JLPT_PAGE_SIZE + 1,
                allLevels: levels.map(group => group.level),
            },
            document: documentOf(urls.vocabJlptPath(level, page), meta.vocabJlpt(level, words.length, page), { key: { type: 'vocabJlpt', level, page } }),
        };
    }

    /** The most common words lists' hub (#297): each list, and where the ranking comes from. */
    async function vocabCommonPage(): Promise<Rendered<VocabCommonPageProps>> {
        const tiers = await tierCounts();
        return {
            props: { tiers },
            document: documentOf(urls.vocabCommonPath(), meta.vocabCommon(tiers.map(tier => tier.top)), { key: { type: 'vocabCommon' } }),
        };
    }

    /** One page of a most common words list (#297): the words ranked within its tier, most frequent first. */
    async function vocabFrequencyPage(top: number, page: number): Promise<Rendered<VocabFrequencyPageProps>> {
        const tiers = await frequencyTierWords();
        const found = tiers.find(group => group.tier.top === top);
        const pages = found ? paginate(found.words, FREQUENCY_PAGE_SIZE) : [];
        const pageWords = pages[page - 1] as VocabSummary[] | undefined;
        if (found === undefined || pageWords === undefined) throw new PageNotFound(`no page ${page} of the top ${top} words`);
        const { tier, words } = found;
        return {
            props: {
                tier,
                words: await inLanguageOf(pageWords, text),
                total: words.length,
                page,
                pageCount: pages.length,
                firstRow: (page - 1) * FREQUENCY_PAGE_SIZE + 1,
                allTiers: tiers.map(group => group.tier),
            },
            document: documentOf(urls.vocabFrequencyPath(top, page), meta.vocabFrequency(tier.first, tier.top, words.length, page), { key: { type: 'vocabFrequency', top, page } }),
        };
    }

    async function vocabIndexPage(): Promise<Rendered<VocabIndexPageProps>> {
        const totalCount = (await localeWordIds()).length;
        return {
            props: { levels: (await jlptLevelWords()).map(({ level, words }) => ({ level, count: words.length })), tiers: await tierCounts(), totalCount },
            document: documentOf(urls.vocabIndexPath(), meta.vocabIndex(totalCount), { key: { type: 'vocabIndex' } }),
        };
    }

    /**
     * The words one romaji is shared by (#278, lib/romaji.ts): a learner who typed "hashi" and does
     * not yet know which word they mean. Most frequent first, each with what tells it apart: its
     * meaning, its level, how common it is, its pitch accent.
     */
    async function romajiPage(key: string): Promise<Rendered<RomajiPageProps>> {
        const ids = (await romaji()).byRomaji.get(key);
        if (ids === undefined) throw new PageNotFound(`no romaji page for ${key}`);
        const words = await Promise.all(ids.map(async id => {
            const vocab = await source.vocab(id);
            const pitch = primaryPitchAccent(vocab);
            return {
                summary: vocabSummaryFrom(vocab),
                ...(vocab.jlptLevel ? { jlpt: vocab.jlptLevel } : {}),
                rank: wordFrequencyRank(vocab),
                ...(pitch ? { pitch } : {}),
            };
        }));
        return {
            props: { romaji: key, words },
            document: documentOf(urls.romajiPath(key), meta.romaji(key, words.map(word => word.summary)), { style: 'vocab' }),
        };
    }

    /** No props: the results are found in the browser (client/search.ts). */
    function searchPage(): Rendered<Record<string, never>> {
        return { props: {}, document: documentOf(urls.searchPath(), meta.search(), { noindex: true }) };
    }

    async function homePage(): Promise<Rendered<HomePageProps>> {
        const levels = await jlptLevelWords();
        return {
            props: {
                vocabCount: (await localeWordIds()).length,
                kanjiCount: (await kanjiList()).length,
                grammarCount: (await grammarPoints()).size,
                sentenceCount: await sentenceCount(),
                // The most frequent N5 words: the index is frequency-ordered, so the head of the
                // easiest level is the closest thing the dataset has to "words a visitor will know".
                featured: await inLanguageOf((levels.find(group => group.level === 5)?.words ?? []).slice(0, FEATURED_WORDS), text),
            },
            document: documentOf(urls.homePath(), meta.home(), {
                key: { type: 'home' },
                style: 'home',
                // The site's name, which no title carries (#349), in the page's language and the others'.
                // It names the site for engines that read it on a subfolder: Google takes a site name
                // only from a domain's root, so on gokan-srs.com/dictionary/ it keeps the root's.
                structuredData: {
                    '@context': 'https://schema.org',
                    '@type': 'WebSite',
                    name: messages.siteName,
                    alternateName: SERVED_LOCALES.filter(other => other !== locale).map(other => messagesFor(other).siteName),
                    url: absoluteUrl(urls.homePath()),
                },
            }),
        };
    }

    /**
     * The locale's search index, in two files: every word in frequency order (a row's position is
     * its rank), every kanji and point. Another locale's holds only the words with a page in it,
     * each with its gloss in its language (LocaleText.searchGloss), and every kanji and point, in
     * English (the dataset has no kanji meaning or grammar text in another language yet), linked
     * at their English pages (linkUrls) as the locale has none of its own (#170, #264).
     */
    const searchIndex = kept(async (): Promise<{ core: SearchIndexFile; full: SearchIndexFile }> => {
        const known = text === null ? await knownVocabIds() : new Set(await localeWordIds());
        const wordRows: SearchWordRow[] = [];
        for (const { id } of await frequencyIndex()) {
            if (!known.has(id)) continue;
            const row = searchWordRow(await source.vocab(id));
            if (text === null) {
                wordRows.push(row);
                continue;
            }
            const gloss = await text.searchGloss(id);
            if (gloss === null) throw new Error(`[pages] ${id} has a ${locale} page but no gloss in its search index.`);
            wordRows.push([row[0], row[1], row[2], gloss, row[4], row[5]]);
        }
        return splitSearchIndex(wordRows, (await kanjiList()).map(searchKanjiRow), (await pointsInOrder()).map(searchGrammarRow));
    });

    // -------------------------------------------------------------------------- downloads (#295)

    /**
     * A word as every file lists it, kept per word (a word is on its level's list, its tier's, and
     * every order's and range's): its headword, reading, summary gloss and level, its first example
     * sentence in its page's order with its translation, all in the locale's language, and what
     * decides the step of an order that unlocks it. A file on a page in another language lists only
     * words with text in it, so a gloss in it is always found.
     */
    const wordFacts = keptBy(async id => {
        const [vocab, sentences] = await Promise.all([source.vocab(id), source.sentencesFor(id)]);
        const example = orderSentences(sentences ?? [], id, headwordOf(vocab)).at(0);
        const localized = text === null ? null : await text.wordText(id);
        const translations = text !== null && example ? sentenceTranslationsOf([example], await text.sentenceTranslations(id), text.language) : {};
        const translation = example ? (text === null ? example.en.at(0)?.text : translations[example.id]?.text) : undefined;
        const row: WordDownloadRow = {
            headword: headwordOf(vocab),
            reading: vocab.reading.primary,
            meaning: (localized ? wordTextSummary(localized) : '') || summaryGloss(vocab.senses),
            ...(vocab.usuallyKana ? { kanjiSpelling: secondaryForm(vocab) } : {}),
            ...(vocab.jlptLevel ? { jlpt: vocab.jlptLevel } : {}),
            ...(example ? { example: { text: example.original, translation: translation ?? '' } } : {}),
        };
        return { row, unlock: { containedKanji: vocab.writtenForm.containedKanji, usuallyKana: vocab.usuallyKana } };
    });

    const stepLabel = ({ order, step }: OrderStep) => `${order.label} ${step}`;

    /** A list of words' rows, in its order: each with the step of an order that unlocks it, the first order that does (wordOrderStep). */
    async function wordRows(ids: readonly string[]): Promise<WordDownloadRow[]> {
        const orders = await indexes.positionedOrders();
        return Promise.all(ids.map(async id => {
            const { row, unlock } = await wordFacts(id);
            const at = wordOrderStep(unlock, orders);
            return at ? { ...row, step: stepLabel(at) } : row;
        }));
    }

    /** An order's words step by step, as its range pages list them, every word (a page shows the first WORDS_PER_KANJI): each with its step in that order. */
    async function stepRows(order: KanjiOrder, steps: readonly { step: number; wordIds: readonly string[] }[]): Promise<WordDownloadRow[]> {
        return Promise.all(steps.flatMap(({ step, wordIds }) => wordIds.map(async id => ({ ...(await wordFacts(id)).row, step: stepLabel({ order, step }) }))));
    }

    /** A range's list's order and range, by the steps it names: its every word and its part of the deck alike. */
    async function rangeOfList(list: Extract<DownloadList, { type: 'kanjiRange' | 'kanjiRangeDeck' }>) {
        const { order, ranges } = await rangesOf(list.order);
        const range = ranges.find(candidate => candidate.first === list.range.first && candidate.last === list.range.last);
        if (range === undefined) throw new PageNotFound(`no range ${kanjiRangeSlug(list.range)} in ${list.order}`);
        return { order, range };
    }

    /** A list's table and its name (its first page's heading), in the page's order; a list the locale does not have is a PageNotFound. */
    async function downloadTable(list: DownloadList, columns: Messages['download']['columns']): Promise<{ name: string; table: DownloadTable }> {
        switch (list.type) {
            case 'vocabJlpt': {
                const words = (await jlptLevelWords()).find(group => group.level === list.level)?.words;
                if (words === undefined) throw new PageNotFound(`no N${list.level} vocabulary list`);
                return { name: messages.vocabJlpt.heading(list.level, 1), table: wordTable(await wordRows(words.map(word => word.id)), columns) };
            }
            case 'vocabFrequency': {
                const words = (await frequencyTierWords()).find(group => group.tier.top === list.top)?.words;
                if (words === undefined) throw new PageNotFound(`no top ${list.top} words list`);
                return { name: messages.frequencyLists.heading(list.top, 1), table: wordTable(await wordRows(words.map(word => word.id)), columns) };
            }
            case 'kanjiJlpt': {
                const [levels, kanjiVocab, summaryById, orders] = await Promise.all([kanjiLevels(), kanjiVocabIndex(), summaries(), kanjiOrderLists()]);
                const kanji = levels.find(group => group.level === list.level)?.kanji;
                if (kanji === undefined) throw new PageNotFound(`no N${list.level} kanji list`);
                const orderLengths = new Map(orders.map(({ order, list: orderList }) => [order.id, orderList.length]));
                const rows = kanji.map(entry => kanjiLevelRow(entry, kanjiVocab[entry.character] ?? [], summaryById, orderLengths));
                return { name: messages.kanjiJlpt.heading(list.level, 1), table: kanjiTable(rows, columns) };
            }
            case 'grammarJlpt': {
                const points = (await grammarLevels()).find(group => group.level === list.level)?.points;
                if (points === undefined) throw new PageNotFound(`no N${list.level} grammar list`);
                const rows = await Promise.all(points.map(async ({ point }): Promise<GrammarDownloadRow> => {
                    // The example its row on the page shows: the corpus read only for a point with no curated one.
                    const example = levelExampleOf(point, point.examples.length > 0 ? null : await source.grammarMinedExamples(point.id));
                    return { pattern: point.title, meaning: point.shortExplanation, ...(example ? { example: { text: example.jp, translation: example.en } } : {}) };
                }));
                return { name: messages.grammarJlpt.heading(list.level, 1), table: grammarTable(rows, columns) };
            }
            case 'kanjiOrder': {
                const { order, ranges } = await rangesOf(list.order);
                return { name: messages.kanjiOrderHeading(order), table: wordTable(await stepRows(order, ranges.flatMap(range => range.steps)), columns) };
            }
            case 'kanjiRange': {
                const { order, range } = await rangeOfList(list);
                return { name: messages.kanjiRangeHeading(order, range), table: wordTable(await stepRows(order, range.steps), columns) };
            }
            // The recommended deck (#321): each word with the step that put it in the deck.
            case 'kanjiOrderDeck': {
                const { order } = await rangesOf(list.order);
                return { name: messages.download.recommendedName(order), table: wordTable(await stepRows(order, await orderDeck(order.id)), columns) };
            }
            case 'kanjiRangeDeck': {
                const { order, range } = await rangeOfList(list);
                return { name: messages.download.recommendedRangeName(order, range), table: wordTable(await stepRows(order, deckRange(await orderDeck(order.id), range)), columns) };
            }
        }
    }

    /** The deck Anki files a list's notes in: its own name, but a range of the recommended deck fills the order's deck (ankiListOf). */
    function deckNameOf(list: DownloadList, name: string): string {
        const ankiList = ankiListOf(list);
        return ankiList.type === 'kanjiOrderDeck' ? messages.download.recommendedName(kanjiOrder(ankiList.order)) : name;
    }

    /**
     * A list's download (#295): every entry of the list in its page's order, whatever page links it,
     * as lib/listDownload.ts writes it, credited to the list's page. `file` is the name it is asked
     * by, which must be the list's own. A list is downloadable in a locale exactly when its page is.
     */
    async function listDownload(list: DownloadList, file: string): Promise<string> {
        if (file !== listDownloadFileName(listIdOf(list))) throw new PageNotFound(`no download ${file} for ${listIdOf(list)}`);
        if (text !== null && list.type !== 'vocabJlpt' && list.type !== 'vocabFrequency') throw new PageNotFound(`no ${locale} ${list.type} list yet`);
        const { download } = messages;
        const { name, table } = await downloadTable(list, download.columns);
        return ankiText({ list, deck: download.deck(deckNameOf(list, name)), credit: download.fileCredit(name, absoluteUrl(listPagePath(urls, list))), table, tagsColumn: download.columns.tags });
    }

    /** Of a page's lists, the one a file is named after; the first when none is (listDownload then refuses the name). */
    const listNamed = (file: string, lists: readonly [DownloadList, ...DownloadList[]]): DownloadList => lists.find(list => fileOf(list) === file) ?? lists[0];

    /** A kanji order's list a file is asked by, by its URL's segment: every word, or the recommended deck (#321). */
    function kanjiOrderList(slug: string, file: string): DownloadList {
        const order = orderBySlug(slug).id;
        return listNamed(file, [{ type: 'kanjiOrder', order }, { type: 'kanjiOrderDeck', order }]);
    }

    /** A range's list a file is asked by, by its URL's segments: every word, or its steps of the recommended deck. */
    async function kanjiRangeList(slug: string, rangeSlug: string, file: string): Promise<DownloadList> {
        const { order, ranges } = await rangesOf(orderBySlug(slug).id);
        const range = ranges.find(candidate => kanjiRangeSlug(candidate) === rangeSlug);
        if (range === undefined) throw new PageNotFound(`no range ${rangeSlug} in ${slug}`);
        const steps = { first: range.first, last: range.last };
        return listNamed(file, [{ type: 'kanjiRange', order: order.id, range: steps }, { type: 'kanjiRangeDeck', order: order.id, range: steps }]);
    }

    /** A download's route parameter: its file's name. */
    const fileOf = (list: DownloadList) => listDownloadFileName(listIdOf(list));

    // -------------------------------------------------------------------------- the catalog

    /** Every value of each route's parameters: the prerender entries. */
    const everyPageEntries = {
        home: () => Promise.resolve([{}]),
        vocabIndex: () => Promise.resolve([{}]),
        search: () => Promise.resolve([{}]),
        vocab: async () => (await vocabIds()).map(id => ({ id })),
        kanji: async () => (await kanjiList()).map(kanji => ({ character: kanji.character })),
        grammar: async () => [...(await grammarPoints()).keys()].map(id => ({ id })),
        grammarFamily: async () => (await familyPages()).map(family => ({ id: family.id })),
        grammarChapter: async () => (await chapterRows()).map(chapter => ({ id: chapter.id })),
        kanjiOrder: async () => [...(await orderRanges()).keys()].map(id => ({ order: kanjiOrderSlug(id) })),
        kanjiRange: async () => [...(await orderRanges()).values()].flatMap(({ order, ranges }) => ranges.map(range => ({ order: kanjiOrderSlug(order.id), range: kanjiRangeSlug(range) }))),
        kanjiJlpt: async () => (await kanjiLevels()).map(({ level }) => ({ level: String(level) })),
        kanjiJlptPage: async () => (await kanjiLevels()).flatMap(({ level, kanji }) => paginate(kanji, KANJI_JLPT_PAGE_SIZE).slice(1).map((_, index) => ({ level: String(level), page: String(index + 2) }))),
        grammarJlpt: async () => (await grammarLevels()).map(({ level }) => ({ level: String(level) })),
        grammarJlptPage: async () => (await grammarLevels()).flatMap(({ level, points }) => paginate(points, GRAMMAR_JLPT_PAGE_SIZE).slice(1).map((_, index) => ({ level: String(level), page: String(index + 2) }))),
        vocabJlpt: async () => (await jlptLevelWords()).map(({ level }) => ({ level: String(level) })),
        vocabJlptPage: async () => (await jlptLevelWords()).flatMap(({ level, words }) => paginate(words, JLPT_PAGE_SIZE).slice(1).map((_, index) => ({ level: String(level), page: String(index + 2) }))),
        vocabCommon: () => Promise.resolve([{}]),
        vocabFrequency: async () => (await frequencyTierWords()).map(({ tier }) => ({ top: String(tier.top) })),
        vocabFrequencyPage: async () => (await frequencyTierWords()).flatMap(({ tier, words }) => paginate(words, FREQUENCY_PAGE_SIZE).slice(1).map((_, index) => ({ top: String(tier.top), page: String(index + 2) }))),
        romaji: async () => [...(await romaji()).byRomaji.keys()].map(key => ({ romaji: key })),
        // Each list's download (#295), beside its first page: its route's parameters and its file's name.
        vocabJlptDownload: async () => (await jlptLevelWords()).map(({ level }) => ({ level: String(level), file: fileOf({ type: 'vocabJlpt', level }) })),
        vocabFrequencyDownload: async () => (await frequencyTierWords()).map(({ tier }) => ({ top: String(tier.top), file: fileOf({ type: 'vocabFrequency', top: tier.top }) })),
        kanjiJlptDownload: async () => (await kanjiLevels()).map(({ level }) => ({ level: String(level), file: fileOf({ type: 'kanjiJlpt', level }) })),
        grammarJlptDownload: async () => (await grammarLevels()).map(({ level }) => ({ level: String(level), file: fileOf({ type: 'grammarJlpt', level }) })),
        // A kanji order's and each range's two: every word, and the recommended deck (#321).
        kanjiOrderDownload: async () => [...(await orderRanges()).keys()].flatMap(order => [
            { order: kanjiOrderSlug(order), file: fileOf({ type: 'kanjiOrder', order }) },
            { order: kanjiOrderSlug(order), file: fileOf({ type: 'kanjiOrderDeck', order }) },
        ]),
        kanjiRangeDownload: async () => [...(await orderRanges()).values()].flatMap(({ order, ranges }) => ranges.flatMap(range => [
            { order: kanjiOrderSlug(order.id), range: kanjiRangeSlug(range), file: fileOf({ type: 'kanjiRange', order: order.id, range }) },
            { order: kanjiOrderSlug(order.id), range: kanjiRangeSlug(range), file: fileOf({ type: 'kanjiRangeDeck', order: order.id, range }) },
        ])),
    };
    /**
     * Another locale's: its home, its words with text shown in its language (LocaleText.wordIds) and
     * the vocabulary lists of those words; no kanji or grammar page yet.
     */
    const none = () => Promise.resolve([]);
    const pageEntries: typeof everyPageEntries = text === null ? everyPageEntries : {
        ...everyPageEntries,
        vocab: async () => (await localeWordIds()).map(id => ({ id })),
        kanji: none, grammar: none, grammarFamily: none, grammarChapter: none, grammarJlpt: none, grammarJlptPage: none, kanjiJlpt: none, kanjiJlptPage: none, kanjiOrder: none, kanjiRange: none, romaji: none,
        kanjiJlptDownload: none, grammarJlptDownload: none, kanjiOrderDownload: none, kanjiRangeDownload: none,
    };

    /** The JLPT list pages the locale has, by level: its words split in pages. */
    const jlptPageCount = async (level: number) => {
        const words = (await jlptLevelWords()).find(group => group.level === level)?.words;
        return words ? paginate(words, JLPT_PAGE_SIZE).length : 0;
    };

    /** The pages of a most common words list the locale has. */
    const frequencyPageCount = async (top: number) => {
        const words = (await frequencyTierWords()).find(group => group.tier.top === top)?.words;
        return words ? paginate(words, FREQUENCY_PAGE_SIZE).length : 0;
    };

    /**
     * The vocabulary lists' pages, in the sitemap's order, every locale's last: each JLPT list's, the
     * most common words hub and each of its lists' (#297), then the vocabulary index.
     */
    const vocabListPaths = async () => [
        ...(await jlptLevelWords()).flatMap(({ level, words }) => paginate(words, JLPT_PAGE_SIZE).map((_, index) => urls.vocabJlptPath(level, index + 1))),
        urls.vocabCommonPath(),
        ...(await frequencyTierWords()).flatMap(({ tier, words }) => paginate(words, FREQUENCY_PAGE_SIZE).map((_, index) => urls.vocabFrequencyPath(tier.top, index + 1))),
        urls.vocabIndexPath(),
    ];

    /** Whether the locale has a page: its counterpart of a page in another locale (dictionary.ts, alternatesOf). */
    async function servesPage(key: PageKey): Promise<boolean> {
        switch (key.type) {
            case 'home':
            case 'vocabIndex':
                return true;
            case 'vocabJlpt':
                return key.page >= 1 && key.page <= (await jlptPageCount(key.level));
            case 'vocabCommon':
                return true;
            case 'vocabFrequency':
                return key.page >= 1 && key.page <= (await frequencyPageCount(key.top));
            case 'vocab':
                return entityPages.servesWord(key.id);
        }
    }

    /**
     * Every indexed page's path, for the sitemap: the home page first, then each page type in the
     * order the static generator wrote them, kept so a sitemap does not reorder (and re-upload) for
     * a framework change. The search page is noindex, so absent.
     */
    async function sitemapPaths(): Promise<string[]> {
        if (text !== null) {
            return [urls.homePath(), ...(await localeWordIds()).map(id => urls.vocabPath(id)), ...(await vocabListPaths())];
        }
        const [ids, list, points, families, chapters, orders, grammarLevelLists, kanjiLevelLists] = await Promise.all([
            vocabIds(), kanjiList(), grammarPoints(), familyPages(), chapterRows(), orderRanges(), grammarLevels(), kanjiLevels(),
        ]);
        return [
            urls.homePath(),
            ...ids.map(id => urls.vocabPath(id)),
            ...list.map(kanji => urls.kanjiPath(kanji.character)),
            ...[...points.keys()].map(id => urls.grammarPath(id)),
            urls.grammarIndexPath(),
            ...grammarLevelLists.flatMap(({ level, points: levelPoints }) => paginate(levelPoints, GRAMMAR_JLPT_PAGE_SIZE).map((_, index) => urls.grammarJlptPath(level, index + 1))),
            urls.grammarFamiliesIndexPath(),
            ...families.map(family => urls.grammarFamilyPath(family.id)),
            urls.grammarChaptersIndexPath(),
            ...chapters.map(chapter => urls.grammarChapterPath(chapter.id)),
            urls.grammarConjugationsIndexPath(),
            urls.kanjiIndexPath(),
            ...kanjiLevelLists.flatMap(({ level, kanji }) => paginate(kanji, KANJI_JLPT_PAGE_SIZE).map((_, index) => urls.kanjiJlptPath(level, index + 1))),
            ...[...orders.values()].flatMap(({ order, ranges }) => [urls.kanjiOrderPath(order.id), ...ranges.map(range => urls.kanjiRangePath(order.id, range))]),
            urls.kanjiOrdersPath(),
            ...(await vocabListPaths()),
        ];
    }

    /**
     * The romaji pages' paths, for a sitemap of their own (sitemap-romaji.xml, #278), so Search
     * Console reports their indexing apart from the word pages'. English only: none in another locale.
     */
    async function romajiSitemapPaths(): Promise<string[]> {
        return text === null ? [...(await romaji()).byRomaji.keys()].map(key => urls.romajiPath(key)) : [];
    }

    return {
        ...entityPages,
        servesPage,
        romajiPage: englishOnly(romajiPage),
        romajiSitemapPaths,
        grammarIndexPage: englishOnly(grammarIndexPage),
        grammarJlptPage: englishOnly(grammarJlptPage),
        kanjiJlptPage: englishOnly(kanjiJlptPage),
        grammarFamiliesIndexPage: englishOnly(grammarFamiliesIndexPage),
        grammarFamilyPage: englishOnly(grammarFamilyPage),
        grammarChaptersIndexPage: englishOnly(grammarChaptersIndexPage),
        grammarChapterPage: englishOnly(grammarChapterPage),
        grammarConjugationsIndexPage: englishOnly(grammarConjugationsIndexPage),
        kanjiIndexPage: englishOnly(kanjiIndexPage),
        kanjiOrdersPage: englishOnly(kanjiOrdersPage),
        kanjiOrderPage: englishOnly(kanjiOrderPage),
        kanjiRangePage: englishOnly(kanjiRangePage),
        vocabJlptPage,
        vocabCommonPage,
        vocabFrequencyPage,
        vocabIndexPage,
        searchPage,
        homePage,
        searchIndex,
        listDownload,
        kanjiOrderList,
        kanjiRangeList,
        pageEntries,
        sitemapPaths,
    };
}
