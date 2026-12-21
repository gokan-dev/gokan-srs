import { describe, expect, it } from 'vitest';
import type { AudioIndex, GrammarExample, GrammarPoint, GrammarTeachingOrder, Kanji, KanjiOrderId, Sentence, VocabIndexEntry, Vocabulary } from '@gokan/dataset-schema';
import { grammarExample, grammarPoint, kanji, sentence, vocabulary, wordText } from '../../test/fixtures';
import { frequencyTop, kanjiOrderSlug, wordFrequencyRank } from '@gokan/dataset-schema';
import { FREQUENCY_PAGE_SIZE, GRAMMAR_JLPT_PAGE_SIZE, JLPT_PAGE_SIZE, KANJI_JLPT_PAGE_SIZE } from '../pagination';
import { BYTE_ORDER_MARK, listIdOf, type DownloadList } from '../listDownload';
import { listDownloadFileName } from '../listDownloadFiles';
import type { DictionaryData, LocaleText, WordText } from '../types';
import { LOCAL_GLOSS_LENGTH, shortWordTextSummary, wordTextSummary } from '../senses';
import { grammarSummaryOf } from '../grammarBrowse';
import { vocabSummaryFrom } from '../vocabSummary';
import { absoluteUrl, kanjiRangeSlug, localeUrls } from '../urls';
import { PageNotFound, pagesOf } from './pages';

const urls = localeUrls('en');

interface World {
    words: Vocabulary[];
    sentences?: Record<string, Sentence[]>;
    kanji?: Kanji[];
    points?: GrammarPoint[];
    /** JLPT level -> word ids, frequency-ordered. */
    jlpt?: Record<number, string[]>;
    /** Every word id, most frequent first; defaults to the words' order. */
    frequency?: string[];
    /** Read in Chinese: the words with Chinese text shown (each a shown equivalent), the others none. */
    chinese?: string[];
    /** A Chinese word's own text, in place of the equivalent 想. */
    chineseTexts?: Record<string, WordText>;
    /** index/audio.json; none by default, as a dataset with no clip. */
    audio?: AudioIndex;
    /** The curriculum; by default every point in its order, in no chapter. */
    teachingOrder?: GrammarTeachingOrder;
    /** Each point's corpus-mined examples; none by default. */
    mined?: Record<string, GrammarExample[]>;
    /** index/kanji-vocab.json: each kanji's words, most frequent first; none by default. */
    kanjiVocab?: Record<string, string[]>;
    /** The JLPT kanji order; by default it, like every order, lists the kanji in their order. */
    jlptOrder?: string[];
}

/**
 * A Chinese text layer in which exactly `ids` have text shown: each the equivalent 想, or the text
 * `texts` gives it.
 */
function chineseText(ids: readonly string[], texts: Readonly<Record<string, WordText>> = {}): LocaleText {
    const shown = new Set(ids);
    const textOf = (id: string): WordText | null => (shown.has(id)
        ? texts[id] ?? { definitions: [], equivalents: [{ text: '想', sources: [{ source: 'jawiktionary', ref: id }] }] }
        : null);
    return {
        language: 'zh-hans',
        wordText: id => Promise.resolve(textOf(id)),
        wordSummary: id => {
            const text = textOf(id);
            return Promise.resolve(text === null ? null : shortWordTextSummary(text));
        },
        searchGloss: id => {
            const text = textOf(id);
            return Promise.resolve(text === null ? null : wordTextSummary(text));
        },
        withPages: other => Promise.resolve(other.filter(id => shown.has(id))),
        wordIds: () => Promise.resolve([...ids]),
        firstWordId: () => Promise.resolve(ids.at(0) ?? null),
        sentenceTranslations: () => Promise.resolve(new Map()),
    };
}

/** A DictionaryData held in memory, counting how often each method is asked. */
function memorySource(world: World): { source: DictionaryData; calls: Map<string, number> } {
    const calls = new Map<string, number>();
    const count = (name: string) => calls.set(name, (calls.get(name) ?? 0) + 1);
    const byId = new Map(world.words.map(word => [word.id, word]));
    const points = new Map((world.points ?? []).map(point => [point.id, point]));
    // A word's kanji and whether it is learned in kana, as the frequency index carries them; an id with no word has none.
    const entry = (id: string): VocabIndexEntry => {
        const word = byId.get(id);
        return { id, containedKanji: word?.writtenForm.containedKanji ?? [], ...(word?.usuallyKana ? { usuallyKana: true } : {}) };
    };
    const ask = <T>(name: string, value: () => T): Promise<T> => {
        count(name);
        return Promise.resolve().then(value);
    };
    const source: DictionaryData = {
        vocabIds: () => ask('vocabIds', () => world.words.map(word => word.id)),
        vocab: id => ask('vocab', () => {
            const word = byId.get(id);
            if (word === undefined) throw new Error(`no vocab ${id}`);
            return word;
        }),
        sentencesFor: id => ask('sentencesFor', () => world.sentences?.[id] ?? null),
        wordSummaries: () => ask('wordSummaries', () => new Map(world.words.map(word => [word.id, vocabSummaryFrom(word)]))),
        grammarSummaries: () => ask('grammarSummaries', () => new Map([...points.values()].map(point => [point.id, grammarSummaryOf(point)]))),
        kanjiList: () => ask('kanjiList', () => world.kanji ?? []),
        kanjiVocabIndex: () => ask('kanjiVocabIndex', () => world.kanjiVocab ?? {}),
        kanjiOrder: (order: KanjiOrderId) => ask('kanjiOrder', () => (order === 'jlpt' ? world.jlptOrder : undefined) ?? (world.kanji ?? []).map(entry => entry.character)),
        vocabJlptIndex: () => ask('vocabJlptIndex', () => Object.fromEntries(Object.entries(world.jlpt ?? {}).map(([level, ids]) => [level, ids.map(entry)]))),
        frequencyIndex: () => ask('frequencyIndex', () => (world.frequency ?? world.words.map(word => word.id)).map(entry)),
        grammarIds: () => ask('grammarIds', () => [...points.keys()]),
        grammarPoint: id => ask('grammarPoint', () => {
            const point = points.get(id);
            if (point === undefined) throw new Error(`no point ${id}`);
            return point;
        }),
        grammarTeachingOrder: () => ask('grammarTeachingOrder', () => world.teachingOrder ?? { order: [...points.keys()], chapters: [] }),
        grammarContrasts: () => ask('grammarContrasts', () => ({})),
        grammarVariantGroups: () => ask('grammarVariantGroups', () => ({})),
        grammarConjugations: () => ask('grammarConjugations', () => ({})),
        grammarMinedExamples: id => ask('grammarMinedExamples', () => world.mined?.[id] ?? null),
        audioIndex: () => ask('audioIndex', () => world.audio ?? null),
        localeText: world.chinese ? chineseText(world.chinese, world.chineseTexts) : null,
    };
    return { source, calls };
}

const omou = vocabulary();
const kangaeru = vocabulary({ id: '1281390', writtenForm: { kanji: '考える', alternatives: [], containedKanji: ['考'] }, components: ['1589350', '9999999'] });

describe('pagesOf: entity pages', () => {
    describe('the voice of a page that plays clips', () => {
        const voice: AudioIndex = { engine: 'voicevox', engineVersion: '0.26.0', voice: '冥鳴ひまり', style: 'ノーマル', credit: 'VOICEVOX:冥鳴ひまり', termsUrl: 'https://voice.test/terms', extension: 'opus', contentType: 'audio/ogg' };
        const spoken = vocabulary({ audio: { clip: 'aaaaaaaaaaaaaaaa' } });

        it('gives a page with a clip the voice and the player, reading the index once for every page', async () => {
            const { source, calls } = memorySource({ words: [spoken, kangaeru], sentences: { '1281390': [sentence({ audio: { clip: 'bbbbbbbbbbbbbbbb' } })] }, audio: voice });
            const pages = pagesOf(source, 'en');
            const [own, bySentence] = await Promise.all([pages.vocabPage('1589350'), pages.vocabPage('1281390')]);
            expect(own.props.voice).toEqual({ extension: 'opus', credit: 'VOICEVOX:冥鳴ひまり', termsUrl: 'https://voice.test/terms' });
            expect(bySentence.props.voice).toEqual(own.props.voice);
            expect(own.document.player).toBe(true);
            expect(calls.get('audioIndex')).toBe(1);
        });

        it('gives a page that plays nothing no voice and no player, without reading the index', async () => {
            const { source, calls } = memorySource({ words: [omou], audio: voice });
            const page = await pagesOf(source, 'en').vocabPage('1589350');
            expect(page.props.voice).toBeNull();
            expect(page.document.player).toBe(false);
            expect(calls.get('audioIndex')).toBeUndefined();
        });

        it('fails a page whose item lists a clip in a dataset with no index/audio.json', async () => {
            await expect(pagesOf(memorySource({ words: [spoken] }).source, 'en').vocabPage('1589350')).rejects.toThrow(/no index\/audio\.json/);
        });

        it("gives a grammar page the voice when one of its shown examples has a clip", async () => {
            const point = grammarPoint();
            const examples = [{ ...point.examples[0] ?? { jp: '例', romaji: 'rei', en: 'Example.', words: [], patternWordIndices: [] }, audio: { clip: 'cccccccccccccccc' } }];
            const { source } = memorySource({ words: [omou], points: [{ ...point, examples }], audio: voice });
            const page = await pagesOf(source, 'en').grammarPage(point.id);
            expect(page.props.voice?.extension).toBe('opus');
            expect(page.document.player).toBe(true);
        });
    });

    it("gives a word page its step of an order, with that order's length for its link (#327)", async () => {
        // Every order of the memory source is its kanji list: 学 then 生, so KKLC (the first order) names the step.
        const sei = kanji({ character: '生' });
        const gakusei = vocabulary({ id: '1206900', writtenForm: { kanji: '学生', alternatives: [], containedKanji: ['学', '生'] } });
        const pages = pagesOf(memorySource({ words: [gakusei, kangaeru], kanji: [kanji(), sei] }).source, 'en');
        expect((await pages.vocabPage('1206900')).props.orderStep).toMatchObject({ order: { id: 'kklc' }, step: 2, orderLength: 2 });
        // 考 is in no order: the page states no step.
        expect((await pages.vocabPage('1281390')).props.orderStep).toBeNull();
        expect(Object.keys((await pages.kanjiPage('学')).props)).not.toContain('orderStep');
    });

    it('builds a word page from its source, its related words resolved and an id with no word left out', async () => {
        const pages = pagesOf(memorySource({ words: [omou, kangaeru] }).source, 'en');
        const page = await pages.vocabPage('1281390');
        expect(page.props.components.map(summary => summary.id)).toEqual(['1589350']);
        expect(page.document).toMatchObject({ canonicalPath: urls.vocabPath('1281390'), style: 'vocab' });
        expect(page.document.structuredData).toMatchObject({ '@type': 'DefinedTerm', name: '考える' });
    });

    it('is a PageNotFound for a word, kanji or point the source does not have', async () => {
        const pages = pagesOf(memorySource({ words: [omou], kanji: [kanji()], points: [grammarPoint()] }).source, 'en');
        await expect(pages.vocabPage('9999999')).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.kanjiPage('猫')).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.grammarPage('n5-999')).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.kanjiOrderPage('no-such-order')).rejects.toBeInstanceOf(PageNotFound);
    });

    it('builds the indexes pages share once, however many pages ask', async () => {
        const { source, calls } = memorySource({ words: [omou, kangaeru], kanji: [kanji()] });
        const pages = pagesOf(source, 'en');
        await Promise.all([pages.vocabPage('1589350'), pages.vocabPage('1281390'), pages.kanjiPage('学'), pages.vocabIndexPage()]);
        expect(calls.get('wordSummaries')).toBe(1);
        expect(calls.get('vocabIds')).toBe(1);
        expect(calls.get('kanjiList')).toBe(1);
    });

    it('retries an index whose read failed, rather than failing every later page', async () => {
        const { source } = memorySource({ words: [omou] });
        const summaries = () => source.wordSummaries();
        let failed = false;
        const flaky = {
            ...source,
            wordSummaries: () => {
                if (failed) return summaries();
                failed = true;
                return Promise.reject(new Error('503 from CloudFront'));
            },
        };
        const pages = pagesOf(flaky, 'en');
        await expect(pages.vocabPage('1589350')).rejects.toThrow('503');
        expect((await pages.vocabPage('1589350')).document.canonicalPath).toBe(urls.vocabPath('1589350'));
    });
});

describe('pagesOf: list pages', () => {
    it('pages a JLPT list, with no page past the last', async () => {
        const pages = pagesOf(memorySource({ words: [omou, kangaeru], jlpt: { 5: ['1589350', '1281390'] } }).source, 'en');
        const first = await pages.vocabJlptPage(5, 1);
        expect(first.props.words.map(word => word.id)).toEqual(['1589350', '1281390']);
        expect(first.props.allLevels).toEqual([5]);
        await expect(pages.vocabJlptPage(5, 2)).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.vocabJlptPage(4, 1)).rejects.toBeInstanceOf(PageNotFound);
    });

    it('counts every word\'s sentences on the home page', async () => {
        const pages = pagesOf(memorySource({ words: [omou, kangaeru], sentences: { '1589350': [sentence(), sentence({ id: 's2' })], '1281390': [sentence({ id: 's3' })] } }).source, 'en');
        expect((await pages.homePage()).props.sentenceCount).toBe(3);
    });

    it('marks the search page noindex and gives the grammar index its filter script', async () => {
        const pages = pagesOf(memorySource({ words: [omou], points: [grammarPoint()] }).source, 'en');
        expect(pages.searchPage().document.noindex).toBe(true);
        expect((await pages.grammarIndexPage()).document).toMatchObject({ canonicalPath: urls.grammarIndexPath(), style: 'grammarIndex', script: 'grammarFilter' });
    });
});

describe('pagesOf: the JLPT grammar lists (#293)', () => {
    // N3: 65 points over two chapters, so a chapter runs across the page break; the second chapter
    // also teaches an N4 point. A variant no chapter teaches, and a conjugation form with no curated example.
    const n3 = Array.from({ length: 65 }, (_, i) => grammarPoint({ id: `n3-${String(i + 1).padStart(3, '0')}`, jlptLevel: 3, examples: [grammarExample({ en: `Example ${i + 1}.` }), grammarExample()] }));
    const n4 = grammarPoint({ id: 'n4-001', jlptLevel: 4, examples: [grammarExample({ en: 'N4.' })] });
    const variant = grammarPoint({ id: 'n3-900', jlptLevel: 3, examples: [grammarExample({ en: 'Variant.' })] });
    const form = grammarPoint({ id: 'n4-901', jlptLevel: 4, examples: [] });
    const taught = [...n3].reverse();
    const teachingOrder: GrammarTeachingOrder = {
        order: [...taught.map(point => point.id), n4.id, form.id],
        chapters: [
            { id: 'c1', title: 'First', summary: '', jlptLevel: 3, points: taught.slice(0, 40).map(point => point.id) },
            { id: 'c2', title: 'Second', summary: '', jlptLevel: 3, points: [...taught.slice(40).map(point => point.id), n4.id, form.id] },
        ],
    };
    const world: World = { words: [omou], points: [...n3, n4, variant, form], teachingOrder, mined: { 'n4-901': [grammarExample({ en: 'Mined.' })] } };
    const pages = () => pagesOf(memorySource(world).source, 'en');

    /** Every row of a level's pages, in order. */
    async function rowsOf(level: number) {
        const first = await pages().grammarJlptPage(level, 1);
        const rest = await Promise.all(Array.from({ length: first.props.pageCount - 1 }, (_, i) => pages().grammarJlptPage(level, i + 2)));
        return [first, ...rest].flatMap(page => page.props.groups.flatMap(group => group.items));
    }

    it('lists each point on exactly one level page, its own, in teaching order, the variants last', async () => {
        const [three, four] = [await rowsOf(3), await rowsOf(4)];
        expect(three.map(row => row.id)).toEqual([...taught.map(point => point.id), variant.id]);
        expect(four.map(row => row.id)).toEqual([n4.id, form.id]);
        expect([...three, ...four].map(row => row.id).sort()).toEqual(world.points?.map(point => point.id).sort());
    });

    it('shows each point with one example: its first curated one, else its first from the corpus', async () => {
        const rows = [...await rowsOf(3), ...await rowsOf(4)];
        const byId = new Map(world.points?.map(point => [point.id, point]));
        for (const row of rows) expect(row.example).toBe(byId.get(row.id)?.examples[0] ?? world.mined?.[row.id]?.[0]);
        expect(rows.find(row => row.id === form.id)?.example?.en).toBe('Mined.');
    });

    it('pages a level, a chapter cut by the break continued, no page past the last', async () => {
        const first = await pages().grammarJlptPage(3, 1);
        expect(first.props).toMatchObject({ total: 66, page: 1, pageCount: 2, first: 1, last: GRAMMAR_JLPT_PAGE_SIZE, allLevels: [4, 3] });
        expect(first.props.groups.map(group => [group.chapter?.id, group.continued, group.items.length])).toEqual([['c1', false, 40], ['c2', false, 20]]);
        const second = await pages().grammarJlptPage(3, 2);
        expect(second.props).toMatchObject({ first: 61, last: 66 });
        expect(second.props.groups.map(group => [group.chapter?.id ?? null, group.continued, group.items.length])).toEqual([['c2', true, 5], [null, false, 1]]);
        expect(second.document).toMatchObject({ canonicalPath: urls.grammarJlptPath(3, 2), style: 'grammarJlpt' });
        expect(second.document.title).toBe('JLPT N3 Grammar List (66 points) with Examples, page 2');
        await expect(pages().grammarJlptPage(3, 3)).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages().grammarJlptPage(1, 1)).rejects.toBeInstanceOf(PageNotFound);
    });

    it('lists its pages in the entries and the sitemap, right after the grammar index, and has none in another locale', async () => {
        expect(await pages().pageEntries.grammarJlpt()).toEqual([{ level: '4' }, { level: '3' }]);
        expect(await pages().pageEntries.grammarJlptPage()).toEqual([{ level: '3', page: '2' }]);
        const paths = await pages().sitemapPaths();
        const at = paths.indexOf(urls.grammarIndexPath());
        expect(paths.slice(at + 1, at + 4)).toEqual([urls.grammarJlptPath(4), urls.grammarJlptPath(3), urls.grammarJlptPath(3, 2)]);
        const chinese = pagesOf(memorySource({ ...world, chinese: ['1589350'] }).source, 'zh-hans');
        await expect(chinese.grammarJlptPage(3, 1)).rejects.toBeInstanceOf(PageNotFound);
        expect(await chinese.pageEntries.grammarJlpt()).toEqual([]);
    });
});

describe('pagesOf: the JLPT kanji lists (#294)', () => {
    // N1 past one page; N5 in the JLPT kanji order, which is not the list's; one kanji outside the JLPT.
    const n1 = Array.from({ length: KANJI_JLPT_PAGE_SIZE + 3 }, (_, i) => kanji({ character: String.fromCodePoint(0x4e00 + i), steps: { jlpt: 1 } }));
    const n5 = [kanji({ character: '学', steps: { jlpt: 5, kklc: 99, rtk: 346 } }), kanji({ character: '日', steps: { jlpt: 5 } }), kanji({ character: '思', steps: { jlpt: 5 } })];
    const outside = kanji({ character: '鬱', steps: {} });
    const all = [...n5, outside, ...n1];
    const gakusei = vocabulary({ id: '1206900', writtenForm: { kanji: '学生', alternatives: [], containedKanji: ['学'] } });
    const world: World = {
        words: [omou, gakusei],
        kanji: all,
        jlptOrder: ['日', '思', '学', ...n1.map(entry => entry.character)],
        kanjiVocab: { 学: [gakusei.id] },
    };
    const pages = () => pagesOf(memorySource(world).source, 'en');

    /** Every row of a level's pages, in order. */
    async function rowsOf(level: number) {
        const first = await pages().kanjiJlptPage(level, 1);
        const rest = await Promise.all(Array.from({ length: first.props.pageCount - 1 }, (_, i) => pages().kanjiJlptPage(level, i + 2)));
        return [first, ...rest].flatMap(page => page.props.rows.map(row => row.character));
    }

    it('lists every kanji with a JLPT level on exactly one level page, its own, the most common first', async () => {
        const [five, one] = [await rowsOf(5), await rowsOf(1)];
        expect(five).toEqual(['日', '思', '学']);
        expect(one).toEqual(n1.map(entry => entry.character));
        expect([...five, ...one].sort()).toEqual(all.filter(entry => entry.steps.jlpt !== undefined).map(entry => entry.character).sort());
        await expect(pages().kanjiJlptPage(3, 1)).rejects.toBeInstanceOf(PageNotFound);
    });

    it('shows a row with its words and its book steps, linked to their range page', async () => {
        const row = (await pages().kanjiJlptPage(5, 1)).props.rows.find(entry => entry.character === '学');
        expect(row?.words.map(word => word.id)).toEqual([gakusei.id]);
        expect(row?.books.map(book => [book.label, book.position])).toEqual([['KKLC', 99], ['RTK', 346]]);
    });

    it('pages a level past one page, no page past the last', async () => {
        const first = await pages().kanjiJlptPage(1, 1);
        expect(first.props).toMatchObject({ total: KANJI_JLPT_PAGE_SIZE + 3, page: 1, pageCount: 2, first: 1, last: KANJI_JLPT_PAGE_SIZE, allLevels: [5, 1] });
        const second = await pages().kanjiJlptPage(1, 2);
        expect(second.props).toMatchObject({ first: KANJI_JLPT_PAGE_SIZE + 1, last: KANJI_JLPT_PAGE_SIZE + 3 });
        expect(second.document).toMatchObject({ canonicalPath: urls.kanjiJlptPath(1, 2), style: 'kanjiJlpt' });
        expect(second.document.title).toBe('JLPT N1 Kanji List (503) with Meanings and Readings, page 2');
        await expect(pages().kanjiJlptPage(1, 3)).rejects.toBeInstanceOf(PageNotFound);
    });

    it('lists its pages in the entries and the sitemap, right after the kanji index, and has none in another locale', async () => {
        expect(await pages().pageEntries.kanjiJlpt()).toEqual([{ level: '5' }, { level: '1' }]);
        expect(await pages().pageEntries.kanjiJlptPage()).toEqual([{ level: '1', page: '2' }]);
        const paths = await pages().sitemapPaths();
        const at = paths.indexOf(urls.kanjiIndexPath());
        expect(paths.slice(at + 1, at + 4)).toEqual([urls.kanjiJlptPath(5), urls.kanjiJlptPath(1), urls.kanjiJlptPath(1, 2)]);
        const chinese = pagesOf(memorySource({ ...world, chinese: [omou.id] }).source, 'zh-hans');
        await expect(chinese.kanjiJlptPage(5, 1)).rejects.toBeInstanceOf(PageNotFound);
        expect(await chinese.pageEntries.kanjiJlpt()).toEqual([]);
        expect(await chinese.pageEntries.kanjiJlptPage()).toEqual([]);
    });
});

describe('pagesOf: the most common words lists (#297)', () => {
    /** A word ranked `kanjiRank`, or, learned in kana, `kanaRank` (its kanji spelling's rank then rarer). */
    const ranked = (id: string, kanjiRank: number, kanaRank?: number, jlptLevel?: number) => vocabulary({
        id,
        jlptLevel,
        writtenForm: { kanji: `語${id}`, alternatives: [], containedKanji: ['語'] },
        frequency: { kanjiRank, ...(kanaRank === undefined ? {} : { kanaRank }) },
        ...(kanaRank === undefined ? {} : { usuallyKana: true }),
    });
    // In frequency index order (each word at the rank its page shows): する learned in kana at its
    // kana rank 11, its kanji spelling far rarer; ties at 1,000; one past the last list; one unranked.
    const words = [
        ranked('1', 50_000, 11, 5), ranked('2', 30, undefined, 5), ranked('3', 1_000), ranked('4', 1_000), ranked('5', 1_001),
        ranked('6', 2_001), ranked('7', 4_999), ranked('8', 10_000), ranked('9', 10_001), ranked('10', 999_999),
    ];
    const world: World = { words, jlpt: { 5: ['1', '2'] }, chinese: ['1', '3', '6'] };
    const pages = pagesOf(memorySource(world).source, 'en');

    it("puts each word ranked within the lists on exactly one, in rank order, agreeing with its page's How common", async () => {
        const hub = await pages.vocabCommonPage();
        expect(hub.props.tiers).toEqual([{ first: 1, top: 1_000, count: 4 }, { first: 1_001, top: 2_000, count: 1 }, { first: 2_001, top: 5_000, count: 2 }, { first: 5_001, top: 10_000, count: 1 }]);
        const listed: string[] = [];
        for (const { top, first } of hub.props.tiers) {
            const ids = (await pages.vocabFrequencyPage(top, 1)).props.words.map(word => word.id);
            const ranks = ids.map(id => wordFrequencyRank(words.find(word => word.id === id) ?? ranked(id, 0)));
            expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
            // A word page says "Top N words" with N within its list's ranks: the two agree.
            for (const rank of ranks) expect(frequencyTop(rank).top).toBeGreaterThanOrEqual(first);
            for (const rank of ranks) expect(frequencyTop(rank).top).toBeLessThanOrEqual(top);
            listed.push(...ids);
        }
        expect(listed).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    });

    it('keeps a word learned in kana\'s kanji spelling in its download, beside its kana headword and reading', async () => {
        const file = await pages.listDownload({ type: 'vocabFrequency', top: 1_000 }, listDownloadFileName('top-1000-words'));
        const rows = file.slice(BYTE_ORDER_MARK.length).split('\n').filter(line => line !== '' && !line.startsWith('#')).map(line => line.split('\t'));
        const kana = words[0];
        expect(rows[0]?.slice(0, 4)).toEqual([kana.reading.primary, expect.any(String), kana.reading.primary, '語1']);
        // A word learned in kanji has no spelling of its own to add.
        expect(rows[1]?.[3]).toBe('');
    });

    it('gives each row its JLPT level for its chip, and a list page its document', async () => {
        const page = await pages.vocabFrequencyPage(1_000, 1);
        expect(page.props.words.map(word => word.jlpt)).toEqual([5, 5, undefined, undefined]);
        expect(page.props).toMatchObject({ tier: { first: 1, top: 1_000 }, total: 4, page: 1, pageCount: 1, firstRow: 1 });
        expect(page.props.allTiers.map(tier => tier.top)).toEqual([1_000, 2_000, 5_000, 10_000]);
        expect(page.document).toMatchObject({ canonicalPath: urls.vocabFrequencyPath(1_000), key: { type: 'vocabFrequency', top: 1_000, page: 1 } });
        expect(page.document.title).toBe('1000 Most Common Japanese Words with Meanings and Examples');
    });

    it('is a PageNotFound for a list that is not a tier, or a page past its last', async () => {
        await expect(pages.vocabFrequencyPage(3_000, 1)).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.vocabFrequencyPage(1_000, 2)).rejects.toBeInstanceOf(PageNotFound);
    });

    it('lists its routes, numbering only the pages after the first, and its pages in the sitemap before the vocabulary index', async () => {
        const many = Array.from({ length: FREQUENCY_PAGE_SIZE + 1 }, (_, index) => ranked(String(100 + index), 2_001 + index));
        const split = pagesOf(memorySource({ words: [...words.slice(0, 6), ...many, ...words.slice(6)] }).source, 'en');
        expect(await split.pageEntries.vocabCommon()).toEqual([{}]);
        expect(await split.pageEntries.vocabFrequency()).toEqual(['1000', '2000', '5000', '10000'].map(top => ({ top })));
        expect(await split.pageEntries.vocabFrequencyPage()).toEqual([{ top: '5000', page: '2' }]);
        const second = await split.vocabFrequencyPage(5_000, 2);
        expect(second.props).toMatchObject({ page: 2, pageCount: 2, firstRow: FREQUENCY_PAGE_SIZE + 1, total: FREQUENCY_PAGE_SIZE + 3 });
        expect(second.document.title).toBe('5000 Most Common Japanese Words with Meanings, page 2');
        const paths = await split.sitemapPaths();
        const at = paths.indexOf(urls.vocabCommonPath());
        expect(paths.slice(at)).toEqual([
            urls.vocabCommonPath(), urls.vocabFrequencyPath(1_000), urls.vocabFrequencyPath(2_000), urls.vocabFrequencyPath(5_000), urls.vocabFrequencyPath(5_000, 2), urls.vocabFrequencyPath(10_000), urls.vocabIndexPath(),
        ]);
    });

    it('links the lists from the vocabulary index', async () => {
        expect((await pages.vocabIndexPage()).props.tiers.map(tier => [tier.top, tier.count])).toEqual([[1_000, 4], [2_000, 1], [5_000, 2], [10_000, 1]]);
    });

    it('lists in another locale only its words with a page there, each with its gloss in it, and says which of its pages exist', async () => {
        const chinese = pagesOf(memorySource(world).source, 'zh-hans');
        expect((await chinese.vocabCommonPage()).props.tiers).toEqual([{ first: 1, top: 1_000, count: 2 }, { first: 2_001, top: 5_000, count: 1 }]);
        const list = await chinese.vocabFrequencyPage(1_000, 1);
        expect(list.props.words.map(word => [word.id, word.localGloss])).toEqual([['1', '想'], ['3', '想']]);
        expect(list.document).toMatchObject({ locale: 'zh-hans', canonicalPath: localeUrls('zh-hans').vocabFrequencyPath(1_000) });
        await expect(chinese.vocabFrequencyPage(2_000, 1)).rejects.toBeInstanceOf(PageNotFound);
        expect(await chinese.servesPage({ type: 'vocabCommon' })).toBe(true);
        expect(await chinese.servesPage({ type: 'vocabFrequency', top: 1_000, page: 1 })).toBe(true);
        expect(await chinese.servesPage({ type: 'vocabFrequency', top: 2_000, page: 1 })).toBe(false);
        expect(await chinese.servesPage({ type: 'vocabFrequency', top: 1_000, page: 2 })).toBe(false);
    });

    it('refuses a frequency index out of rank order, rather than dropping the words past the break', async () => {
        // The index in kanji-spelling order, as it once was: する (kana rank 11) then sits past 10,000
        // and would drop off every list. A second word learned in kana, kanji rank 3,000 and kana rank
        // 500, sits among the first 10,000 out of order, and the build stops on it.
        const kanjiOrdered = [...words, ranked('11', 3_000, 500)];
        const outOfOrder = pagesOf(memorySource({ words: kanjiOrdered, frequency: ['2', '3', '4', '5', '6', '11', '7', '8', '9', '10', '1'] }).source, 'en');
        await expect(outOfOrder.vocabCommonPage()).rejects.toThrow('word 11 (rank 500) comes after word 6 (rank 2001)');
    });

    it('never reads a word past the last list', async () => {
        const { source, calls } = memorySource(world);
        await pagesOf(source, 'en').vocabCommonPage();
        // The ten words in rank order: the ninth is past 10,000, so the tenth is never read.
        expect(calls.get('vocab')).toBe(9);
    });
});

describe('pagesOf: the catalog', () => {
    const world: World = { words: [omou, kangaeru], kanji: [kanji()], points: [grammarPoint()], jlpt: { 5: ['1589350'] } };

    it('lists every value of each route\'s parameters', async () => {
        const { pageEntries } = pagesOf(memorySource(world).source, 'en');
        expect(await pageEntries.vocab()).toEqual([{ id: '1589350' }, { id: '1281390' }]);
        expect(await pageEntries.kanji()).toEqual([{ character: '学' }]);
        expect(await pageEntries.grammar()).toEqual([{ id: 'n2-169' }]);
        expect(await pageEntries.vocabJlpt()).toEqual([{ level: '5' }]);
        // The first page of a list is the level's own route; only later pages are numbered.
        expect(await pageEntries.vocabJlptPage()).toEqual([]);
        expect((await pageEntries.kanjiOrder()).map(entry => entry.order)).toContain(kanjiOrderSlug('kklc'));
        expect(await pageEntries.kanjiRange()).toContainEqual({ order: kanjiOrderSlug('kklc'), range: '1-1' });
    });

    it('lists the sitemap home first, every word, kanji and point, the list pages, and never the search page', async () => {
        const paths = await pagesOf(memorySource(world).source, 'en').sitemapPaths();
        expect(paths[0]).toBe(urls.homePath());
        expect(paths.slice(1, 4)).toEqual([urls.vocabPath('1589350'), urls.vocabPath('1281390'), urls.kanjiPath('学')]);
        expect(paths).toContain(urls.kanjiIndexPath());
        expect(paths).toContain(urls.vocabJlptPath(5));
        expect(paths.at(-1)).toBe(urls.vocabIndexPath());
        expect(paths.some(path => path.includes('/search/'))).toBe(false);
        expect(new Set(paths).size).toBe(paths.length);
    });

    it('builds the search index in frequency order, leaving out an id with no word', async () => {
        const pages = pagesOf(memorySource({ ...world, frequency: ['1281390', '0000000', '1589350'] }).source, 'en');
        const { core } = await pages.searchIndex();
        expect(core.w[0]).toEqual(['1281390', '1589350']);
    });
});

describe('pagesOf: a locale other than English', () => {
    const world: World = { words: [omou, kangaeru], kanji: [kanji()], points: [grammarPoint()], jlpt: { 5: ['1589350'] }, chinese: ['1589350'] };
    const zhUrls = localeUrls('zh-hans');

    it('has a page for a word with Chinese text shown, and none (404) for a word without', async () => {
        const pages = pagesOf(memorySource(world).source, 'zh-hans');
        const page = await pages.vocabPage('1589350');
        expect(page.props.text?.equivalents).toEqual([{ text: '想', sources: [{ source: 'jawiktionary', ref: '1589350' }] }]);
        expect(page.document).toMatchObject({ locale: 'zh-hans', canonicalPath: zhUrls.vocabPath('1589350') });
        await expect(pages.vocabPage('1281390')).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.vocabPage('9999999')).rejects.toBeInstanceOf(PageNotFound);
    });

    it('links only the words with a page in Chinese: its lists leave the others out, its sentences show them unlinked', async () => {
        // 考える's page links 思う (Made of) and, in its sentence, 私 and 思う. With Chinese text on
        // 考える alone, 思う leaves Made of, and its sentence shows 思う and 私 unlinked.
        const chineseWorld: World = { ...world, sentences: { '1281390': [sentence()] }, chinese: ['1281390'] };
        const page = await pagesOf(memorySource(chineseWorld).source, 'zh-hans').vocabPage('1281390');
        expect(page.props.components).toEqual([]);
        expect(page.props.withoutPage).toEqual({ words: ['1311110', '1589350'], kanji: ['考'] });
        const linked = await pagesOf(memorySource({ ...chineseWorld, chinese: ['1589350', '1281390'] }).source, 'zh-hans').vocabPage('1281390');
        expect(linked.props.components.map(word => [word.id, word.localGloss])).toEqual([['1589350', '想']]);
        expect(linked.props.withoutPage?.words).toEqual(['1311110']);
    });

    it('cuts a row\'s Chinese gloss short, as English cuts its own', async () => {
        // A word with no equivalents is summarised by its first definition sense: here a long one.
        const long = wordText({ equivalents: [], definitions: [{ ...wordText().definitions[0], senses: [{ glosses: ['表示动作的方向', '表示状态的变化或结果', '用于句末表示强调的语气'] }] }] });
        const pages = pagesOf(memorySource({ ...world, jlpt: { 5: ['1589350'] }, chinese: ['1589350'], chineseTexts: { '1589350': long } }).source, 'zh-hans');
        const [row] = (await pages.vocabJlptPage(5, 1)).props.words;
        expect(row?.localGloss).toBe('表示动作的方向；表示状态的变化或结果');
        expect(row?.localGloss?.length).toBeLessThanOrEqual(LOCAL_GLOSS_LENGTH);
    });

    it('titles a word page with its meaning in Chinese', async () => {
        const page = await pagesOf(memorySource(world).source, 'zh-hans').vocabPage('1589350');
        expect(page.document.title).toMatch(/^思う（おもう）的中文意思：想/);
        expect(page.document.key).toEqual({ type: 'vocab', id: '1589350' });
    });

    it('has no kanji or grammar page yet: each a 404', async () => {
        const pages = pagesOf(memorySource(world).source, 'zh-hans');
        await expect(pages.kanjiPage('学')).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.grammarPage('n2-169')).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.kanjiIndexPage()).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages.grammarIndexPage()).rejects.toBeInstanceOf(PageNotFound);
    });

    it('has its own search page, kept out of search engines and the sitemap', async () => {
        const pages = pagesOf(memorySource(world).source, 'zh-hans');
        expect(pages.searchPage().document).toMatchObject({ locale: 'zh-hans', canonicalPath: zhUrls.searchPath(), noindex: true });
        expect(await pages.pageEntries.search()).toEqual([{}]);
        expect((await pages.sitemapPaths()).some(path => path.includes('/search/'))).toBe(false);
    });

    it('builds its search index of the words with a Chinese page alone, each with its Chinese gloss, in frequency order', async () => {
        const texts = { '1589350': wordText(), '1281390': wordText({ equivalents: [{ text: '考虑', sources: [] }] }) };
        const pages = pagesOf(memorySource({ ...world, frequency: ['1281390', '9999999', '1589350'], chinese: ['1589350', '1281390'], chineseTexts: texts }).source, 'zh-hans');
        const { core, full } = await pages.searchIndex();
        expect(core.w[0]).toEqual(['1281390', '1589350']);
        expect(core.w[3]).toEqual(['考虑', wordTextSummary(texts['1589350'])]);
        // Kanji and grammar have no Chinese page yet: Chinese's index finds them, in English, linked at their English pages.
        expect(core.k?.[0]).toEqual(['学']);
        expect(core.k?.[3]).toEqual([kanji().meanings.join('; ')]);
        expect(core.g?.map(row => row[0])).toEqual(['n2-169']);
        expect(full.w[0]).toEqual([]);
        // A word without a Chinese page is never in it.
        const fewer = await pagesOf(memorySource({ ...world, chinese: ['1589350'] }).source, 'zh-hans').searchIndex();
        expect(fewer.core.w[0]).toEqual(['1589350']);
    });

    it('has its home and vocabulary lists, of its words with text only', async () => {
        const pages = pagesOf(memorySource({ ...world, jlpt: { 5: ['1589350', '1281390'], 4: ['1281390'] } }).source, 'zh-hans');
        const list = await pages.vocabJlptPage(5, 1);
        expect(list.props.words.map(word => word.id)).toEqual(['1589350']);
        // Each row with its gloss in Chinese, for its list to show in place of English's.
        expect(list.props.words[0]?.localGloss).toBe('想');
        expect(list.props.allLevels).toEqual([5]);
        await expect(pages.vocabJlptPage(4, 1)).rejects.toBeInstanceOf(PageNotFound);
        const index = await pages.vocabIndexPage();
        expect(index.props).toEqual({ levels: [{ level: 5, count: 1 }], tiers: [{ first: 1, top: 1_000, count: 1 }], totalCount: 1 });
        expect(index.document.canonicalPath).toBe(zhUrls.vocabIndexPath());
        const home = await pages.homePage();
        expect(home.props.vocabCount).toBe(1);
        expect(home.props.featured.map(word => word.id)).toEqual(['1589350']);
        expect(home.document).toMatchObject({ locale: 'zh-hans', canonicalPath: zhUrls.homePath(), key: { type: 'home' } });
    });

    it('lists only its pages, in its entries and its sitemap', async () => {
        const pages = pagesOf(memorySource(world).source, 'zh-hans');
        expect(await pages.pageEntries.vocab()).toEqual([{ id: '1589350' }]);
        expect(await pages.pageEntries.kanji()).toEqual([]);
        expect(await pages.pageEntries.vocabJlpt()).toEqual([{ level: '5' }]);
        expect(await pages.pageEntries.home()).toEqual([{}]);
        expect(await pages.sitemapPaths()).toEqual([zhUrls.homePath(), zhUrls.vocabPath('1589350'), zhUrls.vocabJlptPath(5), zhUrls.vocabCommonPath(), zhUrls.vocabFrequencyPath(1_000), zhUrls.vocabIndexPath()]);
    });

    it('says which of its pages exist, as a page in another locale asks for its counterpart', async () => {
        const [chinese, english] = [pagesOf(memorySource(world).source, 'zh-hans'), pagesOf(memorySource(world).source, 'en')];
        expect(await chinese.servesPage({ type: 'vocab', id: '1589350' })).toBe(true);
        expect(await chinese.servesPage({ type: 'vocab', id: '1281390' })).toBe(false);
        expect(await english.servesPage({ type: 'vocab', id: '1281390' })).toBe(true);
        expect(await english.servesPage({ type: 'vocab', id: '9999999' })).toBe(false);
        expect(await chinese.servesPage({ type: 'vocabJlpt', level: 5, page: 1 })).toBe(true);
        expect(await chinese.servesPage({ type: 'vocabJlpt', level: 5, page: 2 })).toBe(false);
        expect(await chinese.servesPage({ type: 'vocabJlpt', level: 4, page: 1 })).toBe(false);
        expect(await chinese.servesPage({ type: 'home' })).toBe(true);
    });

    it('keeps English\'s word page as it was, but for its romaji: no text, no translations', async () => {
        const page = await pagesOf(memorySource(world).source, 'en').vocabPage('1589350');
        expect(Object.keys(page.props).sort()).toEqual(['components', 'lookalikes', 'orderStep', 'parents', 'romaji', 'sentences', 'synonyms', 'vocab', 'voice']);
    });

    it('gives a Chinese word page no romaji, and has no romaji page or sitemap entry', async () => {
        const pages = pagesOf(memorySource(world).source, 'zh-hans');
        expect((await pages.vocabPage('1589350')).props.romaji).toBeUndefined();
        expect(await pages.pageEntries.romaji()).toEqual([]);
        expect(await pages.romajiSitemapPaths()).toEqual([]);
        await expect(pages.romajiPage('omou')).rejects.toBeInstanceOf(PageNotFound);
    });

    it('lists every look-alike, linking only those with a page: every word in English, a word with Chinese text in Chinese', async () => {
        const lookalike = (id: string, w: string) => ({ id, w, r: 'かんがえる', look: 0.7, mixup: 0.8, route: 'reading' as const, kanji: ['思', '考'] as [string, string], f: 50 });
        const thinker = vocabulary({ id: '1589350', lookalikes: [lookalike('1281390', '考える'), lookalike('9999999', '孝える')] });
        const lookalikeWorld: World = { ...world, words: [thinker, kangaeru] };
        const linked = (page: { props: { lookalikes: { row: { id: string }; linked: boolean }[] } }) => page.props.lookalikes.map(({ row, linked: isLinked }) => [row.id, isLinked]);
        expect(linked(await pagesOf(memorySource(lookalikeWorld).source, 'en').vocabPage('1589350'))).toEqual([['1281390', true], ['9999999', false]]);
        expect(linked(await pagesOf(memorySource(lookalikeWorld).source, 'zh-hans').vocabPage('1589350'))).toEqual([['1281390', false], ['9999999', false]]);
        expect(linked(await pagesOf(memorySource({ ...lookalikeWorld, chinese: ['1589350', '1281390'] }).source, 'zh-hans').vocabPage('1589350'))).toEqual([['1281390', true], ['9999999', false]]);
    });

    it('lists only the synonyms with a page: every word in English, a word with Chinese text in Chinese', async () => {
        const synonym = (id: string) => ({ id, relation: 'confusable' as const, shared: ['think'], w: ['考える'], r: ['かんがえる'], f: 50 });
        const thinker = vocabulary({ id: '1589350', synonyms: [synonym('1281390'), synonym('9999999')] });
        const synonymWorld: World = { ...world, words: [thinker, kangaeru] };
        const ids = (page: { props: { synonyms: { groups: { words: { id: string }[] }[] } } }) => page.props.synonyms.groups.flatMap(group => group.words.map(word => word.id));
        expect(ids(await pagesOf(memorySource(synonymWorld).source, 'en').vocabPage('1589350'))).toEqual(['1281390']);
        expect(ids(await pagesOf(memorySource(synonymWorld).source, 'zh-hans').vocabPage('1589350'))).toEqual([]);
        expect(ids(await pagesOf(memorySource({ ...synonymWorld, chinese: ['1589350', '1281390'] }).source, 'zh-hans').vocabPage('1589350'))).toEqual(['1281390']);
    });

    it('refuses a source not read in the locale\'s language', () => {
        expect(() => pagesOf(memorySource({ words: [omou] }).source, 'zh-hans')).toThrow(/need a source read in zh-hans/);
    });
});

describe('pagesOf: romaji (#278)', () => {
    const bridge = vocabulary({ id: '1', writtenForm: { kanji: '橋', alternatives: [], containedKanji: ['橋'] }, reading: { primary: 'はし', alternatives: [] }, jlptLevel: 5, pitchAccent: [{ reading: 'はし', downsteps: [2], source: 'wiktionary' }], senses: [{ pos: ['n'], misc: { rawTags: [] }, glosses: ['bridge'], related: { compounds: [] } }] });
    const chopsticks = vocabulary({ id: '2', writtenForm: { kanji: '箸', alternatives: [], containedKanji: ['箸'] }, reading: { primary: 'はし', alternatives: [] }, pitchAccent: [{ reading: 'はし', downsteps: [1], source: 'wiktionary' }], senses: [{ pos: ['n'], misc: { rawTags: [] }, glosses: ['chopsticks'], related: { compounds: [] } }] });
    const study = vocabulary({ id: '3', writtenForm: { kanji: '勉強', alternatives: [], containedKanji: ['勉', '強'] }, reading: { primary: 'べんきょう', alternatives: [] } });
    const romajiWorld: World = { words: [bridge, chopsticks, study] };

    it("gives a word page its romaji, and the other words of its romaji's page", async () => {
        const pages = pagesOf(memorySource(romajiWorld).source, 'en');
        const page = await pages.vocabPage('1');
        expect(page.props.romaji).toEqual({ reading: 'hashi', shared: { romaji: 'hashi', others: [vocabSummaryFrom(chopsticks)] } });
        expect(page.document.description).toContain('橋 (はし, hashi) means');
        expect(page.document.structuredData).toMatchObject({ '@type': 'DefinedTerm', name: '橋', alternateName: 'hashi' });
        expect((await pages.vocabPage('3')).props.romaji).toEqual({ reading: 'benkyou', shared: null });
    });

    it('builds a page for a romaji two words share, most frequent first, and none for a romaji with one word', async () => {
        const pages = pagesOf(memorySource(romajiWorld).source, 'en');
        const page = await pages.romajiPage('hashi');
        expect(page.props.romaji).toBe('hashi');
        expect(page.props.words.map(word => [word.summary.word, word.jlpt, word.pitch?.downsteps])).toEqual([['橋', 5, [2]], ['箸', undefined, [1]]]);
        expect(page.document.canonicalPath).toBe(urls.romajiPath('hashi'));
        expect(page.document.title).toMatch(/^hashi in Japanese: 橋 \(bridge\), 箸 \(chopsticks\)/);
        await expect(pages.romajiPage('benkyou')).rejects.toBeInstanceOf(PageNotFound);
        expect(await pages.pageEntries.romaji()).toEqual([{ romaji: 'hashi' }]);
    });

    it('lists the romaji pages in a sitemap of their own, never in the word pages\'', async () => {
        const pages = pagesOf(memorySource(romajiWorld).source, 'en');
        expect(await pages.romajiSitemapPaths()).toEqual([urls.romajiPath('hashi')]);
        expect(await pages.sitemapPaths()).not.toContain(urls.romajiPath('hashi'));
    });
});

describe('pagesOf: the lists\' downloads (#295)', () => {
    // N5 past one page of words, every word written with 学 (so the first range's first step unlocks
    // more words than its page shows), then one with 学 and 生, and one with 日: the order teaches
    // 学, 生, 日 in that order. Every word ranked, so the Top 1,000 list holds them all, also past one page.
    const words = [
        ...Array.from({ length: JLPT_PAGE_SIZE + 2 }, (_, i) => vocabulary({
            id: String(2000 + i), writtenForm: { kanji: `学${i}`, alternatives: [], containedKanji: ['学'] }, reading: { primary: `がく${i}`, alternatives: [] }, frequency: { kanjiRank: i + 1 }, jlptLevel: 5,
        })),
        vocabulary({ id: '1206900', writtenForm: { kanji: '学生', alternatives: [], containedKanji: ['学', '生'] }, reading: { primary: 'がくせい', alternatives: [] }, frequency: { kanjiRank: 900 }, jlptLevel: 5 }),
        vocabulary({ id: '1465580', writtenForm: { kanji: '日', alternatives: [], containedKanji: ['日'] }, reading: { primary: 'ひ', alternatives: [] }, frequency: { kanjiRank: 901 }, jlptLevel: 5 }),
    ];
    const kanjiList = [kanji(), kanji({ character: '生', steps: { kklc: 100, jlpt: 5 } }), kanji({ character: '日', steps: { kklc: 101, jlpt: 5 } })];
    const points = Array.from({ length: GRAMMAR_JLPT_PAGE_SIZE + 5 }, (_, i) => grammarPoint({ id: `n5-${String(i + 1).padStart(3, '0')}`, title: `～${i}`, jlptLevel: 5, examples: [grammarExample({ en: `Example ${i}.` })] }));
    const world: World = {
        words,
        jlpt: { 5: words.map(word => word.id) },
        kanji: kanjiList,
        kanjiVocab: { 学: ['2000', '1206900'], 生: ['1206900'], 日: ['1465580'] },
        points,
        sentences: { '2000': [sentence({ id: 's9', original: '学0です。', en: [{ id: 'e9', text: 'It is study 0.' }], matches: { '2000': [{ start: 0, length: 2, reading: 'がく0' }] } })] },
        chinese: ['2001', '1206900'],
    };
    const pages = () => pagesOf(memorySource(world).source, 'en');

    /** A file's rows, each as its cells: its lines past its byte order mark, the headers and the credit. */
    const rowsOf = (file: string) => file.slice(BYTE_ORDER_MARK.length).split('\n').filter(line => line !== '' && !line.startsWith('#')).map(line => line.split('\t'));
    const firstCells = (file: string) => rowsOf(file).map(row => row[0]);
    const download = (list: DownloadList) => pages().listDownload(list, listDownloadFileName(listIdOf(list)));

    /** Every page of a split list, in order. */
    async function everyPage<Page extends { props: { pageCount: number } }>(build: (page: number) => Promise<Page>): Promise<Page[]> {
        const first = await build(1);
        return [first, ...await Promise.all(Array.from({ length: first.props.pageCount - 1 }, (_, i) => build(i + 2)))];
    }

    it('lists a JLPT vocabulary level\'s every word in its pages\' order, whatever page links it', async () => {
        const shown = (await everyPage(page => pages().vocabJlptPage(5, page))).flatMap(page => page.props.words.map(word => word.word));
        expect(shown.length).toBeGreaterThan(JLPT_PAGE_SIZE);
        expect(firstCells(await download({ type: 'vocabJlpt', level: 5 }))).toEqual(shown);
    });

    it('lists a most common words list in its pages\' order', async () => {
        const shown = (await everyPage(page => pages().vocabFrequencyPage(1000, page))).flatMap(page => page.props.words.map(word => word.word));
        expect(shown.length).toBeGreaterThan(FREQUENCY_PAGE_SIZE);
        expect(firstCells(await download({ type: 'vocabFrequency', top: 1000 }))).toEqual(shown);
    });

    it('lists a JLPT kanji level in its pages\' order, each with its meanings, readings and words', async () => {
        const shown = (await everyPage(page => pages().kanjiJlptPage(5, page))).flatMap(page => page.props.rows.map(row => row.character));
        const file = await download({ type: 'kanjiJlpt', level: 5 });
        expect(firstCells(file)).toEqual(shown);
        expect(rowsOf(file)[0]).toEqual(['学', 'study, learning, science', 'ガク', 'まな(ぶ)', '学0 がく0 to think; to consider / 学生 がくせい to think; to consider', 'gokan jlpt-n5-kanji']);
    });

    it('lists a JLPT grammar level in its pages\' order, each with its meaning and the example its row shows', async () => {
        const shown = (await everyPage(page => pages().grammarJlptPage(5, page))).flatMap(page => page.props.groups.flatMap(group => group.items.map(item => item.title)));
        expect(shown.length).toBeGreaterThan(GRAMMAR_JLPT_PAGE_SIZE);
        const file = await download({ type: 'grammarJlpt', level: 5 });
        expect(firstCells(file)).toEqual(shown);
        expect(rowsOf(file)[0]).toEqual(['～0', "Means 'regardless of' or 'irrespective of'.", '毎日勉強するようにしています。', 'Example 0.', 'gokan jlpt-n5-grammar']);
    });

    it('lists a range\'s every word step by step, past the few its page shows, and an order\'s as its ranges\' in turn', async () => {
        const { ranges } = (await pages().kanjiOrderPage('kklc')).props;
        expect(ranges.length).toBe(1);
        const rangePage = (await pages().kanjiRangePage('kklc', kanjiRangeSlug(ranges[0]))).props;
        const range = await download({ type: 'kanjiRange', order: 'kklc', range: rangePage.range });
        const rows = rowsOf(range);
        // Each step's words as its page lists them, every one of them: the page shows its first few.
        let at = 0;
        for (const step of rangePage.steps) {
            const own = rows.slice(at, at + step.total);
            expect(own.map(row => row[0]).slice(0, step.words.length)).toEqual(step.words.map(word => word.word));
            expect(own.every(row => row[5] === `KKLC ${step.step}`)).toBe(true);
            at += step.total;
        }
        expect(rows.length).toBe(rangePage.wordCount);
        expect(rows.length).toBe(words.length);
        expect(firstCells(await download({ type: 'kanjiOrder', order: 'kklc' }))).toEqual(rows.map(row => row[0]));
    });

    it('writes its headers, its deck, its credit and a word\'s every column', async () => {
        const file = await download({ type: 'vocabJlpt', level: 5 });
        const lines = file.slice(BYTE_ORDER_MARK.length).split('\n');
        expect(file.startsWith(BYTE_ORDER_MARK)).toBe(true);
        expect(lines.slice(0, 4)).toEqual(['#separator:tab', '#html:true', '#deck:Gokan::JLPT N5 vocabulary', '#tags column:9']);
        expect(lines[4]).toBe(`# JLPT N5 vocabulary, from the Gokan dictionary: ${absoluteUrl(urls.vocabJlptPath(5))}`);
        // Named columns make Anki map by name, and no name matches Basic's Front and Back: the names
        // are a comment, so it maps by position.
        expect(lines.some(line => line.startsWith('#columns:'))).toBe(false);
        expect(lines).toContain('# Headword\tMeaning\tReading\tKanji spelling\tJLPT\tStep\tExample\tTranslation\tTags');
        expect(lines.some(line => line.startsWith('#') && line.includes('CC BY-SA 4.0'))).toBe(true);
        expect(rowsOf(file)[0]).toEqual(['学0', 'to think; to consider', 'がく0', '', 'N5', 'KKLC 1', '学0です。', 'It is study 0.', 'gokan jlpt-n5-vocabulary']);
        // The order that teaches every kanji of the word: 学 and 生 are KKLC's first two steps.
        expect(rowsOf(file).find(row => row[0] === '学生')?.[5]).toBe('KKLC 2');
    });

    it('is a PageNotFound for a list it does not have, or a file named for another list', async () => {
        await expect(download({ type: 'vocabJlpt', level: 4 })).rejects.toBeInstanceOf(PageNotFound);
        await expect(download({ type: 'kanjiRange', order: 'kklc', range: { first: 101, last: 200 } })).rejects.toBeInstanceOf(PageNotFound);
        await expect(pages().listDownload({ type: 'vocabJlpt', level: 5 }, 'gokan-jlpt-n4-vocabulary.txt')).rejects.toBeInstanceOf(PageNotFound);
        expect(() => pages().kanjiOrderList('no-such-order', 'gokan-kklc-vocabulary.txt')).toThrow(PageNotFound);
        await expect(pages().kanjiRangeList('kklc', '101-200', 'gokan-kklc-101-200-vocabulary.txt')).rejects.toBeInstanceOf(PageNotFound);
        expect(await pages().kanjiRangeList('kklc', '1-3', 'gokan-kklc-1-3-vocabulary.txt')).toEqual({ type: 'kanjiRange', order: 'kklc', range: { first: 1, last: 3 } });
        // A range's or an order's recommended deck, by its file's name (#321).
        expect(await pages().kanjiRangeList('kklc', '1-3', 'gokan-kklc-1-3-recommended-vocabulary.txt')).toEqual({ type: 'kanjiRangeDeck', order: 'kklc', range: { first: 1, last: 3 } });
        expect(pages().kanjiOrderList('kklc', 'gokan-kklc-recommended-vocabulary.txt')).toEqual({ type: 'kanjiOrderDeck', order: 'kklc' });
    });

    it('lists each list\'s file in the entries, beside its first page', async () => {
        const { pageEntries } = pages();
        expect(await pageEntries.vocabJlptDownload()).toEqual([{ level: '5', file: 'gokan-jlpt-n5-vocabulary.txt' }]);
        expect(await pageEntries.vocabFrequencyDownload()).toEqual([{ top: '1000', file: 'gokan-top-1000-words.txt' }]);
        expect(await pageEntries.kanjiJlptDownload()).toEqual([{ level: '5', file: 'gokan-jlpt-n5-kanji.txt' }]);
        expect(await pageEntries.grammarJlptDownload()).toEqual([{ level: '5', file: 'gokan-jlpt-n5-grammar.txt' }]);
        expect(await pageEntries.kanjiOrderDownload()).toContainEqual({ order: 'kklc', file: 'gokan-kklc-vocabulary.txt' });
        expect(await pageEntries.kanjiRangeDownload()).toContainEqual({ order: 'kanji-in-context', range: '1-3', file: 'gokan-kanji-in-context-1-3-vocabulary.txt' });
        expect(await pageEntries.kanjiOrderDownload()).toContainEqual({ order: 'kklc', file: 'gokan-kklc-recommended-vocabulary.txt' });
        expect(await pageEntries.kanjiRangeDownload()).toContainEqual({ order: 'kanji-in-context', range: '1-3', file: 'gokan-kanji-in-context-1-3-recommended-vocabulary.txt' });
    });

    it("writes an order's recommended deck in the deck's order, each word with the step that put it in, and a range's as its steps of it, in the order's deck (#321)", async () => {
        const orderPage = (await pages().kanjiOrderPage('kklc')).props;
        const [range] = orderPage.ranges;
        const rangePage = (await pages().kanjiRangePage('kklc', kanjiRangeSlug(range))).props;
        const whole = await download({ type: 'kanjiOrderDeck', order: 'kklc' });
        const part = await download({ type: 'kanjiRangeDeck', order: 'kklc', range: rangePage.range });
        const lines = (file: string) => file.slice(BYTE_ORDER_MARK.length).split('\n');
        // Every range fills the one deck, with the one tag, so importing range after range builds it.
        for (const file of [whole, part]) {
            expect(lines(file)[2]).toBe('#deck:Gokan::KKLC recommended vocabulary');
            expect(rowsOf(file).every(row => row.at(-1) === 'gokan kklc-recommended-vocabulary')).toBe(true);
        }
        expect(lines(part)[4]).toBe(`# KKLC recommended vocabulary, steps ${range.first} to ${range.last}, from the Gokan dictionary: ${absoluteUrl(urls.kanjiRangePath('kklc', range))}`);
        expect(rowsOf(whole).length).toBe(orderPage.deckWordCount);
        expect(rowsOf(part).length).toBe(rangePage.deckWordCount);
        // The order has one range here, so the range's file is the whole deck.
        expect(firstCells(part)).toEqual(firstCells(whole));
        expect(new Set(firstCells(whole)).size).toBe(rowsOf(whole).length);
        // 学 is step 1: its most common word comes first, at step 1.
        expect(rowsOf(whole)[0].slice(0, 1)).toEqual(['学0']);
        expect(rowsOf(whole)[0][5]).toBe('KKLC 1');
        expect(rowsOf(whole).length).toBeLessThanOrEqual(3 * range.steps.length);
    });

    it('lists in another locale its words with a page there, each with its gloss in it, and no kanji or grammar file', async () => {
        const chinese = pagesOf(memorySource(world).source, 'zh-hans');
        const list: DownloadList = { type: 'vocabJlpt', level: 5 };
        const file = await chinese.listDownload(list, listDownloadFileName(listIdOf(list)));
        expect(file.split('\n')).toContain('# 词\t释义\t读音\t汉字写法\tJLPT\t步骤\t例句\t翻译\t标签');
        expect(rowsOf(file).map(row => [row[0], row[1]])).toEqual([['学1', '想'], ['学生', '想']]);
        await expect(chinese.listDownload({ type: 'kanjiJlpt', level: 5 }, 'gokan-jlpt-n5-kanji.txt')).rejects.toBeInstanceOf(PageNotFound);
        expect(await chinese.pageEntries.vocabJlptDownload()).toEqual([{ level: '5', file: 'gokan-jlpt-n5-vocabulary.txt' }]);
        expect(await chinese.pageEntries.kanjiRangeDownload()).toEqual([]);
    });
});
