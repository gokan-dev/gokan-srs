// Every list page's download (#295): the list as a tab-separated text file Anki imports with no
// settings (its file headers say the separator, the deck, the columns and which one holds the
// tags) and a spreadsheet opens as it is. Pure: lib/server/pages.ts gathers a list's rows in its
// page's order, this writes them. Built with the pages, as static files beside them
// (lib/listDownloadFiles.ts names them), never on request.

import { kanjiOrderSlug, type KanjiOrderId } from '@gokan/dataset-schema';
import { listDownloadFileName } from './listDownloadFiles';
import { kanjiRangeSlug, type LocaleUrls } from './urls';

/** A list with a download: one per list page type, the whole list whatever page links it. */
export type DownloadList =
    | { type: 'vocabJlpt'; level: number }
    | { type: 'vocabFrequency'; top: number }
    | { type: 'kanjiJlpt'; level: number }
    | { type: 'grammarJlpt'; level: number }
    | { type: 'kanjiOrder'; order: KanjiOrderId }
    | { type: 'kanjiRange'; order: KanjiOrderId; range: { first: number; last: number } }
    /** An order's recommended deck (#321, lib/recommendedDeck.ts), and a range's steps of it. */
    | { type: 'kanjiOrderDeck'; order: KanjiOrderId }
    | { type: 'kanjiRangeDeck'; order: KanjiOrderId; range: { first: number; last: number } };

/** The Umami event a download link carries (`data-umami-event`), the list's type beside it, so the funnel shows which lists are taken. */
export const LIST_DOWNLOAD_EVENT = 'list_download';

/** A list's id: its file's name, and the tag its notes carry in Anki ("jlpt-n5-vocabulary"). */
export function listIdOf(list: DownloadList): string {
    switch (list.type) {
        case 'vocabJlpt': return `jlpt-n${list.level}-vocabulary`;
        case 'vocabFrequency': return `top-${list.top}-words`;
        case 'kanjiJlpt': return `jlpt-n${list.level}-kanji`;
        case 'grammarJlpt': return `jlpt-n${list.level}-grammar`;
        case 'kanjiOrder': return `${kanjiOrderSlug(list.order)}-vocabulary`;
        case 'kanjiRange': return `${kanjiOrderSlug(list.order)}-${kanjiRangeSlug(list.range)}-vocabulary`;
        case 'kanjiOrderDeck': return `${kanjiOrderSlug(list.order)}-recommended-vocabulary`;
        case 'kanjiRangeDeck': return `${kanjiOrderSlug(list.order)}-${kanjiRangeSlug(list.range)}-recommended-vocabulary`;
    }
}

/**
 * The list a file's notes belong to in Anki, its deck and its tag: the list itself, but for a range
 * of the recommended deck, which is the order's deck: importing one range after another fills one
 * deck, as the deck was built to be studied.
 */
export function ankiListOf(list: DownloadList): DownloadList {
    return list.type === 'kanjiRangeDeck' ? { type: 'kanjiOrderDeck', order: list.order } : list;
}

/** The list's page (its first, for a list split over pages): what the file credits, and where the file sits. */
export function listPagePath(urls: LocaleUrls, list: DownloadList): string {
    switch (list.type) {
        case 'vocabJlpt': return urls.vocabJlptPath(list.level);
        case 'vocabFrequency': return urls.vocabFrequencyPath(list.top);
        case 'kanjiJlpt': return urls.kanjiJlptPath(list.level);
        case 'grammarJlpt': return urls.grammarJlptPath(list.level);
        case 'kanjiOrder': case 'kanjiOrderDeck': return urls.kanjiOrderPath(list.order);
        case 'kanjiRange': case 'kanjiRangeDeck': return urls.kanjiRangePath(list.order, list.range);
    }
}

/** The download's path: its file, in its list's directory ("/dictionary/vocab/jlpt-n5/gokan-jlpt-n5-vocabulary.txt"). */
export function downloadPath(urls: LocaleUrls, list: DownloadList): string {
    return `${listPagePath(urls, list)}${listDownloadFileName(listIdOf(list))}`;
}

/** The tags every note of a list carries: the dataset's, and its Anki list's id (ankiListOf). */
export function downloadTags(list: DownloadList): string {
    return `gokan ${listIdOf(ankiListOf(list))}`;
}

/** An example sentence and its translation, as a row carries them. */
export interface DownloadExample {
    text: string;
    translation: string;
}

/** One word of a word list's file. */
export interface WordDownloadRow {
    headword: string;
    reading: string;
    /** Its summary gloss, in the file's language. */
    meaning: string;
    /** A word learned in kana's kanji spelling (`secondaryForm`), which the page shows beside its headword. */
    kanjiSpelling?: string;
    jlpt?: number;
    /** The step of a kanji order that unlocks it ("KKLC 212"), when one does. */
    step?: string;
    example?: DownloadExample;
}

/** One kanji of a kanji list's file. */
export interface KanjiDownloadRow {
    character: string;
    meanings: readonly string[];
    on: readonly string[];
    /** As both apps show a kun reading: まな(ぶ). */
    kun: readonly string[];
    /** Its most common words, as its row on the page lists them. */
    words: readonly { word: string; reading?: string; gloss?: string }[];
}

/** One point of a grammar list's file. */
export interface GrammarDownloadRow {
    pattern: string;
    meaning: string;
    example?: DownloadExample;
}

/** The file's column names, in its language (the catalog's `download.columns`). */
export interface DownloadColumns {
    headword: string;
    reading: string;
    meaning: string;
    kanjiSpelling: string;
    jlpt: string;
    step: string;
    example: string;
    translation: string;
    kanji: string;
    meanings: string;
    on: string;
    kun: string;
    words: string;
    pattern: string;
    tags: string;
}

/** A file's columns and rows, in order, before the tags column every file ends with. */
export interface DownloadTable {
    columns: string[];
    rows: string[][];
}

const jlptCell = (level: number | undefined) => (level === undefined ? '' : `N${level}`);

// Every table's second column is its meaning: the file names no note type and no columns, so Anki's
// default import fills Basic's Front and Back from the first two columns, by position (see ankiText).

export function wordTable(rows: readonly WordDownloadRow[], names: DownloadColumns): DownloadTable {
    return {
        columns: [names.headword, names.meaning, names.reading, names.kanjiSpelling, names.jlpt, names.step, names.example, names.translation],
        rows: rows.map(row => [row.headword, row.meaning, row.reading, row.kanjiSpelling ?? '', jlptCell(row.jlpt), row.step ?? '', row.example?.text ?? '', row.example?.translation ?? '']),
    };
}

export function kanjiTable(rows: readonly KanjiDownloadRow[], names: DownloadColumns): DownloadTable {
    const wordCell = ({ word, reading, gloss }: KanjiDownloadRow['words'][number]) => [word, reading, gloss].filter(Boolean).join(' ');
    return {
        columns: [names.kanji, names.meanings, names.on, names.kun, names.words],
        rows: rows.map(row => [row.character, row.meanings.join(', '), row.on.join('、'), row.kun.join('、'), row.words.map(wordCell).join(' / ')]),
    };
}

export function grammarTable(rows: readonly GrammarDownloadRow[], names: DownloadColumns): DownloadTable {
    return {
        columns: [names.pattern, names.meaning, names.example, names.translation],
        rows: rows.map(row => [row.pattern, row.meaning, row.example?.text ?? '', row.example?.translation ?? '']),
    };
}

/** What a file says around its table: the deck Anki files its notes in, and the comment lines crediting the list. */
export interface DownloadFile {
    list: DownloadList;
    /** The deck Anki makes, under one "Gokan" deck ("Gokan::JLPT N5 vocabulary"). */
    deck: string;
    /** Comment lines: the list and its page, the dataset and its licence (CC BY-SA asks for them on every copy). */
    credit: readonly string[];
    table: DownloadTable;
    /** The tags column's name. */
    tagsColumn: string;
}

/**
 * One cell as the file holds it. The file is HTML to Anki (`#html:true`), so `&`, `<` and `>` are
 * escaped; a tab or a line break would start a new cell or row, so it is a space; a cell holding a
 * double quote is quoted, the quote doubled, as Anki and a spreadsheet both read a quoted field.
 */
export function cellText(value: string): string {
    const text = value.replace(/[\t\r\n]+/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return text.includes('"') ? `"${text.replace(/"/g, '""')}"` : text;
}

/** A header's or comment's value: a tab or a line break would end it early, so none is left in. */
const headerText = (value: string) => value.replace(/[\t\r\n]+/g, ' ');

/**
 * What every file starts with: a UTF-8 byte order mark, so a spreadsheet (Excel) opening the file
 * reads it as UTF-8, not in the system's code page. Anki's importer skips it.
 */
export const BYTE_ORDER_MARK = '\uFEFF';

/**
 * The file, after its byte order mark: Anki's file headers (the separator, HTML, the deck and which
 * column holds the tags), the credit and the column names as comment lines (Anki skips a line opening
 * with `#`, a spreadsheet shows it above the table), then one line per row, in the list's order, each
 * ending with its tags. Every line ends with a line feed, the last included.
 *
 * The column names are a comment, never Anki's `#columns:` header: given names, Anki maps columns to
 * the note type's fields by name, and none matches Basic's "Front" and "Back" (nor a translated
 * collection's, "Recto" and "Verso"), so it put the first column on the front and left the back blank
 * (seen in AnkiDroid on 1.77.0's staging). With no names it maps by position, in every language.
 */
export function ankiText(file: DownloadFile): string {
    const columns = [...file.table.columns, file.tagsColumn];
    const tags = downloadTags(file.list);
    const lines = [
        '#separator:tab',
        '#html:true',
        `#deck:${headerText(file.deck)}`,
        `#tags column:${columns.length}`,
        ...file.credit.map(line => `# ${headerText(line)}`),
        `# ${columns.map(headerText).join('\t')}`,
        ...file.table.rows.map(row => [...row.map(cellText), tags].join('\t')),
    ];
    return `${BYTE_ORDER_MARK}${lines.join('\n')}\n`;
}

/**
 * Whether a built page (dist-relative, as its index.html) is a list page, which links its list's
 * download: every page of a JLPT vocabulary, kanji or grammar list or of a most common words list,
 * a kanji order and each of its ranges, in any locale. Checked after every build (check-build).
 */
export function isListPageFile(file: string): boolean {
    if (file !== 'index.html' && !file.endsWith('/index.html')) return false;
    const pagePath = `/${file.slice(0, -'index.html'.length)}`.replace(/^\/zh-hans(?=\/)/, '');
    return /^\/(vocab|kanji|grammar)\/jlpt-n\d\/(\d+\/)?$/.test(pagePath)
        || /^\/vocab\/common\/top-\d+\/(\d+\/)?$/.test(pagePath)
        || /^\/kanji\/orders\/[a-z-]+\/(\d+-\d+\/)?$/.test(pagePath);
}

/** The downloads a built list page links (ListDownload.svelte's lines), in the page's order. */
export function linkedDownloadsOf(html: string): string[] {
    return [...html.matchAll(/<p class="list-download"><a href="([^"]+)"/g)].map(match => match[1]);
}

/** How many downloads a built list page links: a kanji order and each range, its recommended deck and every word (#321); any other list, its list. */
export function expectedDownloadCount(file: string): number {
    return /(^|\/)kanji\/orders\//.test(file) ? 2 : 1;
}
