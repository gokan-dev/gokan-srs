// The dictionary in Simplified Chinese (#170): every word of its chrome and of its titles and
// descriptions, held to the same Messages type as English (./index.ts). Plain, neutral and direct,
// as the English copy is. Its section serves the word pages and the vocabulary lists; a kanji,
// grammar or kanji order page is English's, so the words for those pages here are its titles in
// Chinese for the day the section serves them, and its links to them say they lead to English.

import { headwordOf, lookalikeLine, secondaryForm } from '@gokan/dataset-schema';
import type { GrammarChapter, GrammarPoint, KeigoKind, Kanji, KanjiOrder, LookalikeReason, LookalikeRoute, LookalikeRun, Vocabulary } from '@gokan/dataset-schema';
import { orderNameRun } from '../kanjiOrders';
import type { RomajiSpoken } from '../romaji';
import { fitTitle, searchablePattern, truncate } from '../seo';
import { wordTextSummary } from '../senses';
import type { VocabSummary, WordText } from '../types';
import type { CountedNoun, LinkedText, Messages } from './index';
import { linkedList } from './linkedList';
import { japanese, lookalikeLinkedText } from './lookalikeReason';

// No title carries the site's name (#349): a result already shows it above the title. Each stays
// within Chinese's limit (TITLE_LIMITS, lib/seo.ts: about 30 Chinese characters), a meaning or a
// name cut to the room left (fitTitle).

/** The end of a romaji page's intro, as English's SPOKEN_APART: what tells its words apart when spoken. */
const SPOKEN_APART: Record<RomajiSpoken, string> = {
    readings: '；说话时读音不同。',
    differs: '；说话时靠音调。',
    same: '；说话时只能靠上下文。',
    unknown: '。',
    'partly-differs': '；说话时读音能区分其中一些，其余靠音调。',
    'partly-same': '；说话时读音能区分其中一些，其余只能靠上下文。',
    'partly-unknown': '；说话时读音能区分其中一些。',
};

const jlptLevel = (level: number) => `N${level}`;
const jlptLabel = (level: number) => `JLPT ${jlptLevel(level)}`;

/**
 * The mark on whatever leads to a page served in English only, written once so a rewording reaches
 * every place it shows: beside a section's name, after a link (its parenthesised form), on a tile.
 */
const IN_ENGLISH = '英文';
/** A keigo kind's name: a table's row, and the word a line ends on (いる的谦让语说法). */
const ZH_KEIGO_KINDS: Record<KeigoKind, string> = { sonkeigo: '尊敬语', kenjougo: '谦让语', teineigo: '郑重语', bikago: '美化语' };
const AFTER_LINK = `（${IN_ENGLISH}）`;
const ENGLISH_PAGES = `${IN_ENGLISH}页面`;

/** Numbers grouped as in English (35,872), whatever the machine building the pages. */
const grouped = (n: number) => n.toLocaleString('en');

/** A word's pitch accent in words, for screen readers and a romaji page's rows. */
const pitchAccentWords = (downsteps: readonly number[]) => `音调：${downsteps.map(d => (d === 0 ? '平板型' : `第${d}拍后下降`)).join('，或')}`;

/** How common a word is, by its round top (a word page's facts, a romaji page's rows). */
const frequencyReference = (top: { top: number; beyond: boolean } | null) => (top === null ? '不在词频表中' : top.beyond ? `前 ${grouped(top.top)} 名以外` : `前 ${grouped(top.top)} 个词`);

/** A capped list's disclosure: "再显示 4 个". */
const showMore = (n: number) => `再显示 ${grouped(n)} 个`;

const LOOKALIKE_ROUTE: Record<Exclude<LookalikeRoute, 'reading'>, string> = { visual: '字形相似', identical: '笔画相同', sharedPart: '有相同部件' };

/** One part of a look-alike's reason. */
function lookalikePart(part: LookalikeReason): LookalikeRun[] {
    switch (part.kind) {
        case 'shape': return [{ text: LOOKALIKE_ROUTE[part.route] }];
        case 'reading': return part.readings.length > 0 ? [{ text: '音读相同 ' }, japanese(part.readings.join('、'))] : [{ text: '音读相同' }];
        case 'radical': return part.radical ? [{ text: '部首相同 ' }, japanese(part.radical)] : [{ text: '部首相同' }];
        case 'kanji': return [japanese(part.other), { text: ' 而非 ' }, japanese(part.own)];
        case 'sameSound': return [{ text: '同音 ' }, japanese(part.reading)];
        case 'closeSound': return [{ text: '读音相近' }];
        case 'closeMeaning': return [{ text: '意思相近' }];
    }
}

/** A most common words list's name, by its last rank (lib/frequencyLists.ts). */
const tierLabel = (top: number) => `前 ${grouped(top)} 词`;

const COUNTER: Record<CountedNoun, string> = { word: '个词', stroke: '画', 'grammar point': '个语法点', point: '个语法点', character: '个汉字', kanji: '个汉字', synonym: '个近义词', sentence: '个例句' };

function count(n: number, noun: CountedNoun): string {
    return `${grouped(n)} ${COUNTER[noun]}`;
}

function kanjiRangeHeading(order: KanjiOrder, range: { first: number; last: number }): string {
    return `${order.searchName} 词汇：学完第 ${range.first} 至 ${range.last} 个汉字后能读的词`;
}

/** A word's meaning in Chinese, for its title: its own text's summary, else its first English glosses. */
function meaningOf(vocab: Vocabulary, text: WordText | undefined): string {
    return (text ? wordTextSummary(text) : '') || (vocab.senses[0]?.glosses.slice(0, 2).join(', ') ?? '');
}

export const zhHans: Messages = {
    // The brand as it is, with what it is.
    siteName: 'Gokan 日语词典',
    count,
    kanjiRangeHeading,
    kanjiOrderHeading: order => `${order.searchName} 按汉字进度的词汇表`,
    jlptLabel,
    jlptLevel,
    chrome: {
        skipLink: '跳到正文',
        backToTop: '回到顶部',
        siteTitleWord: '日语词典',
        mainNav: '主导航',
        sections: { vocab: '词汇', kanji: '汉字', grammar: '语法' },
        breadcrumb: '当前位置',
        breadcrumbHome: '词典',
        pageCrumb: page => `第 ${page} 页`,
        crumbs: { kanjiOrders: '学习顺序', search: '搜索' },
        footer: links => [
            '数据来自以 CC BY-SA 许可开放的 ',
            { text: 'gokan-dataset', href: links.dataset },
            `${AFTER_LINK}。想用间隔重复记住这些词，可以试试 `,
            { text: 'Gokan SRS', ...links.srs },
            `${AFTER_LINK}。`,
        ],
        search: { label: '搜索词典', placeholder: '搜索词汇、汉字和语法' },
        hideFurigana: '隐藏注音',
        showFurigana: '显示注音',
        theme: { dark: '使用深色主题', light: '使用浅色主题' },
        play: word => `播放${word}`,
        playSentence: '播放例句',
        voiceCredit: credit => ['语音：', { text: credit.text, lang: 'ja', href: credit.href }, '。'],
        grammarTabs: { label: '浏览语法', level: '按级别', families: '近义语法', curriculum: '课程顺序', conjugations: '活用' },
        inEnglish: IN_ENGLISH,
        languages: '语言',
        pages: '页码',
        allWords: n => `全部 ${grouped(n)} 个词`,
    },
    home: {
        heading: '日语词典',
        lede: `查日语单词的读音、中文释义和例句，或按汉字教材的进度，看每一步能读的词。汉字、语法和学习顺序页面目前只有${IN_ENGLISH}版。`,
        browse: '浏览',
        tiles: {
            vocab: { title: '词汇', meta: '按 JLPT 级别', blurb: '读音、释义、活用和例句。' },
            kanji: kanjiCount => ({ title: '汉字', meta: `${grouped(kanjiCount)} 个汉字 · ${ENGLISH_PAGES}`, blurb: '使用每个汉字的词。' }),
            kanjiOrders: { title: '汉字学习顺序', meta: `KKLC、RTK 等 · ${ENGLISH_PAGES}`, blurb: '按汉字教材的进度，列出每一步能读的词。' },
            grammar: pointCount => ({ title: '语法', meta: `${grouped(pointCount)} 个语法点 · ${ENGLISH_PAGES}`, blurb: '句型、讲解和例句。' }),
        },
        commonWords: '常用词',
        counts: ({ words, kanji, grammar, sentences }) => `${grouped(words)} 个词 · ${grouped(kanji)} 个汉字 · ${grouped(grammar)} 个语法点 · ${grouped(sentences)} 个例句`,
        about: '关于',
        aboutText: links => [
            '本词典基于以 CC BY-SA 许可开放的 ',
            { text: 'gokan-dataset', href: links.dataset },
            `${AFTER_LINK}：日语词条、英文释义和 JLPT 级别来自 JMdict，例句来自 Tatoeba；中文释义来自中文维基词典，中文对应词来自日文维基词典和维基数据，例句的中文翻译来自 Tatoeba；音调来自英文维基词典和 UniDic。想记住查过的词，可以用 `,
            { text: 'Gokan SRS', ...links.srs },
            `${AFTER_LINK}按间隔重复学习。`,
        ],
        studyLists: '学习词表',
        listTiles: {
            vocabJlpt: { title: 'JLPT 词汇', meta: 'N5 至 N1 · Anki 牌组', blurb: '一个级别的所有词，列在一张表里。' },
            kanjiJlpt: { title: 'JLPT 汉字', meta: `N5 至 N1 · ${ENGLISH_PAGES}`, blurb: '一个级别的所有汉字，附常用词。' },
            grammarJlpt: { title: 'JLPT 语法', meta: `N5 至 N1 · ${ENGLISH_PAGES}`, blurb: '一个级别的所有句型，附例句。' },
            frequency: { title: '最常用词', meta: '前 1,000 至 10,000 · Anki 牌组', blurb: '最常见的词，按出现频率排列。' },
        },
        // The app and its screenshots are in English (ENGLISH_PAGES on its button, AFTER_LINK).
        app: {
            heading: '用 Gokan SRS 学习',
            lead: `告诉 Gokan（${ENGLISH_PAGES}）你用的汉字教材和学到哪里，它就安排你能读的词。`,
            shots: {
                'gokan-home-hub': { alt: '手机上 Gokan SRS 主页的截图', caption: '今天的复习和新词。' },
                'gokan-home-grammar-library': { alt: '手机上 Gokan SRS 语法库的截图', caption: '语法库，每个语法点都标出你的学习状态。' },
                'gokan-home-statistics': { alt: '手机上 Gokan SRS 统计页的截图', caption: '你的统计：增长和 JLPT 覆盖率。' },
            },
            action: `试用 Gokan SRS${AFTER_LINK}`,
        },
    },
    appPoints: [
        '输入读音和释义，小的拼写错误可以容忍。',
        '例句朗读，以及语法练习。',
        '按你认识的汉字的顺序学新词。',
    ],
    vocabIndex: {
        intro: wordCount => `${grouped(wordCount)} 个有中文释义的日语单词，附读音和例句。可以浏览 JLPT 词汇表或最常用词表，或直接搜索。`,
        levelBlurbs: {
            5: '日常用词、基础动词和核心词汇。',
            4: '常见的日常词汇，在 N5 的基础上扩展。',
            3: '从初级过渡到中级的词汇。',
            2: '新闻、工作和学习中的词汇。',
            1: '高级和专业词汇。',
        },
        byLevel: '按 JLPT 级别',
        byFrequency: '按使用频率',
        allFrequencyLists: '全部最常用词表',
    },
    frequencyLists: {
        hubHeading: '最常用的日语单词',
        crumb: '最常用的词',
        hubIntro: '日语中最常遇到的词，按使用频率排列，按排名分成几个列表。每个列表只收前一个列表之后的词，所以没有一个词出现在两个列表里。',
        source: source => [
            '排名依据每个词在 ', { text: source, href: 'https://jpdb.io', lang: 'en' },
            ' 的日语媒体语料中出现的频率，与每个词页面上的“常用程度”相同。它也给助词和在这里不算单独词的写法排名，所以一个列表的词比它的排名少。',
        ],
        tierLabel,
        tierMeta: (first, top, wordCount) => `${count(wordCount, 'word')}，排名第\u00a0${grouped(first)}\u00a0至\u00a0${grouped(top)}`,
        tierBlurbs: {
            1_000: '几乎每次对话都会用到的词。从这里开始。',
            2_000: '核心词之外的日常用词。',
            5_000: '加上之前的列表，足以读懂和听懂大部分内容。',
            10_000: '更广的阅读：新闻、小说和工作。',
        },
        heading: (top, page) => `最常用的 ${grouped(top)} 个日语单词${page > 1 ? `，第 ${page} 页` : ''}`,
        intro: (first, top, wordCount) => `使用频率排名第 ${grouped(first)} 至 ${grouped(top)} 的词，按频率排列：${count(wordCount, 'word')}。`,
        earlier: lists => ['排在它们之前的词在', ...linkedList(lists, { between: '、', last: '和' }), '。'],
        range: (first, last) => `本页：表中第 ${grouped(first)} 至 ${grouped(last)} 个词。`,
        otherLists: '其他列表',
        otherListsLead: '其他列表：',
    },
    vocabJlpt: {
        heading: (level, page) => `${jlptLabel(level)} 词汇${page > 1 ? `，第 ${page} 页` : ''}`,
        intro: wordCount => `${grouped(wordCount)} 个词，按使用频率排列。`,
        range: (first, last) => `第 ${grouped(first)} 至 ${grouped(last)} 个词。`,
        otherLevels: '其他级别',
        otherLevelsLead: '其他级别：',
    },
    download: {
        link: '下载为 Anki 或电子表格文件',
        holds: (n, noun) => `全部 ${count(n, noun)}，按此顺序`,
        holdsBySteps: wordCount => `全部 ${count(wordCount, 'word')}，按书中解锁的顺序逐步排列`,
        printCredit: site => `Gokan 词典，${site} · CC\u00a0BY-SA\u00a04.0`,
        deck: list => `Gokan::${list}`,
        fileCredit: (list, url) => [
            `${list}，来自 Gokan 词典：${url}`,
            '数据：gokan-dataset（https://github.com/gokan-dev/gokan-dataset），CC BY-SA 4.0（https://creativecommons.org/licenses/by-sa/4.0/）。',
            '释义来自中文维基词典、日文维基词典、维基数据和 JMdict（EDRDG），例句来自 Tatoeba。',
            '请以相同许可分享，并附上上面页面的链接。',
        ],
        columns: {
            headword: '词', reading: '读音', meaning: '释义', kanjiSpelling: '汉字写法', jlpt: 'JLPT', step: '步骤', example: '例句', translation: '翻译',
            kanji: '汉字', meanings: '释义', on: '音读', kun: '训读', words: '词', pattern: '句型', tags: '标签',
        },
        help: {
            summary: '如何导入 Anki',
            steps: [
                '在 Anki（2.1.55 或更高版本）中，选择“文件”，然后选择“导入”。在 AnkiDroid（2.16 或更高版本）中，打开牌组列表的菜单，然后选择“导入”。',
                '选择下载的文件。分隔符和牌组已经设好，请确认笔记类型为“问答题”（Basic）。',
                '选择“导入”。牌组会出现在 Gokan 下，每张卡片正面是词条，背面是释义。',
            ],
            spreadsheet: '电子表格软件（Excel、LibreOffice）可以直接打开该文件，每行一个词条。',
        },
        recommendedName: order => `${order.label} 推荐词汇`,
        recommendedRangeName: (order, { first, last }) => `${order.label} 推荐词汇，第 ${first} 至 ${last} 步`,
    },
    studyWays: {
        orderHeading: '学习这个顺序',
        rangeHeading: '学习这些步骤',
        app: '在 Gokan SRS 中',
        appOrder: order => ({
            text: ['按 ', orderNameRun(order, 'searchName', 'zh-hans'), ' 的顺序学词汇，从你认识的第一个汉字开始。'],
            action: `开始学习${AFTER_LINK}`,
        }),
        appRange: ({ order, step }) => ({
            text: ['已经学到 ', orderNameRun(order, 'searchName', 'zh-hans'), ` 的第 ${step} 步了？Gokan（${ENGLISH_PAGES}）会从这些汉字能读的词开始。`],
            action: `从第 ${step} 步之后开始`,
        }),
        anki: '在 Anki 中',
        ankiOrder: '同样的顺序，做成固定的牌组，使用你自己的 Anki 设置。',
        ankiRange: ({ first, last }, next) => `第 ${first} 至 ${last} 步，做成固定的牌组。${next ? `第 ${next.first} 至 ${next.last} 步的文件接着它，没有重复的词。` : ''}`,
        deckLink: '推荐牌组',
        deckHolds: wordCount => `${count(wordCount, 'word')}，按 Gokan 教它们的顺序排列`,
        allLink: '所有词',
        allHolds: wordCount => `${count(wordCount, 'word')}，逐步排列，也可用于电子表格`,
        help: '关于文件和导入',
        pace: '请导入你正在学习的范围：这个牌组假设你按书的进度学习汉字。',
        kana: (jlpt, common) => [
            '通常用假名书写的词（', { text: 'この', lang: 'ja' }, '、', { text: 'ここ', lang: 'ja' }, '）不在牌组中：',
            { text: 'JLPT 词汇表', href: jlpt }, '和', { text: '最常用词汇', href: common }, '里有它们。',
        ],
    },
    // The kanji and grammar pages are served in English only for now (#170): their words are ready for when they are.
    grammarJlpt: {
        heading: (level, page) => `${jlptLabel(level)} 语法${page > 1 ? `，第 ${page} 页` : ''}`,
        intro: pointCount => `${count(pointCount, 'grammar point')}，每个附意思和一个例句。`,
        order: chapters => ['按教学顺序逐章排列，所以这个列表也是学习它们的顺序。', { text: '浏览各章', href: chapters }, '。'],
        range: (first, last, chapters) => [`第 ${grouped(first)} 至 ${grouped(last)} 个语法点，按教学顺序排列。`, { text: '浏览各章', href: chapters }, '。'],
        chapter: n => `第 ${n} 章`,
        continued: '（续）',
        variants: '变体形式',
        variantsNote: '每个变体随它所属的语法点一起讲解，不单独成章。',
        tileMeta: pointCount => count(pointCount, 'grammar point'),
        otherLevels: '其他级别的语法',
        otherLevelsLead: '其他级别的语法：',
        sameLevel: level => `${jlptLabel(level)} 词汇和汉字`,
        sameLevelLead: level => `${jlptLevel(level)} 的其他内容：`,
    },
    kanjiJlpt: {
        heading: (level, page) => `${jlptLabel(level)} 汉字${page > 1 ? `，第 ${page} 页` : ''}`,
        intro: kanjiCount => `${count(kanjiCount, 'kanji')}，最常用的在前，每个附意思、读音和至多两个最常用的词。`,
        range: (first, last) => `第 ${grouped(first)} 至 ${grouped(last)} 个汉字。`,
        books: orders => ['KKLC 和 RTK 是每个汉字在《Kodansha Kanji Learner\'s Course》和《Remembering the Kanji》中的步数。', { text: '点击步数，查看学到书中那一步时能读的词', href: orders }, '。'],
        columns: { meanings: '意思和读音', words: '常用词', books: '汉字教材' },
        on: '音读',
        kun: '训读',
        stepLink: '：学到这一步能读的词',
        tilesHeading: '按 JLPT 级别排列的汉字表',
        tilesSupport: '每个汉字附意思、读音、常用词，以及它在 KKLC 和 RTK 中的步数。',
        tileMeta: kanjiCount => count(kanjiCount, 'kanji'),
        jumpLead: '跳到：',
        otherLevels: '其他级别的汉字',
        otherLevelsLead: '其他级别的汉字：',
        sameLevel: level => `${jlptLabel(level)} 词汇和语法`,
        sameLevelLead: level => `${jlptLevel(level)} 的其他内容：`,
    },
    detailTabs: {
        label: '词条内容', dict: '释义', sentences: '例句', synonyms: '近义词', kanji: '汉字', related: '相关词',
        words: '词语', point: '要点', examples: '例句',
    },
    kanji: {
        wordsSearch: { label: '搜索词语', placeholder: '搜索词语', note: englishRows => `英文只搜索前 ${grouped(englishRows)} 个词。` },
    },
    lookalikes: { title: '易混淆的词', showMore, reason: reason => lookalikeLinkedText(lookalikeLine(reason, lookalikePart)) },
    grammar: {
        allExamples: n => `全部 ${grouped(n)} 个例句`,
        examplesSearch: { label: '搜索例句', placeholder: '用英文或日文搜索' },
        howToForm: '构成方法',
        stepLabels: { 'godan': '五段动词', 'ichidan': '一段动词', 'irregular': '不规则动词', 'i-adjective': 'い形容词', 'na-adjective': 'な形容词' },
        dictionaryForm: '辞书形',
    },
    vocab: {
        usuallyKana: '通常写作假名。汉字写法',
        alsoRead: '又读',
        alsoWritten: '也写作',
        pitchAccent: pitchAccentWords,
        sections: {
            meanings: '词义', commonPatterns: '常见搭配', examples: '典型例句', closestSynonyms: '最接近的近义词', sentences: '例句', synonyms: '近义词',
            forms: '活用', kanji: '汉字', related: '相关词', madeOf: '构成', usedIn: '用于', inKeigo: '敬语',
        },
        showAllMeanings: n => `显示全部 ${n} 个英文释义`,
        rareMeanings: n => `罕用和古旧释义（${n}）`,
        showMore,
        showMoreMeanings: n => `再显示 ${n} 个词义`,
        forMeaning: n => `词义 ${n}`,
        synonymsNotListed: n => `另有 ${count(n, 'synonym')}，较不接近，此处未列出。`,
        closeness: { interchangeable: '可以互换', close: '在此义上相近', distinct: '不可互换' },
        // An order's search name is English's (KKLC, Kanji frequency order), marked; its step page is English's, so the link says so.
        kanjiOrder: { label: '汉字顺序', step: (order, step) => [orderNameRun(order, 'searchName', 'zh-hans'), ` 第 ${step} 步${AFTER_LINK}`] },
        howCommon: {
            label: '常用程度',
            bands: { 'Very common': '非常常用', Common: '常用', 'Less common': '较少用', Rare: '罕用' },
            reference: frequencyReference,
        },
        textbooks: '教材',
        search: {
            // A synonym row's text is its English shared meanings and its Japanese: no Chinese to match.
            placeholders: { sentences: '用中文、英文或日文搜索', synonyms: '用英文或日文搜索', related: '用中文、英文或日文搜索' },
            sentences: '搜索例句', synonyms: '搜索近义词', related: '搜索相关词',
        },
        forms: {
            plain: '简体',
            polite: '敬体',
            present: '现在',
            negative: '否定',
            past: '过去',
            pastNegative: '过去否定',
            labels: {
                plain: '简体',
                polite: '敬体',
                negative: '否定',
                'polite-negative': '敬体否定',
                past: '过去',
                'polite-past': '敬体过去',
                'past-negative': '过去否定',
                'polite-past-negative': '敬体过去否定',
                te: 'て形',
                potential: '可能形',
                passive: '被动形',
                causative: '使役形',
                'causative-passive': '使役被动形',
                volitional: '意志形',
                imperative: '命令形',
                ba: '假定形（ば）',
                tara: '条件形（たら）',
                tai: '愿望（たい）',
                teiru: '进行（ている）',
                teru: '进行，口语（てる）',
                adverbial: '副词形',
                nara: '假定形（なら）',
            },
        },
        inKeigo: {
            kinds: {
                sonkeigo: { name: ZH_KEIGO_KINDS.sonkeigo, use: '说别人的动作' },
                kenjougo: { name: ZH_KEIGO_KINDS.kenjougo, use: '说自己的动作' },
                teineigo: { name: ZH_KEIGO_KINDS.teineigo, use: '对听话人' },
                bikago: { name: ZH_KEIGO_KINDS.bikago, use: '说任何人的' },
            },
            formOf: (kind, plain) => [
                ...plain.flatMap(({ word, href }, at): LinkedText => [at === 0 ? '' : at === plain.length - 1 ? '和' : '、', { text: word, lang: 'ja', ...(href ? { href } : {}) }]),
                `的${ZH_KEIGO_KINDS[kind]}说法`,
            ],
            word: kind => ZH_KEIGO_KINDS[kind],
            saidOf: { own: '用于自己一方的家人或团体', others: '用于别人一方的家人或团体' },
            plain: '普通说法',
            own: '自己一方',
            others: '别人一方',
            more: n => `另有 ${n} 个`,
            none: '无',
        },
        kanjiInEnglish: `汉字页面为${IN_ENGLISH}。`,
        credit: sourceNames => `来源：${sourceNames.join('、')}`,
        englishMeaningsSource: 'JMdict（英文释义）',
        sentencesSource: 'Tatoeba',
        // A romaji page is English's only (#278): never on a Chinese page, written for the type.
        sharedRomaji: (romaji, others, more) => [
            '同样读作 ',
            { text: romaji.text, href: romaji.href, lang: 'ja-Latn' },
            '：',
            ...others.flatMap((other, at): LinkedText => [at > 0 ? '、' : '', { text: other.word, href: other.href, lang: 'ja' }, other.gloss ? { text: ` ${other.gloss}`, lang: 'en' } : '']).filter(part => part !== ''),
            ...(more > 0 ? [`，另有 ${more} 个`] : []),
        ],
    },
    romajiPage: {
        heading: romaji => [{ text: romaji, lang: 'ja-Latn' }, ' 的日语词'],
        intro: (n, readings, romaji, spoken) => [
            `${n} 个词读作 `,
            ...readings.flatMap((reading, at): LinkedText => [at > 0 ? '或' : '', { text: reading, lang: 'ja' }]).filter(part => part !== ''),
            `（${romaji}）。书写时靠拼写区分`,
            SPOKEN_APART[spoken],
        ],
        note: ({ jlpt, top, downsteps }) => [...(jlpt ? [jlptLevel(jlpt)] : []), frequencyReference(top), ...(downsteps ? [pitchAccentWords(downsteps)] : [])].join(' · '),
        outro: '每个词的页面有它的释义、例句和汉字。',
    },
    sources: { zhwiktionary: '中文维基词典', jawiktionary: '日文维基词典', wikidata: '维基数据', wikipedia: '维基百科', 'tatoeba-cmn': 'Tatoeba', gokan: 'Gokan' },
    meaningGroups: { definitions: '中文释义', equivalents: '中文对应词', english: '英文释义' },
    searchPage: {
        heading: '搜索',
        noScript: links => [
            '搜索需要 JavaScript。仍然可以浏览',
            { text: '按 JLPT 级别分类的词汇', href: links.vocab },
            '、',
            { text: `汉字${AFTER_LINK}`, href: links.kanji },
            '或',
            { text: `语法点${AFTER_LINK}`, href: links.grammar },
            '。',
        ],
    },
    error: {
        heading: status => (status === 404 ? '找不到页面' : '页面暂时无法显示'),
        explanation: status => (status === 404
            ? '这个地址没有页面。链接可能有误，或者条目已经移动。'
            : '这个页面现在无法显示，请稍后再试。'),
        browse: links => [
            '可以浏览',
            { text: '按 JLPT 级别分类的词汇', href: links.vocab },
            '、',
            { text: `汉字${AFTER_LINK}`, href: links.kanji },
            '或',
            { text: `语法点${AFTER_LINK}`, href: links.grammar },
            '，或者返回',
            { text: '词典首页', href: links.home },
            '。',
        ],
    },
    meta: {
        home() {
            return {
                title: '按你会的汉字查日语词典：KKLC、RTK 和 JLPT',
                description: '免费日语词典，跟着你的汉字教材走：KKLC、RTK 等教材每一步能读的词。附读音、中文释义、JLPT 级别和真实例句。',
            };
        },
        search() {
            return { title: '搜索日语词典', description: '用汉字、假名、罗马字或中文搜索日语词典。' };
        },
        error(status: number) {
            return status === 404
                ? { title: '找不到页面', description: '日语词典中没有这个地址的页面。' }
                : { title: '页面暂时无法显示', description: '日语词典的这个页面暂时无法显示。' };
        },
        // Searched as "思う 意思" or "思う 中文": the word, both spellings, then its meaning in Chinese.
        vocab(vocab: Vocabulary, text?: WordText) {
            const meaning = meaningOf(vocab, text);
            const jlpt = vocab.jlptLevel ? ` | ${jlptLabel(vocab.jlptLevel)}` : '';
            const label = `${headwordOf(vocab)}（${secondaryForm(vocab)}）`;
            const title = fitTitle('zh-hans', { lead: `${label}的中文意思`, joiner: '：', middle: meaning, tail: jlpt });
            const description = meaning
                ? `${label}的中文意思是“${meaning}”。读音、全部释义、JLPT 级别，以及每个词都有链接的例句。`
                : `${label}：日语词条，附读音、释义和例句。`;
            return { title, description };
        },
        kanji(kanji: Kanji, vocabCount: number) {
            const jlpt = kanji.steps.jlpt ? `（${jlptLabel(kanji.steps.jlpt)}）` : '';
            return {
                title: `${kanji.character} 汉字的读音和用法${jlpt}`,
                description: `日语汉字 ${kanji.character}：${count(kanji.strokeCount, 'stroke')}，部件、读音，以及使用它的 ${count(vocabCount, 'word')}。`,
            };
        },
        grammar(point: GrammarPoint) {
            const pattern = searchablePattern(point.title) || point.title;
            return {
                title: fitTitle('zh-hans', { lead: pattern, tail: ` 的意思和用法 | ${jlptLabel(point.jlptLevel)} 语法` }),
                // The pattern as searched, never its "～" (#349).
                description: `${pattern}：${jlptLabel(point.jlptLevel)} 日语语法，附接续、讲解和例句。`,
            };
        },
        vocabIndex(vocabCount: number) {
            return {
                title: '日语词汇词典',
                description: `${grouped(vocabCount)} 个有中文释义的日语单词，附读音、JLPT 级别和例句。可按 JLPT 级别浏览，或直接搜索。`,
            };
        },
        vocabJlpt(level: number, wordCount: number, page = 1) {
            const pageLabel = page > 1 ? `，第 ${page} 页` : '';
            return {
                title: `${jlptLabel(level)} 词汇表（${grouped(wordCount)} 个词）${pageLabel}`,
                description: `${jlptLabel(level)} 词汇表${pageLabel}：${grouped(wordCount)} 个词，按使用频率排列，每个词附读音、中文释义和例句。`,
            };
        },
        vocabCommon(tiers: readonly number[]) {
            return {
                title: `最常用的日语单词：前 ${tiers.join('、')} 词`,
                description: `最常用的日语单词，按使用频率排列，分成 ${tiers.length} 个列表，直到前 ${grouped(tiers[tiers.length - 1] ?? 0)} 个词，每个词附读音、中文释义和 JLPT 级别。`,
            };
        },
        vocabFrequency(first: number, top: number, wordCount: number, page = 1) {
            const pageLabel = page > 1 ? `，第 ${page} 页` : '';
            return {
                title: `最常用的 ${top} 个日语单词（附释义和例句）${pageLabel}`,
                description: `使用频率排名第 ${grouped(first)} 至 ${grouped(top)} 的日语单词${pageLabel}：${count(wordCount, 'word')}，按频率排列，每个词附读音、中文释义、JLPT 级别和例句。`,
            };
        },
        kanjiIndex(kanjiCount: number) {
            return { title: '按 JLPT 级别排列的汉字表', description: `全部 ${grouped(kanjiCount)} 个汉字，按 JLPT 级别分组，附使用每个汉字的词。` };
        },
        kanjiJlpt(level: number, kanjiCount: number, page = 1) {
            const pageLabel = page > 1 ? `，第 ${page} 页` : '';
            return {
                title: `${jlptLabel(level)} 汉字表（${count(kanjiCount, 'kanji')}，附意思和读音）${pageLabel}`,
                description: `${jlptLabel(level)} 全部 ${count(kanjiCount, 'kanji')}${pageLabel}，最常用的在前，每个附意思、音读和训读、至多两个常用词，以及它在 KKLC 和 RTK 中的步数。`,
            };
        },
        kanjiOrders(orders: readonly KanjiOrder[]) {
            const named = orders.slice(0, 2).map(order => order.label).join('、');
            return { title: `按汉字学习顺序排列的词汇：${named}等`, description: `${orders.length} 种汉字学习顺序，列出每一步能读的词。` };
        },
        kanjiOrder(order: KanjiOrder, kanjiCount: number, wordCount: number) {
            return {
                title: `${order.searchName} 按汉字进度的词汇表`,
                description: `${order.searchName}：${grouped(kanjiCount)} 个汉字，每 100 个一组，以及学完每一步后能读的 ${count(wordCount, 'word')}。`,
            };
        },
        kanjiRange(order: KanjiOrder, range: { first: number; last: number }, wordCount: number) {
            return {
                title: kanjiRangeHeading(order, range),
                description: `${order.searchName} 第 ${range.first} 至 ${range.last} 个汉字，以及它们带来的 ${count(wordCount, 'word')}。`,
            };
        },
        grammarIndex(pointCount: number) {
            return { title: '按 JLPT 级别排列的日语语法', description: `全部 ${pointCount} 个日语语法点，从 N5 到 N1，附接续、讲解和例句。` };
        },
        grammarJlpt(level: number, pointCount: number, page = 1) {
            const pageLabel = page > 1 ? `，第 ${page} 页` : '';
            return {
                title: `${jlptLabel(level)} 语法表（${grouped(pointCount)} 个语法点，附例句）${pageLabel}`,
                description: `${jlptLabel(level)} 全部 ${count(pointCount, 'grammar point')}${pageLabel}，每个附意思和一个例句，按教学顺序逐章排列。`,
            };
        },
        grammarFamiliesIndex(familyCount: number) {
            return { title: '日语近义语法比较', description: `${familyCount} 组日语近义语法，每组在单独的页面上比较。` };
        },
        grammarFamily(familyName: string, memberCount: number) {
            return { title: fitTitle('zh-hans', { lead: familyName, tail: '：日语语法比较' }), description: `${familyName}：${memberCount} 个相关的日语语法点并列比较。` };
        },
        grammarChaptersIndex(chapterCount: number, pointCount: number) {
            return { title: `日语语法课程：${chapterCount} 章`, description: `从 N5 到 N1 的语法教学顺序：${chapterCount} 章，共 ${pointCount} 个语法点。` };
        },
        grammarChapter(chapter: GrammarChapter) {
            return { title: fitTitle('zh-hans', { lead: chapter.title, tail: '：语法章节' }), description: `${chapter.title}：本章一起讲解的 ${count(chapter.points.length, 'grammar point')}。` };
        },
        grammarConjugationsIndex(formCount: number, pointCount: number) {
            return { title: '日语动词和形容词活用表', description: `${formCount} 种活用形，共 ${pointCount} 个活用句型，每种附完整的例词表。` };
        },
        romaji(romaji: string, words: readonly VocabSummary[]) {
            const listed = words.map(word => word.word).join('、');
            return { title: fitTitle('zh-hans', { lead: `${romaji} 的日语词`, joiner: '：', middle: listed }), description: `${romaji} 可以是 ${count(words.length, 'word')}：${truncate(listed, 100)}。` };
        },
    },
};
