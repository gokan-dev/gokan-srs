import { describe, expect, it } from 'vitest';
import { messagesFor } from './messages';
import { ankiListOf, ankiText, BYTE_ORDER_MARK, cellText, downloadPath, downloadTags, expectedDownloadCount, grammarTable, isListPageFile, kanjiTable, linkedDownloadsOf, listIdOf, wordTable, type DownloadList } from './listDownload';
import { isListDownloadFile } from './listDownloadFiles';
import { BASE_PATH } from './site';
import { localeUrls } from './urls';

const columns = messagesFor('en').download.columns;

describe('listDownload', () => {
    const lists: DownloadList[] = [
        { type: 'vocabJlpt', level: 5 },
        { type: 'vocabFrequency', top: 1000 },
        { type: 'kanjiJlpt', level: 3 },
        { type: 'grammarJlpt', level: 2 },
        { type: 'kanjiOrder', order: 'kanjiInContext' },
        { type: 'kanjiRange', order: 'rtk', range: { first: 1, last: 100 } },
        { type: 'kanjiOrderDeck', order: 'kklc' },
        { type: 'kanjiRangeDeck', order: 'kklc', range: { first: 101, last: 200 } },
    ];

    it('puts each list\'s file in its list\'s directory, named after the list', () => {
        const urls = localeUrls('en');
        expect(lists.map(list => downloadPath(urls, list))).toEqual([
            `${BASE_PATH}/vocab/jlpt-n5/gokan-jlpt-n5-vocabulary.txt`,
            `${BASE_PATH}/vocab/common/top-1000/gokan-top-1000-words.txt`,
            `${BASE_PATH}/kanji/jlpt-n3/gokan-jlpt-n3-kanji.txt`,
            `${BASE_PATH}/grammar/jlpt-n2/gokan-jlpt-n2-grammar.txt`,
            `${BASE_PATH}/kanji/orders/kanji-in-context/gokan-kanji-in-context-vocabulary.txt`,
            `${BASE_PATH}/kanji/orders/rtk/1-100/gokan-rtk-1-100-vocabulary.txt`,
            `${BASE_PATH}/kanji/orders/kklc/gokan-kklc-recommended-vocabulary.txt`,
            `${BASE_PATH}/kanji/orders/kklc/101-200/gokan-kklc-101-200-recommended-vocabulary.txt`,
        ]);
        expect(downloadPath(localeUrls('zh-hans'), lists[0])).toBe(`${BASE_PATH}/zh-hans/vocab/jlpt-n5/gokan-jlpt-n5-vocabulary.txt`);
        // Every name is one the routes' matcher accepts, and no two lists share one.
        expect(lists.every(list => isListDownloadFile(downloadPath(urls, list).split('/').pop() ?? ''))).toBe(true);
        expect(new Set(lists.map(listIdOf)).size).toBe(lists.length);
    });

    it('escapes what Anki reads as HTML, keeps a cell on its line, quotes a cell with a double quote', () => {
        expect(cellText('to eat')).toBe('to eat');
        expect(cellText('R&D <b>')).toBe('R&amp;D &lt;b&gt;');
        expect(cellText('one\ttwo\r\nthree')).toBe('one two three');
        expect(cellText('"Hello," he said.')).toBe('"""Hello,"" he said."');
    });

    it('writes Anki\'s headers, the credit as comments, then a row per entry in order, each with its tags', () => {
        const list: DownloadList = { type: 'vocabJlpt', level: 5 };
        const text = ankiText({
            list,
            deck: 'Gokan::JLPT N5 vocabulary',
            credit: ['JLPT N5 vocabulary', 'https://gokan-srs.com/dictionary/vocab/jlpt-n5/'],
            tagsColumn: columns.tags,
            table: wordTable([
                { headword: '食べる', reading: 'たべる', meaning: 'to eat', jlpt: 5, step: 'KKLC 300', example: { text: 'パンを食べる。', translation: 'I eat bread.' } },
                { headword: 'する', reading: 'する', meaning: 'to do', kanjiSpelling: '為る' },
            ], columns),
        });
        // A byte order mark first, so a spreadsheet reads the file as UTF-8.
        expect(text.charAt(0)).toBe('\uFEFF');
        expect(BYTE_ORDER_MARK).toBe('\uFEFF');
        expect(text.slice(1).split('\n')).toEqual([
            '#separator:tab',
            '#html:true',
            '#deck:Gokan::JLPT N5 vocabulary',
            '#tags column:9',
            '# JLPT N5 vocabulary',
            '# https://gokan-srs.com/dictionary/vocab/jlpt-n5/',
            '# Headword\tMeaning\tReading\tKanji spelling\tJLPT\tStep\tExample\tTranslation\tTags',
            '食べる\tto eat\tたべる\t\tN5\tKKLC 300\tパンを食べる。\tI eat bread.\tgokan jlpt-n5-vocabulary',
            'する\tto do\tする\t為る\t\t\t\t\tgokan jlpt-n5-vocabulary',
            '',
        ]);
        expect(downloadTags(list)).toBe('gokan jlpt-n5-vocabulary');
    });

    it('gives each kind of list its columns, a cell per column', () => {
        const kanji = kanjiTable([{ character: '学', meanings: ['study', 'learning'], on: ['ガク'], kun: ['まな(ぶ)'], words: [{ word: '学生', reading: 'がくせい', gloss: 'student' }, { word: '大学', reading: 'だいがく' }] }], columns);
        expect(kanji.columns).toEqual(['Kanji', 'Meanings', 'On', 'Kun', 'Words']);
        expect(kanji.rows).toEqual([['学', 'study, learning', 'ガク', 'まな(ぶ)', '学生 がくせい student / 大学 だいがく']]);
        const grammar = grammarTable([{ pattern: '～てもいい', meaning: 'may, it is OK to', example: { text: '入ってもいいですか。', translation: 'May I come in?' } }, { pattern: '～ば', meaning: 'if' }], columns);
        expect(grammar.columns).toEqual(['Pattern', 'Meaning', 'Example', 'Translation']);
        expect(grammar.rows).toEqual([['～てもいい', 'may, it is OK to', '入ってもいいですか。', 'May I come in?'], ['～ば', 'if', '', '']]);
    });

    it('puts the meaning second in every kind of list, the Back of a card Anki\'s default import makes by position', () => {
        const second = (table: { columns: string[] }) => table.columns[1];
        expect(second(wordTable([], columns))).toBe(columns.meaning);
        expect(second(kanjiTable([], columns))).toBe(columns.meanings);
        expect(second(grammarTable([], columns))).toBe(columns.meaning);
    });

    it('tells a list page from the other built pages, in any locale, and reads the download it links', () => {
        const lists = ['vocab/jlpt-n5/index.html', 'vocab/jlpt-n1/3/index.html', 'zh-hans/vocab/jlpt-n5/2/index.html', 'vocab/common/top-1000/index.html', 'zh-hans/vocab/common/top-5000/2/index.html',
            'kanji/jlpt-n2/index.html', 'grammar/jlpt-n3/2/index.html', 'kanji/orders/kanji-in-context/index.html', 'kanji/orders/kklc/1-100/index.html'];
        const others = ['index.html', 'vocab/index.html', 'vocab/1589350/index.html', 'vocab/common/index.html', 'kanji/orders/index.html', 'kanji/学/index.html',
            'grammar/index.html', 'grammar/n5-001/index.html', 'vocab/jlpt-n5/gokan-jlpt-n5-vocabulary.txt'];
        expect(lists.filter(isListPageFile)).toEqual(lists);
        expect(others.filter(isListPageFile)).toEqual([]);
        expect(linkedDownloadsOf('<p>5 words.</p><p class="list-download"><a href="/dictionary/vocab/jlpt-n5/gokan-jlpt-n5-vocabulary.txt" download>Download</a></p>')).toEqual(['/dictionary/vocab/jlpt-n5/gokan-jlpt-n5-vocabulary.txt']);
        expect(linkedDownloadsOf('<p class="list-download"><a href="/a.txt" download>A</a></p><p class="list-download"><a href="/b.txt" download>B</a></p>')).toEqual(['/a.txt', '/b.txt']);
        expect(linkedDownloadsOf('<p>5 words.</p>')).toEqual([]);
        // A kanji order and each range link their recommended deck and every word (#321), any other list page its list.
        expect(lists.map(expectedDownloadCount)).toEqual([1, 1, 1, 1, 1, 1, 1, 2, 2]);
    });

    it("files a range of the recommended deck in its order's deck, with its tag, and every other list in its own (#321)", () => {
        const range: DownloadList = { type: 'kanjiRangeDeck', order: 'kklc', range: { first: 101, last: 200 } };
        expect(ankiListOf(range)).toEqual({ type: 'kanjiOrderDeck', order: 'kklc' });
        expect(downloadTags(range)).toBe('gokan kklc-recommended-vocabulary');
        expect(downloadTags({ type: 'kanjiOrderDeck', order: 'kklc' })).toBe('gokan kklc-recommended-vocabulary');
        const everyWord: DownloadList = { type: 'kanjiRange', order: 'kklc', range: { first: 101, last: 200 } };
        expect(ankiListOf(everyWord)).toBe(everyWord);
        expect(downloadTags(everyWord)).toBe('gokan kklc-101-200-vocabulary');
    });
});
