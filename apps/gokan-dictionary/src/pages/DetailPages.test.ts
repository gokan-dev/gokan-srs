import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import type { GrammarExample } from '@gokan/dataset-schema';
import { appLinkPlacements, grammarPoint, kanji } from '../test/fixtures';
import Localized from '../test/Localized.svelte';
import type { Lookalike } from '../lib/lookalikes';
import type { GrammarPageProps, KanjiPageProps } from '../lib/pageProps';
import type { VocabSummary } from '../lib/types';
import GrammarPage from './GrammarPage.svelte';
import KanjiPage from './KanjiPage.svelte';

const word = (id: string): VocabSummary => ({ id, word: `${id}学`, gloss: `gloss ${id}` });
const example = (i: number): GrammarExample => ({ jp: `例${i}`, romaji: `rei ${i}`, en: `Example ${i}.`, words: [{ surface: `例${i}`, vocabId: null }], patternWordIndices: [] });

function kanjiProps(words: number, lookalikes: Lookalike[] = []): KanjiPageProps {
    return { kanji: kanji(), words: Array.from({ length: words }, (_, i) => word(`${i + 1}`)), lookalikes, kanjiWithPages: new Set(['学', '子']), orderLengths: new Map() };
}
function grammarProps(examples: number, mined: number, related = true, minedTotal = mined): GrammarPageProps {
    return {
        point: grammarPoint({ examples: Array.from({ length: examples }, (_, i) => example(i)) }),
        related: [], chapterLocator: null, variants: related ? [{ id: 'n2-170', title: '～を問わない', relation: 'negation', jlptLevel: 2 }] : [], conjugation: null,
        minedExamples: Array.from({ length: mined }, (_, i) => example(100 + i)), minedExamplesTotalCount: minedTotal, voice: null,
    };
}

/** The page's markup, without Svelte's hydration comments. */
const kanjiHtml = (props: KanjiPageProps) => render(Localized<KanjiPageProps>, { props: { locale: 'en', page: KanjiPage, props } }).body.replace(/<!--.*?-->/g, '');
const grammarHtml = (props: GrammarPageProps) => render(Localized<GrammarPageProps>, { props: { locale: 'en', page: GrammarPage, props } }).body.replace(/<!--.*?-->/g, '');
const tabsOf = (body: string) => Array.from(body.matchAll(/data-tab="([a-z]+)"/g), match => match[1]);
const panelsOf = (body: string) => Array.from(body.matchAll(/id="([a-z]+)" class="[^"]*detail-panel/g), match => match[1]);

describe('KanjiPage', () => {
    // 学's look-alikes: three shown, the rest in a disclosure, one with no page unlinked.
    const lookalike = (character: string, linked = true): Lookalike => ({ row: { id: character, word: character, gloss: `${character} meaning` }, readings: ['ガク'], linked, reason: [{ kind: 'shape', route: 'visual' }, { kind: 'reading', readings: ['ガク'] }] });

    it('lists Do not confuse with after Components and before Common words, each row why, the rest in a disclosure', () => {
        const body = kanjiHtml({ ...kanjiProps(10, ['覚', '挙', '栄', '誉'].map(character => lookalike(character))), kanji: kanji({ components: ['子'] }) });
        const section = body.slice(body.indexOf('<h2>Do not confuse with</h2>'), body.indexOf('<h2>Common words</h2>'));
        expect(body.indexOf('<h2>Components</h2>')).toBeLessThan(body.indexOf('<h2>Do not confuse with</h2>'));
        expect(section).toContain('<li><a href="/dictionary/kanji/%E8%A6%9A/" lang="ja">覚<span><span class="kanji-reading" data-kanji-reading="">ガク</span></span><span lang="en">覚 meaning</span><small lang="en">Similar shape · same reading <span lang="ja">ガク</span></small></a></li>');
        expect(section).toMatch(/<details class="disclosure"><summary>Show 1 more<\/summary>\s*<ul class="entry-list"><li><a href="[^"]+" lang="ja">誉/);
    });

    it("shows a kanji look-alike's on readings each whole, breaking only after a 、", () => {
        const body = kanjiHtml(kanjiProps(10, [{ ...lookalike('上'), readings: ['ジョウ', 'ショウ', 'シャン'] }]));
        const section = body.slice(body.indexOf('<h2>Do not confuse with</h2>'), body.indexOf('<h2>Common words</h2>'));
        expect(section).toContain('上<span><span class="kanji-reading" data-kanji-reading="">ジョウ、</span><wbr/><span class="kanji-reading" data-kanji-reading="">ショウ、</span><wbr/><span class="kanji-reading" data-kanji-reading="">シャン</span></span><span lang="en">');
    });

    it('shows a look-alike with no page unlinked, and no section for a kanji with none', () => {
        expect(kanjiHtml(kanjiProps(10, [lookalike('𣏐', false)]))).toContain('<li><div lang="ja">𣏐<span><span class="kanji-reading" data-kanji-reading="">ガク</span></span>');
        expect(kanjiHtml(kanjiProps(10))).not.toContain('Do not confuse with');
    });

    it("has the app kanji page's tabs, each a panel, Kanji the default", () => {
        const body = kanjiHtml(kanjiProps(40));
        expect(tabsOf(body)).toEqual(['kanji', 'words']);
        expect(panelsOf(body)).toEqual(['kanji', 'words']);
        expect(body).toMatch(/id="kanji" class="detail-panel" data-default-panel/);
    });

    it('previews the 5 most common words in the Kanji tab, linking to Words, which lists them all and is searchable past its first rows', () => {
        const body = kanjiHtml(kanjiProps(40));
        const preview = body.slice(body.indexOf('detail-preview'), body.indexOf('In kanji courses'));
        expect(preview.match(/<li>/g)?.length).toBe(5);
        expect(preview).toContain('href="#words">All 40 words →');
        expect(body.slice(body.indexOf('id="words"'))).toContain('data-section-search=');
        expect(kanjiHtml(kanjiProps(10))).not.toContain('data-section-search=');
    });

    it("searches every row it counts in Japanese, and says under the field that English reaches only the rows that ship a gloss", () => {
        // Past the first rows a row ships its headword and reading alone (the kanji page budget: 一 lists
        // 660 words), and client/detailTabs.ts reads English only from a row's [lang="en"].
        const words = kanjiHtml(kanjiProps(40)).split('id="words"')[1];
        const rows = words.match(/<li>.*?<\/li>/g) ?? [];
        const english = rows.filter(row => row.includes('lang="en"')).length;
        expect(rows.length).toBe(40);
        expect(rows.every(row => row.includes('lang="ja"'))).toBe(true);
        expect(english).toBeLessThan(rows.length);
        // A line, not the placeholder: a placeholder that long is cut off on a phone, and goes once the reader types.
        expect(/<p class="meta" data-section-note="">([^<]*)<\/p>/.exec(words)?.[1]).toBe(`English searches the first ${english} words.`);
        expect(/<input[^>]*placeholder="([^"]*)"/.exec(words)?.[1]).toBe('Search the words');
    });

    it('folds the readings in names and the radical number into Details, and leaves a kanji with no word without a tab row, saying it has none', () => {
        const body = kanjiHtml(kanjiProps(0));
        expect(body).toContain('<summary>Details</summary>');
        expect(body).toContain('Kangxi radical');
        expect(tabsOf(body)).toEqual([]);
        expect(body).not.toContain('detail-preview');
        expect(body).toMatch(/<section class="section"><div class="section-head"><h2>Common words<\/h2><\/div> <p class="support">No word in this dictionary uses this kanji yet\.<\/p><\/section>/);
        expect(kanjiHtml(kanjiProps(1))).not.toContain('No word in this dictionary');
    });

    it('states how common, the school grade, the strokes and the radical in the facts row', () => {
        const facts = /<dl class="entry-facts">(.*?)<\/dl>/s.exec(kanjiHtml(kanjiProps(1)))?.[1] ?? '';
        expect(Array.from(facts.matchAll(/<dt>([^<]*)<\/dt>/g), match => match[1])).toEqual(['How common', 'School grade', 'Strokes', 'Radical']);
        expect(facts).toContain('Top 100 kanji');
    });
});

describe('GrammarPage', () => {
    it('shows how to form a conjugation point from its steps, headed by its name, never the formation template (issue 361)', () => {
        const body = grammarHtml({ ...grammarProps(1, 0, false), point: grammarPoint({
            kind: 'inflection', name: 'Potential form', title: 'Potential form: Verb える／られる', formation: 'Godan verbs: (template)',
            steps: [{ kind: 'godan', rule: 'Change う to え, then add る.', pairs: [{ from: '書く', fromReading: 'かく', to: '書ける', toReading: 'かける' }] }],
            stepNote: 'Why not 書けられる?',
            examples: [example(1)],
        }) });
        expect(body).toContain('<h1>Potential form</h1>');
        expect(body).toContain('<p class="entry-sub">Verb <span lang="ja">える／られる</span></p>');
        expect(body).toContain('<h2 id="form-heading">How to form it</h2>');
        expect(body).toContain('<p class="meta step-label">Godan verbs</p>');
        expect(body).toContain('<td><span lang="ja">書ける</span> <small lang="ja">かける</small></td>');
        expect(body).toContain('Why not <span lang="ja">書けられる</span>?');
        expect(body).not.toContain('(template)');
        expect(body).not.toContain('Formation');
    });

    it('marks the kana in a step\'s label and its table\'s header, and never leaves the header empty (issue 361)', () => {
        const step = { kind: 'i-adjective' as const, rule: 'Drop い, then add くて.', pairs: [{ from: '高い', fromReading: 'たかい', to: '高くて', toReading: 'たかくて' }] };
        const named = grammarHtml({ ...grammarProps(1, 0, false), point: grammarPoint({ kind: 'inflection', name: 'て-form', title: 'て-form: Adjective くて', steps: [step] }) });
        expect(named).toContain('<p class="meta step-label"><span lang="ja">い</span>-adjectives</p>');
        expect(named).toContain('<th scope="col"><span lang="ja">て</span>-form</th>');
        const unnamed = grammarHtml({ ...grammarProps(1, 0, false), point: grammarPoint({ kind: 'inflection', name: undefined, derives: undefined, title: '～くて', steps: [step] }) });
        expect(unnamed).not.toContain('<th scope="col"></th>');
        expect(unnamed).toContain('<th scope="col">How to form it</th>');
    });

    it('shows a construction\'s plain formation one line per way to form it, its pattern the title (issue 361)', () => {
        const body = grammarHtml({ ...grammarProps(1, 0, false), point: grammarPoint({
            title: '～ことに', formation: 'Verb-casual + ことに (template)', plainFormation: 'Verb (casual form) + ことに, な-Adjective + なことに',
        }) });
        expect(body).toContain('<h1 lang="ja">～ことに</h1>');
        expect(body).toContain('<ul class="formation-lines"><li>Verb (casual form) + <span lang="ja">ことに</span></li><li><span lang="ja">な</span>-Adjective + <span lang="ja">なことに</span></li></ul>');
        expect(body).not.toContain('(template)');
    });

    it("has the app grammar page's tabs, each only when it has content", () => {
        expect(tabsOf(grammarHtml(grammarProps(3, 2)))).toEqual(['point', 'examples', 'related']);
        expect(panelsOf(grammarHtml(grammarProps(3, 2)))).toEqual(['point', 'examples', 'related']);
        expect(tabsOf(grammarHtml(grammarProps(3, 0, false)))).toEqual(['point', 'examples']);
        expect(tabsOf(grammarHtml(grammarProps(0, 0, false)))).toEqual([]);
    });

    it('previews 2 examples in Point, linking to Examples, which holds every example, curated then the corpus, searchable', () => {
        const body = grammarHtml(grammarProps(3, 2));
        const preview = body.slice(body.indexOf('detail-preview'), body.indexOf('id="examples"'));
        expect(preview.match(/<li>/g)?.length).toBe(2);
        expect(preview).toContain('href="#examples">All 5 examples →');
        const examples = body.slice(body.indexOf('id="examples"'), body.indexOf('id="related"'));
        expect(examples.match(/<li>/g)?.length).toBe(5);
        expect(examples).toContain('data-section-search=');
        expect(grammarHtml(grammarProps(3, 0))).not.toContain('data-section-search=');
    });

    it('previews a point with only corpus examples in Point too, linking to Examples', () => {
        const body = grammarHtml(grammarProps(0, 3));
        const preview = body.slice(body.indexOf('detail-preview'), body.indexOf('id="examples"'));
        expect(preview.match(/<li>/g)?.length).toBe(2);
        expect(preview).toContain('Example 100.');
        expect(preview).toContain('href="#examples">All 3 examples →');
    });

    it('counts every corpus example in "All N examples", not only the rows the page ships', () => {
        const body = grammarHtml(grammarProps(5, 25, true, 1412));
        const preview = body.slice(body.indexOf('detail-preview'), body.indexOf('id="examples"'));
        expect(preview).toContain('href="#examples">All 1,417 examples →');
        // The same count, written the same way, one tap later.
        expect(body).toContain('Corpus examples (1,412)');
        expect(body).toContain('Showing 25 of 1,412 corpus examples.');
    });

    it('keeps the full explanation in place under the short one', () => {
        const body = grammarHtml(grammarProps(1, 0));
        expect(body.indexOf('Read the full explanation')).toBeGreaterThan(body.indexOf('class="lead"'));
        expect(body.indexOf('Read the full explanation')).toBeLessThan(body.indexOf('id="examples"'));
    });
});

describe('the way into the app (#327)', () => {
    it('is the footer\'s alone on a kanji page and a grammar point\'s page', () => {
        expect(appLinkPlacements(kanjiHtml(kanjiProps(3)))).toEqual(['footer']);
        expect(appLinkPlacements(grammarHtml(grammarProps(3, 2)))).toEqual(['footer']);
    });
});

describe('GrammarPage play buttons', () => {
    const voice = { extension: 'opus', credit: 'VOICEVOX:冥鳴ひまり', termsUrl: 'https://voice.test/terms' };

    it('plays each example with a clip, curated or from the corpus, beside its first line; one without has none', () => {
        const props = grammarProps(2, 1);
        props.point.examples[0] = { ...props.point.examples[0], audio: { clip: 'cccccccccccccccc' } };
        props.minedExamples[0] = { ...props.minedExamples[0], audio: { clip: 'dddddddddddddddd' } };
        const body = grammarHtml({ ...props, voice });
        const clips = Array.from(body.matchAll(/<div class="play-row"><p class="sentence-jp" lang="ja">.*?<\/p><button class="play" data-clip="([^"]*)" aria-label="Play sentence"/g), match => match[1]);
        // The Point tab's preview (the first two examples) and the Examples tab both list the first.
        expect(clips).toEqual(['/audio/cccccccccccccccc.opus', '/audio/cccccccccccccccc.opus', '/audio/dddddddddddddddd.opus']);
        expect(body).toContain('VOICEVOX:冥鳴ひまり');
        expect(grammarHtml(grammarProps(2, 1))).not.toContain('class="play');
    });
});
