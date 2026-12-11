import { describe, expect, it } from 'vitest';
import { KEIGO_WORDS, frequencyRanks, hasKeigoTable, keigoIntroLines, keigoLinesOf, keigoListJoin, keigoTableOf, keigoTagsSaid, keigoWordIds, type KeigoCell, type KeigoKindLink, type KeigoLine } from './keigo';
import { headwordOf } from './headword';
import { humbleOfIku, keigoKindLink as kinded, keigoLink as link, keigoSet, keigoWord as word } from './testing/keigo';

const iru = link('iru', '居る', 'いる');
const iku = link('iku', '行く', 'いく');
const kuru = link('kuru', '来る', 'くる');
const oideninaru: KeigoKindLink = { ...kinded('sonkeigo', 'oideninaru', 'お出でになる', 'おいでになる'), u: true };
const oru: KeigoKindLink = { ...kinded('kenjougo', 'oru', '居る', 'おる'), u: true };
const [mairu] = humbleOfIku;

// いらっしゃる: honorific of いる, 行く and 来る in "to come", of いる alone as an auxiliary.
const irassharu = word('irassharu', '居らっしゃる', 'いらっしゃる', {
    usuallyKana: true,
    keigo: [
        { senses: [0], kind: 'sonkeigo', plain: [
            { ...iru, u: true, others: [oideninaru, oru] },
            { ...iku, others: [oideninaru, ...humbleOfIku] },
            { ...kuru, others: [mairu] },
        ] },
        { senses: [1], kind: 'sonkeigo', plain: [{ ...iru, u: true, senses: [2], others: [oru] }] },
    ],
});
// おる: humble of いる in its first three senses, not in "to (have the audacity to) do".
const oruWord = word('oru', '居る', 'おる', {
    usuallyKana: true,
    keigo: [
        { senses: [0], kind: 'kenjougo', plain: [{ ...iru, u: true, others: [{ ...oideninaru }] }] },
        { senses: [1, 2], kind: 'kenjougo', plain: [{ ...iru, u: true, senses: [2, 3] }] },
    ],
});
const iruWord = word('iru', '居る', 'いる', {
    usuallyKana: true,
    keigoForms: [{ senses: [0], forms: [{ ...kinded('sonkeigo', 'irassharu', '居らっしゃる', 'いらっしゃる'), u: true }, oideninaru, oru] }],
});
const haha = word('haha', '母', 'はは', { keigo: [{ senses: [0], kind: 'kenjougo', pair: [kinded('sonkeigo', 'okaasan', 'お母さん', 'おかあさん'), kinded('sonkeigo', 'okaasama', 'お母様', 'おかあさま')] }] });
const ocha = word('ocha', 'お茶', 'おちゃ', { keigo: [{ senses: [0, 1, 2], kind: 'bikago', plain: [link('cha', '茶', 'ちゃ')] }] });
const onaka = word('onaka', 'お腹', 'おなか', { keigo: [{ senses: [0], kind: 'bikago' }] });
// 見える: honorific only in "to come" (sense 2), humble in "to meet" (sense 3).
const mieru = word('mieru', '見える', 'みえる', { keigo: [{ senses: [2], kind: 'sonkeigo', plain: [kuru] }, { senses: [3], kind: 'kenjougo', plain: [link('au', '会う', 'あう')] }] });

const named = (line: KeigoLine | undefined) => (line?.type === 'form' ? `${line.kind} of ${line.plain.map(w => headwordOf(w.forms)).join(',')}` : `${line?.type} ${line?.kind}`);
const cellText = (cell: KeigoCell | undefined) => cell && [...cell.words.map(w => (w.current ? `*${headwordOf(w.forms)}` : headwordOf(w.forms))), ...(cell.more ? [`+${cell.more}`] : [])].join(' ');
const ranks = frequencyRanks(['iru', 'iku', 'kuru', 'oru', 'mairu', 'irassharu', 'ukagau', 'oideninaru', 'sanjiru', 'sanjou'].map(id => ({ id })));

describe('keigoLinesOf', () => {
    it('names the kind and its plain words, a word learned in kana by its kana, under each sense when senses differ', () => {
        const { atop, bySense } = keigoLinesOf(irassharu, 2);
        expect(atop).toBeNull();
        expect(named(bySense.get(0)?.[0])).toBe('sonkeigo of いる,行く,来る');
        expect(named(bySense.get(1)?.[0])).toBe('sonkeigo of いる');
    });

    it('keeps a line under its senses when a sense has none (おる: not its third)', () => {
        const { atop, bySense } = keigoLinesOf(oruWord, 4);
        expect(atop).toBeNull();
        expect([0, 1, 2, 3].map(sense => bySense.get(sense)?.map(named))).toEqual([['kenjougo of いる'], ['kenjougo of いる'], ['kenjougo of いる'], undefined]);
    });

    it('says a line every sense carries once, atop the meanings (お茶)', () => {
        const { atop, bySense } = keigoLinesOf(ocha, 3);
        expect(named(atop ?? undefined)).toBe('bikago of 茶');
        expect(bySense.size).toBe(0);
    });

    it('is sense-scoped: 見える is honorific only in "to come"', () => {
        const { atop, bySense } = keigoLinesOf(mieru, 5);
        expect(atop).toBeNull();
        expect([...bySense.keys()]).toEqual([2, 3]);
        expect(named(bySense.get(2)?.[0])).toBe('sonkeigo of 来る');
        expect(named(bySense.get(3)?.[0])).toBe('kenjougo of 会う');
        expect([...keigoTagsSaid(mieru)]).toEqual([[2, new Set(['hon'])], [3, new Set(['hum'])]]);
    });

    it('names the kind alone for an entry with no plain word, and a pair as a pair', () => {
        expect(named(keigoLinesOf(onaka, 1).atop ?? undefined)).toBe('word bikago');
        expect(named(keigoLinesOf(haha, 1).atop ?? undefined)).toBe('pair kenjougo');
        expect(keigoLinesOf(iruWord, 1)).toEqual({ atop: null, bySense: new Map() });
    });

    it('decides a pair line\'s side from its kind: humble of your own, honorific of someone else\'s', () => {
        const okaasan = word('okaasan', 'お母さん', 'おかあさん', { keigo: [{ senses: [0], kind: 'sonkeigo', pair: [kinded('kenjougo', 'haha', '母', 'はは')] }] });
        expect(keigoLinesOf(haha, 1).atop).toEqual({ type: 'pair', kind: 'kenjougo', side: 'own' });
        expect(keigoLinesOf(okaasan, 1).atop).toEqual({ type: 'pair', kind: 'sonkeigo', side: 'others' });
        // A kind that names no side is said as the kind alone.
        const politePair = word('p', '御座います', 'ございます', { keigo: [{ senses: [0], kind: 'teineigo', pair: [kinded('sonkeigo', 'x', 'x', 'x')] }] });
        expect(keigoLinesOf(politePair, 1).atop).toEqual({ type: 'word', kind: 'teineigo' });
    });
});

describe('keigoIntroLines', () => {
    it('lists each distinct line once, without senses', () => {
        expect(keigoIntroLines(oruWord).map(named)).toEqual(['kenjougo of いる']);
        expect(keigoIntroLines(iruWord)).toEqual([]);
        expect(keigoIntroLines(mieru).map(named)).toEqual(['sonkeigo of 来る', 'kenjougo of 会う']);
    });

    it('leaves out a line another of the same kind already says (いらっしゃる: いる within いる, 行く and 来る)', () => {
        expect(keigoIntroLines(irassharu).map(named)).toEqual(['sonkeigo of いる,行く,来る']);
    });

    it('keeps a line of another kind over the same words, and one of two lines naming the same words in another order', () => {
        const both = word('both', '両', 'りょう', { keigo: [
            { senses: [0], kind: 'sonkeigo', plain: [iru, iku] },
            { senses: [1], kind: 'kenjougo', plain: [iru] },
            { senses: [2], kind: 'sonkeigo', plain: [iku, iru] },
        ] });
        expect(keigoIntroLines(both).map(named)).toEqual(['sonkeigo of 居る,行く', 'kenjougo of 居る']);
    });
});

describe('keigoTableOf', () => {
    it('a keigo word: one column per plain word, itself marked first, the others by frequency, cut with +N more', () => {
        const table = keigoTableOf(irassharu, ranks);
        if (table?.type !== 'set') throw new Error('expected a set');
        expect(table.kinds).toEqual(['sonkeigo', 'kenjougo']);
        expect(table.columns.map(column => [headwordOf(column.plain.forms), column.plain.current])).toEqual([['いる', false], ['行く', false], ['来る', false]]);
        const [iruColumn, ikuColumn, kuruColumn] = table.columns;
        expect(cellText(iruColumn.cells.sonkeigo)).toBe('*いらっしゃる おいでになる');
        expect(cellText(iruColumn.cells.kenjougo)).toBe('おる');
        expect(cellText(ikuColumn.cells.kenjougo)).toBe('参る 伺う 参じる +1');
        expect(cellText(kuruColumn.cells.kenjougo)).toBe('参る');
    });

    it('the same set from the humble word and the plain word, the plain word\'s own column in full', () => {
        const fromOru = keigoTableOf(oruWord, ranks);
        if (fromOru?.type !== 'set') throw new Error('expected a set');
        expect(fromOru.columns.map(column => headwordOf(column.plain.forms))).toEqual(['いる']);
        expect(cellText(fromOru.columns[0].cells.kenjougo)).toBe('*おる');
        expect(cellText(fromOru.columns[0].cells.sonkeigo)).toBe('おいでになる');

        const fromIru = keigoTableOf(iruWord, ranks);
        if (fromIru?.type !== 'set') throw new Error('expected a set');
        expect(fromIru.columns[0].plain.current).toBe(true);
        expect(cellText(fromIru.columns[0].cells.sonkeigo)).toBe('いらっしゃる おいでになる');
        expect(cellText(fromIru.columns[0].cells.kenjougo)).toBe('おる');
    });

    it('the set both apps\' render tests draw: an empty cell, and another word\'s cell cut with +N more', () => {
        const table = keigoTableOf(keigoSet.irassharu, keigoSet.ranks);
        if (table?.type !== 'set') throw new Error('expected a set');
        const [iruColumn, ikuColumn] = table.columns;
        expect([cellText(iruColumn.cells.kenjougo), cellText(ikuColumn.cells.kenjougo)]).toEqual([undefined, '参る 伺う 参じる +1']);
        const fromIku = keigoTableOf(keigoSet.iku, keigoSet.ranks);
        if (fromIku?.type !== 'set') throw new Error('expected a set');
        expect(cellText(fromIku.columns[0].cells.kenjougo)).toBe('参る 伺う 参じる 参上');
    });

    it('a pair: your own on one row, someone else\'s on the other', () => {
        const table = keigoTableOf(haha, ranks);
        if (table?.type !== 'pair') throw new Error('expected a pair');
        expect([cellText(table.own), cellText(table.others)]).toEqual(['*母', 'お母さん お母様']);
    });

    it('a beautified word, or a word with no keigo, has no table', () => {
        expect(keigoTableOf(ocha, ranks)).toBeNull();
        expect(keigoTableOf(onaka, ranks)).toBeNull();
        expect(keigoTableOf(word('x', '本', 'ほん'), ranks)).toBeNull();
    });
});

describe('hasKeigoTable', () => {
    it('says whether a page shows a table, with no ranks needed', () => {
        expect([irassharu, oruWord, iruWord, haha].map(hasKeigoTable)).toEqual([true, true, true, true]);
        expect([ocha, onaka, mieru, word('x', '本', 'ほん')].map(hasKeigoTable)).toEqual([false, false, true, false]);
    });
});

describe('KEIGO_WORDS.aWord', () => {
    it('takes its article from the kind\'s name, a silent h included', () => {
        expect(KEIGO_WORDS.aWord('sonkeigo')).toBe('an honorific word');
        expect(KEIGO_WORDS.aWord('kenjougo')).toBe('a humble word');
        expect(KEIGO_WORDS.aWord('teineigo')).toBe('a polite word');
        expect(KEIGO_WORDS.aWord('bikago')).toBe('a beautified word');
    });
});

describe('keigoListJoin', () => {
    it('joins a list in English', () => {
        const join = (words: string[]) => words.map((w, at) => keigoListJoin(at, words.length) + w).join('');
        expect([join(['いる']), join(['いる', '来る']), join(['いる', '行く', '来る'])]).toEqual(['いる', 'いる and 来る', 'いる, 行く and 来る']);
    });
});

describe('keigoWordIds', () => {
    it('lists every other word a page names: its lines\' plain words and its table\'s, never itself', () => {
        expect(keigoWordIds(oruWord, keigoTableOf(oruWord, ranks)).sort()).toEqual(['iru', 'oideninaru']);
        expect(keigoWordIds(haha, keigoTableOf(haha, ranks)).sort()).toEqual(['okaasama', 'okaasan']);
        expect(keigoWordIds(ocha, null)).toEqual(['cha']);
    });
});
