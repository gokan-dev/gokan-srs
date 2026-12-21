import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { frequencyRanks, kanjiOrder, keigoTableOf, type Sense, type Sentence, type VocabSynonym } from '@gokan/dataset-schema';
import { keigoSet } from '@gokan/dataset-schema/testing/keigo';
import { appLinkPlacements, sentence, vocabulary, wordText } from '../test/fixtures';
import Localized from '../test/Localized.svelte';
import type { ServedLocale } from '../lib/locale';
import type { Lookalike } from '../lib/lookalikes';
import type { VocabPageProps } from '../lib/pageProps';
import { wordSynonyms } from '../lib/synonyms';
import type { VocabSummary } from '../lib/types';
import VocabPage from './VocabPage.svelte';

const synonym = (id: string): VocabSynonym => ({ id, relation: 'confusable', shared: ['think'], w: [`${id}字`], r: [`${id}よみ`], f: 100 });
const word = (id: string): VocabSummary => ({ id, word: `${id}字`, gloss: id });
const sentences = (n: number): Sentence[] => Array.from({ length: n }, (_, i) => sentence({ id: `s${i}` }));

/** A word page's props: 思う with `n` of each row the searchable sections list. */
function props(n: number, chinese = false): VocabPageProps {
    const vocab = vocabulary({ synonyms: Array.from({ length: n }, (_, i) => synonym(`${i + 100}`)) });
    const list = sentences(n);
    return {
        vocab, orderStep: null, components: Array.from({ length: n }, (_, i) => word(`${i + 200}`)), parents: [], sentences: list,
        synonyms: wordSynonyms(vocab, () => true),
        lookalikes: [],
        voice: null,
        ...(chinese ? {
            text: wordText(),
            translations: Object.fromEntries(list.map(s => [s.id, { lang: 'zh-hans' as const, text: '我也这么想。', source: { source: 'tatoeba-cmn', ref: s.id } }])),
            withoutPage: { words: [], kanji: [] },
        } : {}),
    };
}
/** The page's markup, without Svelte's hydration comments. */
const html = (locale: ServedLocale, pageProps: VocabPageProps) => render(Localized<VocabPageProps>, { props: { locale, page: VocabPage, props: pageProps } }).body.replace(/<!--.*?-->/g, '');
/** The markup of the element with this id, up to the next section's. */
const sectionOf = (body: string, id: string, next: string) => body.slice(body.indexOf(`id="${id}"`), body.indexOf(`id="${next}"`));

describe('VocabPage', () => {
    // おる: humble of いる in its first two senses, not in "to dare"; いらっしゃる, honorific, has no page here.
    const keigoSense = (gloss: string, rawTags: string[]): Sense => ({ pos: ['v5r'], misc: { rawTags }, glosses: [gloss], related: { compounds: [] } });
    const oru = vocabulary({
        id: 'oru', usuallyKana: true, writtenForm: { kanji: '居る', alternatives: [], containedKanji: ['居'] }, reading: { primary: 'おる', alternatives: [] },
        senses: [keigoSense('to be', ['hum', 'uk']), keigoSense('to be ...-ing', []), keigoSense('to dare', ['derog'])],
        keigo: [{ senses: [0, 1], kind: 'kenjougo', plain: [{ id: 'iru', senses: [0], w: ['居る'], r: ['いる'], u: true, others: [{ id: 'irassharu', senses: [0], kind: 'sonkeigo', w: ['居らっしゃる'], r: ['いらっしゃる'], u: true }] }] }],
    });
    const keigoProps = (chinese: boolean): VocabPageProps => ({ ...props(0, chinese), vocab: oru, keigo: { table: keigoTableOf(oru, frequencyRanks([])), unlinked: ['irassharu'] } });

    it('names a keigo word\'s plain word under each sense it covers, in place of its register label, and its set as a table', () => {
        const body = html('en', keigoProps(false));
        const meanings = body.slice(body.indexOf('<h2>Meanings</h2>'), body.indexOf('id="keigo"'));
        const senses = meanings.split('<li>').slice(1);
        expect(senses.map(sense => sense.includes('Humble form of <a href="/dictionary/vocab/iru/" lang="ja">いる</a>'))).toEqual([true, true, false]);
        expect(meanings).not.toContain('sense-label">Humble');
        const table = body.slice(body.indexOf('id="keigo"'));
        expect(table).toContain('<h2>In keigo</h2>');
        // The page's word bold and unlinked, a word with no page shown without a link.
        expect(table).toContain('<strong>おる</strong>');
        expect(table).toContain('<span>いらっしゃる</span>');
        expect(table).toMatch(/Honorific<small>what others do<\/small>/);
    });

    it('says the keigo line in the page\'s language under an English sense on a Chinese page', () => {
        const body = html('zh-hans', keigoProps(true));
        expect(body).toContain('<p class="meta keigo-line" lang="zh-Hans"><a href="/dictionary/zh-hans/vocab/iru/" lang="ja">いる</a>的谦让语说法</p>');
        expect(body).toContain('<h2>敬语</h2>');
    });

    // 行く has four humble forms: another word's cell shows three, then "+1 more"; いる has none, an empty cell.
    const irassharu = vocabulary(keigoSet.irassharu);
    const iku = vocabulary(keigoSet.iku);
    const tableOf = (vocab: typeof iku) => {
        const body = html('en', { ...props(0), vocab, keigo: { table: keigoTableOf(vocab, keigoSet.ranks), unlinked: [] } });
        return body.slice(body.indexOf('id="keigo"'));
    };
    /** The markup of the table row headed by this kind's name. */
    const rowOf = (table: string, name: string) => table.split('<tr').find(row => row.includes(`rowheader">${name}`)) ?? '';

    it('cuts another word\'s keigo cell to three words, "+N more" linking its plain word\'s page, and says an empty cell', () => {
        const table = tableOf(irassharu);
        const humbleRow = rowOf(table, 'Humble');
        const ikuCell = humbleRow.split('<td').at(-1) ?? '';
        expect([...ikuCell.matchAll(/<a href="[^"]*"[^>]*>([^<]*)<\/a>/g)].map(m => m[1])).toEqual(['参る', '伺う', '参じる', '+1 more']);
        expect(ikuCell).toContain('<a href="/dictionary/vocab/iku/">+1 more</a>');
        expect(humbleRow.split('<td')[1]).toContain('<span aria-hidden="true">-</span><span class="visually-hidden">None</span>');
        expect(rowOf(table, 'Honorific')).toContain('<strong>いらっしゃる</strong>');
        expect(table).not.toContain('>いらっしゃる</a>');
    });

    it('lists every form in the page\'s own column, with no "+N more", when the page\'s word is the plain word', () => {
        const table = tableOf(iku);
        expect([...rowOf(table, 'Humble').matchAll(/<a href="[^"]*"[^>]*>([^<]*)<\/a>/g)].map(m => m[1])).toEqual(['参る', '伺う', '参じる', '参上']);
        expect(table).not.toContain('more');
        expect(rowOf(table, 'Plain')).toContain('<strong>行く</strong>');
    });

    it('has no keigo line or table on a word with no keigo', () => {
        const body = html('en', props(0));
        expect(body).not.toContain('keigo');
    });

    it('shows each sentence once on the full page, with one furigana toggle: Sentences starts after the Examples it ships, those rows tab-only', () => {
        const toggles = (body: string) => body.match(/<button class="button" type="button" data-furigana-toggle/g)?.length;
        const fullPageToggles = (body: string) => toggles(body.replace(/<span class="detail-preview"><button[^>]*data-furigana-toggle[^>]*>[^<]*<\/button><\/span>/g, ''));
        const many = html('en', props(12));
        const examples = /<section class="[^"]*"><div class="section-head"><h2>Examples<\/h2>.*?<\/section>/s.exec(many)?.[0] ?? '';
        expect(examples).toMatch(/<section class="section"><div class="section-head"><h2>Examples<\/h2>/);
        expect(examples.match(/<li>/g)?.length).toBe(2);
        const rows = Array.from(sectionOf(many, 'sentences', 'synonyms').matchAll(/<li( class="detail-preview")?>/g), match => match[1] !== undefined);
        expect(rows.slice(0, 3)).toEqual([true, true, false]);
        expect([toggles(many), fullPageToggles(many)]).toEqual([2, 1]);
        // Nothing in Sentences past them: Sentences lists them, and Examples is the tab-only one.
        const few = html('en', props(2));
        expect(few).toMatch(/<section class="section detail-preview"><div class="section-head"><h2>Examples<\/h2>/);
        expect(sectionOf(few, 'sentences', 'synonyms')).not.toContain('detail-preview');
        expect(fullPageToggles(few)).toBe(1);
    });

    it("states the kanji order step the word comes in at in its header facts, linking that step on its range page, in each locale (#327)", () => {
        const at = { order: kanjiOrder('kklc'), step: 212, orderLength: 2300 };
        const facts = (body: string) => /<dl class="entry-facts">([\s\S]*?)<\/dl>/.exec(body)?.[1] ?? '';
        const english = facts(html('en', { ...props(0), orderStep: at }));
        expect(english).toContain('<div><dt>Kanji order</dt><dd><a href="/dictionary/kanji/orders/kklc/201-300/#step-212"><span>KKLC step 212</span></a></dd></div>');
        // Kanji order pages are English's: a Chinese page links English's, marked.
        const chinese = facts(html('zh-hans', { ...props(0, true), orderStep: at }));
        expect(chinese).toContain('<div><dt>汉字顺序</dt><dd><a href="/dictionary/kanji/orders/kklc/201-300/#step-212"');
        // The order's name is English, marked; the link says it leads to an English page.
        expect(chinese).toContain('><span><span lang="en">KKLC</span> 第 212 步（英文）</span></a>');
        // Between How common and Textbooks.
        expect(english.indexOf('Kanji order')).toBeGreaterThan(english.indexOf('How common'));
        expect(facts(html('en', props(0)))).not.toContain('Kanji order');
    });

    it('names a fallback order by its search name, never a label that reads as a rank or a level (#327)', () => {
        // A word only the frequency order unlocks: "Frequency step 1873" beside How common would read as a rank.
        const at = { order: kanjiOrder('frequency'), step: 1873, orderLength: 2500 };
        const facts = (body: string) => /<dl class="entry-facts">([\s\S]*?)<\/dl>/.exec(body)?.[1] ?? '';
        const english = facts(html('en', { ...props(0), orderStep: at }));
        expect(english).toContain('<a href="/dictionary/kanji/orders/frequency/1801-1900/#step-1873"><span>Kanji frequency order step 1873</span></a>');
        expect(english).not.toContain('Frequency step');
        const chinese = facts(html('zh-hans', { ...props(0, true), orderStep: at }));
        expect(chinese).toContain('><span><span lang="en">Kanji frequency order</span> 第 1873 步（英文）</span></a>');
    });

    it('has no way into the app but the footer\'s, in each locale (#327)', () => {
        const at = { order: kanjiOrder('kklc'), step: 212, orderLength: 2300 };
        for (const locale of ['en', 'zh-hans'] as const) expect(appLinkPlacements(html(locale, { ...props(3, locale !== 'en'), orderStep: at }))).toEqual(['footer']);
    });

    it('shows a section search only past one page, as the app does, with a placeholder in each locale', () => {
        for (const locale of ['en', 'zh-hans'] as const) {
            expect(html(locale, props(3, locale !== 'en'))).not.toContain('data-section-search=');
            const many = html(locale, props(12, locale !== 'en'));
            expect(many.match(/data-section-search=/g)?.length).toBe(3);
            for (const [, placeholder] of many.matchAll(/data-section-search=[^]*?placeholder="([^"]*)"/g)) expect(placeholder.trim()).not.toBe('');
        }
    });

    it("says each section search's languages: on a Chinese page, Synonyms (English meanings, Japanese words) does not claim Chinese", () => {
        const placeholders = (locale: ServedLocale) => Array.from(html(locale, props(12, locale !== 'en')).matchAll(/data-section-search=[^]*?placeholder="([^"]*)"/g), match => match[1]);
        expect(placeholders('en')).toEqual(Array(3).fill('English or Japanese'));
        expect(placeholders('zh-hans')).toEqual(['用中文、英文或日文搜索', '用英文或日文搜索', '用中文、英文或日文搜索']);
    });

    it("credits the Tatoeba sentences Dict's Examples show, in Dict, as Sentences credits its own", () => {
        const body = html('zh-hans', props(3, true));
        expect(sectionOf(body, 'dict', 'sentences')).toContain('source-credit');
        expect(sectionOf(body, 'dict', 'sentences')).toContain('Tatoeba');
    });

    it('lists the word\'s common patterns under Meanings, each with its sentence count, in each locale', () => {
        const withPatterns = (chinese: boolean): VocabPageProps => ({ ...props(0, chinese), vocab: vocabulary({ patterns: [{ text: '不思議に思う', sentences: 36 }, { text: '年を取る', sentences: 1 }] }) });
        const body = html('en', withPatterns(false));
        expect(body).toContain('<h2>Common patterns</h2>');
        expect(body).toMatch(/<li><span lang="ja">不思議に思う<\/span> <span class="meta">36 sentences<\/span><\/li>/);
        expect(body).toContain('1 sentence<');
        expect(body.indexOf('Common patterns')).toBeGreaterThan(body.indexOf('<h2>Meanings</h2>'));
        expect(html('zh-hans', withPatterns(true))).toContain('36 个例句');
        expect(html('en', props(0))).not.toContain('Common patterns');
    });

    it('draws Closest synonyms as rows once a pair has a nuance line: the word over its line, each Japanese run marked', () => {
        const vocab = vocabulary({ synonyms: [{ ...synonym('100'), relation: 'interchangeable', nuance: 'One is plain, while 思う is 気がする.' }, synonym('101')] });
        const body = html('en', { ...props(0), vocab, synonyms: wordSynonyms(vocab, () => true) });
        const closest = body.slice(body.indexOf('<h2>Closest synonyms</h2>'));
        expect(closest).toMatch(/^<h2>Closest synonyms<\/h2>\s*<ul class="nuance-list">/);
        expect(closest).toContain('<span class="nuance-line">One is plain, while <span lang="ja">思う</span> is <span lang="ja">気がする</span>.</span>');
        expect(closest).toContain('<span lang="ja">101字</span><span lang="ja" class="nuance-reading">101よみ</span></span></a>');
        // Without a nuance line the section keeps its word list rows.
        expect(html('en', props(2))).not.toContain('nuance-list');
    });

    it("gives a synonym row its shared meanings as its gloss and its closeness as a note a search does not read", () => {
        const row = /<li><a [^>]*>100字<span>100よみ<\/span>(.*?)<\/a><\/li>/.exec(html('en', props(1)))?.[1];
        expect(row).toBe('<span lang="en">think</span><small lang="en">≈ Close in this sense</small>');
    });

    describe('Do not confuse with', () => {
        // 意思's look-alikes: 意志 with a page in each language, 意図 with none in Chinese, 意味 with none at all.
        const lookalikes: Lookalike[] = [
            { row: { id: '1', word: '意志', reading: 'いし', gloss: 'will' }, linked: true, reason: [{ kind: 'kanji', other: '志', own: '思' }, { kind: 'sameSound', reading: 'いし' }, { kind: 'closeMeaning' }] },
            { row: { id: '2', word: '意図', reading: 'いと', gloss: 'intention' }, linked: false, reason: [{ kind: 'kanji', other: '図', own: '思' }] },
            { row: { id: '3', word: '意味', reading: 'いみ' }, linked: false, reason: [{ kind: 'kanji', other: '味', own: '思' }, { kind: 'closeSound' }] },
            { row: { id: '4', word: '意見', reading: 'いけん', gloss: 'opinion' }, linked: true, reason: [{ kind: 'kanji', other: '見', own: '思' }] },
        ];
        const sectionIn = (body: string, title: string) => body.slice(body.indexOf(`<h2>${title}</h2>`), body.indexOf('</section>', body.indexOf(`<h2>${title}</h2>`)));

        it('sits in Dict right after Closest synonyms, its first rows each saying why, the rest in a disclosure', () => {
            const body = html('en', { ...props(2), lookalikes });
            expect(body.indexOf('<h2>Closest synonyms</h2>')).toBeLessThan(body.indexOf('<h2>Do not confuse with</h2>'));
            expect(body.indexOf('<h2>Do not confuse with</h2>')).toBeLessThan(body.indexOf('id="sentences"'));
            const section = sectionIn(body, 'Do not confuse with');
            expect(section).toContain('lang="ja">意志<span>いし</span><span lang="en">will</span><small lang="en"><span lang="ja">志</span> instead of <span lang="ja">思</span> · same sound <span lang="ja">いし</span> · close in meaning</small></a></li>');
            expect(section).toMatch(/<summary>Show 1 more<\/summary>\s*<ul class="entry-list"><li><a [^>]*>意見/);
        });

        it('shows a word the page cannot link unlinked, with its gloss when the dictionary has one', () => {
            const section = sectionIn(html('en', { ...props(0), lookalikes }), 'Do not confuse with');
            expect(section).toContain('<li><div lang="ja">意図<span>いと</span><span lang="en">intention</span><small lang="en"><span lang="ja">図</span> instead of <span lang="ja">思</span></small></div></li>');
            expect(section).toContain('<li><div lang="ja">意味<span>いみ</span><span lang="en"></span><small lang="en"><span lang="ja">味</span> instead of <span lang="ja">思</span> · similar sound</small></div></li>');
        });

        it("says its title and reasons in the Chinese catalog's words, a meaning with no Chinese text in English", () => {
            // A row's gloss in the page's language, as lib/server/pages.ts adds it (inLanguageOf) to a word with a page in it.
            const chinese = lookalikes.map((lookalike, index) => (index === 0 ? { ...lookalike, row: { ...lookalike.row, localGloss: '意志' } } : lookalike));
            const section = sectionIn(html('zh-hans', { ...props(0, true), lookalikes: chinese }), '易混淆的词');
            expect(section).toContain('意志<span>いし</span><span lang="zh-Hans">意志</span><small lang="zh-Hans"><span lang="ja">志</span> 而非 <span lang="ja">思</span> · 同音 <span lang="ja">いし</span> · 意思相近</small>');
            expect(section).toContain('意図<span>いと</span><span lang="en">intention</span>');
            expect(section).toContain('<summary>再显示 1 个</summary>');
        });

        it('has no section for a word with no look-alikes', () => {
            expect(html('en', props(2))).not.toContain('Do not confuse with');
        });
    });

    it("puts the romaji right after the primary reading, before the other readings (#278): 日本 にほん nihon also にっぽん", () => {
        const page: VocabPageProps = { ...props(0), vocab: vocabulary({ writtenForm: { kanji: '日本', alternatives: [], containedKanji: ['日', '本'] }, reading: { primary: 'にほん', alternatives: ['にっぽん'] } }), romaji: { reading: 'nihon', shared: null } };
        const line = /<div class="entry-line">(.*?)<\/div>/s.exec(html('en', page))?.[1] ?? '';
        expect(line.indexOf('にほん')).toBeGreaterThan(-1);
        expect(line.indexOf('にほん')).toBeLessThan(line.indexOf('nihon'));
        expect(line.indexOf('nihon')).toBeLessThan(line.indexOf('にっぽん'));
        // No separator before the other readings: the line's gap separates, and a wrapped line would open on a dot.
        const also = /<p class="entry-sub entry-also">(.*?)<\/p>/s.exec(line)?.[1].replace(/<[^>]*>/g, '') ?? '';
        expect(also).toBe('also にっぽん');
    });

    it('names each other word read the same by its first gloss term, its note dropped (#278): 撮る to take', () => {
        const other = (id: string, gloss: string): VocabSummary => ({ id, word: id, gloss });
        const page: VocabPageProps = { ...props(0), romaji: { reading: 'toru', shared: { romaji: 'toru', others: [other('撮る', 'to take (a photograph); to snap'), other('採る', 'to adopt (a method, proposal, etc.)')] } } };
        const shared = /<p class="meta entry-romaji-shared">(.*?)<\/p>/s.exec(html('en', page))?.[1].replace(/<[^>]*>/g, '') ?? '';
        expect(shared).toBe('Also read toru: 撮る to take, 採る to adopt');
    });

    it('keeps the note where the first gloss terms would name two words alike (#278): 撮る and 執る are not "to take" on 取る\'s page', () => {
        const other = (id: string, gloss: string): VocabSummary => ({ id, word: id, gloss });
        const vocab = vocabulary({ writtenForm: { kanji: '取る', alternatives: [], containedKanji: ['取'] }, reading: { primary: 'とる', alternatives: [] }, senses: [{ pos: ['v5r'], misc: { rawTags: [] }, glosses: ['to take', 'to pick up'], related: { compounds: [] } }] });
        const others = [other('撮る', 'to take (a photograph)'), other('執る', 'to take (trouble)'), other('採る', 'to adopt (a method, proposal, etc.)')];
        const page: VocabPageProps = { ...props(0), vocab, romaji: { reading: 'toru', shared: { romaji: 'toru', others } } };
        const shared = /<p class="meta entry-romaji-shared">(.*?)<\/p>/s.exec(html('en', page))?.[1].replace(/<[^>]*>/g, '') ?? '';
        expect(shared).toBe('Also read toru: 撮る to take (a photograph), 執る to take (trouble), 採る to adopt');
    });

    describe('Forms', () => {
        const word = (kanji: string, reading: string, pos: string[]): VocabPageProps => ({
            ...props(3),
            vocab: vocabulary({ writtenForm: { kanji, alternatives: [], containedKanji: [] }, reading: { primary: reading, alternatives: [] }, senses: [{ pos, misc: { rawTags: [] }, glosses: ['quiet'], related: { compounds: [] } }] }),
        });
        /** The row labels of the Forms table's second list (the forms after the grid). */
        const otherRows = (body: string) => Array.from((/<tbody class="forms-other"[^>]*>.*?<\/tbody>/s.exec(sectionOf(body, 'forms', 'sentences'))?.[0] ?? '').matchAll(/<th scope="row"[^>]*>([^<]*)<\/th>/g), match => match[1]);

        it('sits in Dict right under Examples, with no tab of its own', () => {
            const body = html('en', word('静か', 'しずか', ['adj-na', 'n']));
            const dict = sectionOf(body, 'dict', 'sentences');
            expect(dict).toContain('id="forms"');
            expect(dict.indexOf('<h2>Examples</h2>')).toBeLessThan(dict.indexOf('id="forms"'));
            expect(body).not.toContain('data-tab="forms"');
            expect(body).not.toContain('class="section detail-panel" id="forms"');
        });

        it("gives a な-adjective tagged noun too its copula's forms, each with its romaji", () => {
            const body = html('en', { ...word('静か', 'しずか', ['n', 'adj-na']), romaji: { reading: 'shizuka', shared: null } });
            const forms = sectionOf(body, 'forms', 'sentences');
            for (const form of ['静かだ', '静かです', '静かじゃない', '静かではありません', '静かだった', '静かでした', '静かじゃなかった', '静かではありませんでした', '静かで', '静かに', '静かなら']) expect(forms).toContain(`<span lang="ja">${form}</span>`);
            expect(forms).toContain('shi<wbr/>zu<wbr/>ka<wbr/>de<wbr/>shi<wbr/>ta');
            // The particle of ではありません is wa, never deha.
            expect(forms).toContain('ka<wbr/>de<wbr/>wa<wbr/>a<wbr/>ri');
            expect(otherRows(body)).toEqual(['Te-form', 'Adverbial', 'Conditional (なら)']);
        });

        it("gives an い-adjective an adjective's rows only: te-form, adverbial く, ければ", () => {
            const body = html('en', word('高い', 'たかい', ['adj-i']));
            expect(otherRows(body)).toEqual(['Te-form', 'Adverbial', 'Conditional (ば)']);
            expect(sectionOf(body, 'forms', 'sentences')).toContain('<span lang="ja">高く</span>');
        });

        // On a phone the rows are display: block (vocab.scss), which drops a table's implicit roles:
        // only written roles keep each form named by its row and its column for a screen reader.
        it('writes every table role, so the stacked phone rows stay a table to a screen reader', () => {
            const forms = sectionOf(html('en', word('取る', 'とる', ['v5r'])), 'forms', 'sentences');
            const tables = Array.from(forms.matchAll(/<table class="forms[^"]*"([^>]*)>(.*?)<\/table>/gs), match => ({ attributes: match[1], body: match[2] }));
            // One table, the grid and the other forms its two bodies: one label column by construction.
            expect(tables).toHaveLength(1);
            expect(tables[0].body.match(/<tbody[^>]*>/g)).toHaveLength(2);
            expect(tables[0].body).toContain('colspan="2"');
            for (const { attributes, body } of tables) {
                expect(attributes).toContain('role="table"');
                for (const tag of ['thead', 'tbody']) for (const open of body.match(new RegExp(`<${tag}[^>]*>`, 'g')) ?? []) expect(open).toContain('role="rowgroup"');
                for (const open of body.match(/<tr[^>]*>/g) ?? []) expect(open).toContain('role="row"');
                for (const open of body.match(/<td[^>]*>/g) ?? []) expect(open).toContain('role="cell"');
                for (const open of body.match(/<th scope="row"[^>]*>/g) ?? []) expect(open).toContain('role="rowheader"');
            }
            const heads = tables[0].body.match(/<th scope="col"[^>]*>/g) ?? [];
            expect(heads).toHaveLength(2);
            for (const open of heads) expect(open).toContain('role="columnheader"');
        });

        it('has no table for a word that does not conjugate', () => {
            expect(html('en', word('本', 'ほん', ['n']))).not.toContain('id="forms"');
        });
    });

    describe('play buttons', () => {
        const voice = { extension: 'opus', credit: 'VOICEVOX:冥鳴ひまり', termsUrl: 'https://voice.test/terms' };
        /** 思う with a clip, and two sentences: the first with one, the second without. */
        function withClips(): VocabPageProps {
            const base = props(0);
            return {
                ...base,
                vocab: { ...base.vocab, audio: { clip: 'aaaaaaaaaaaaaaaa' } },
                sentences: [sentence({ id: 's1', audio: { clip: 'bbbbbbbbbbbbbbbb' } }), sentence({ id: 's2' })],
                voice,
            };
        }
        // Nothing the page implies (lib/budgets.ts): no type, no aria-pressed (the player sets it), lang only inside Japanese.
        const buttons = (body: string) => Array.from(body.matchAll(/<button class="play" data-clip="([^"]*)" aria-label="([^"]*)"(?: lang="([^"]*)")?><\/button>/g), match => match.slice(1));

        it("plays the word after its reading, and each sentence with a clip, by the clip's URL, named in the page's language", () => {
            const body = html('en', withClips());
            const reading = /<p class="entry-sub" lang="ja">(.*?)<\/p>/.exec(body)?.[1] ?? '';
            expect(buttons(reading)).toEqual([['/audio/aaaaaaaaaaaaaaaa.opus', 'Play 思う', 'en']]);
            // Dict's Examples and Sentences show the same first sentence: each gives it its button, the second none.
            expect(buttons(sectionOf(body, 'sentences', 'synonyms'))).toEqual([['/audio/bbbbbbbbbbbbbbbb.opus', 'Play sentence', undefined]]);
            expect(buttons(sectionOf(body, 'dict', 'sentences'))).toHaveLength(1);
            const chinese = { ...props(0, true), vocab: withClips().vocab, sentences: withClips().sentences, voice };
            // A sentence's button sits outside its lang="ja" paragraph, so it inherits the page's language.
            expect(buttons(html('zh-hans', chinese)).map(([, label, lang]) => [label, lang])).toEqual([['播放思う', 'zh-Hans'], ['播放例句', undefined], ['播放例句', undefined]]);
        });

        it('credits the voice in the footer, from the index, linked to its terms', () => {
            expect(html('en', withClips())).toMatch(/<footer[^]*Audio: <a href="https:\/\/voice\.test\/terms" lang="ja"[^>]*>VOICEVOX:冥鳴ひまり<\/a>\.<\/p>/);
        });

        it('has no button, and no credit, on a page that plays nothing', () => {
            const silent = { ...withClips(), voice: null };
            expect(html('en', silent)).not.toContain('class="play"');
            expect(html('en', silent)).not.toContain('VOICEVOX');
            // A word without a clip on a page with others: none of its own, never a disabled one.
            const body = html('en', { ...withClips(), vocab: props(0).vocab });
            expect(/<p class="entry-sub" lang="ja">(.*?)<\/p>/.exec(body)?.[1]).not.toContain('<button');
        });
    });
});
