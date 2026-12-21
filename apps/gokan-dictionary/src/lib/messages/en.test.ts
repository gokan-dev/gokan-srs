import { describe, it, expect } from 'vitest';
import { KANJI_ORDERS, kanjiOrder, type GrammarChapter, type KanjiOrder } from '@gokan/dataset-schema';
import { grammarPoint, kanji, appCopyPerOrder, vocabulary } from '../../test/fixtures';
import { en } from './en';
import { titleProblem } from '../seo';
import type { LinkedText } from './index';
import { zhHans } from './zh-hans';

describe('numbers', () => {
    // Written in English whatever the machine building the pages: once read the builder's own
    // locale, so a build in France wrote "3 128" where CI wrote "3,128".
    it('groups thousands as English does, on any machine', () => {
        expect(en.meta.kanjiIndex(3128).description).toContain('All 3,128 kanji');
        expect(en.meta.vocabIndex(35872).description).toMatch(/^35,872 Japanese words/);
    });
});

describe('count', () => {
    it('writes the singular for exactly one, the plural otherwise, the number grouped', () => {
        expect(en.count(0, 'word')).toBe('0 words');
        expect(en.count(1, 'word')).toBe('1 word');
        expect(en.count(1000, 'word')).toBe('1,000 words');
    });

    // Once written by hand as "N points": a level of one point read "1 points".
    it('counts the tiles that name a number of points or characters', () => {
        expect(en.grammarJlpt.tileMeta(1)).toBe('1 point');
        expect(en.grammarJlpt.tileMeta(1200)).toBe('1,200 points');
        expect(en.home.tiles.grammar(1).meta).toBe('1 point');
        expect(en.home.tiles.kanji(1).meta).toBe('1 character');
    });

    it('writes "kanji" the same in the plural: "80 kanji", never "80 kanjis"', () => {
        expect(en.count(1, 'kanji')).toBe('1 kanji');
        expect(en.kanjiJlpt.tileMeta(1232)).toBe('1,232 kanji');
        expect(en.meta.kanjiJlpt(5, 79).description).toMatch(/^All 79 kanji of JLPT N5,/);
        // The title gives the count alone, "kanji" already in it: "(1,232 kanji)" put a later page over the limit.
        expect(en.meta.kanjiJlpt(5, 79).title).toBe('JLPT N5 Kanji List (79) with Meanings and Readings');
        expect(en.meta.kanjiJlpt(1, 1232, 2).title).toBe('JLPT N1 Kanji List (1,232) with Meanings and Readings, page 2');
    });

    // A row shows its most common words up to two, and none for a kanji only rare words use (#294 review).
    it('promises a kanji list row up to two words, and names each kanji before its book steps', () => {
        expect(en.kanjiJlpt.intro(79)).toContain('up to two of its most common words');
        expect(en.meta.kanjiJlpt(5, 79).description).toContain('up to two common words');
        expect(en.kanjiJlpt.books('/orders/')[0]).toBe("KKLC and RTK give each kanji's step in Kodansha Kanji Learner's Course and Remembering the Kanji. ");
    });
});

describe('meta.home', () => {
    // The learning orders are what no other dictionary lists: the home page leads with them, and
    // still names itself a Japanese dictionary for the searches it already answers.
    it('leads with the kanji learning orders and keeps "Japanese dictionary"', () => {
        const { title, description } = en.meta.home();
        expect(title).toMatch(/^Japanese Dictionary by the Kanji You Know: KKLC, RTK/);
        expect(description).toContain('Japanese dictionary');
        expect(description).toContain('KKLC, RTK');
    });
});

describe('meta.vocab', () => {
    it('includes the written form, reading, and first gloss', () => {
        const { title, description } = en.meta.vocab(vocabulary());
        expect(title).toContain('思う');
        expect(title).toContain('おもう');
        expect(description).toContain('to think');
    });

    it('puts the English meaning in the title, as learners search it', () => {
        const { title } = en.meta.vocab(vocabulary());
        expect(title).toMatch(/^思う \(おもう\) meaning: to think, to consider/);
    });

    it('cuts a long meaning in the title to the limit, and keeps it whole in the description, its tail shortened (#349)', () => {
        const long = 'to be thoroughly and completely exhausted after a long day of work in the fields';
        const vocab = vocabulary({
            senses: [{ pos: ['v5u'], misc: { rawTags: [] }, glosses: [long], related: { compounds: [] } }],
        });
        const { title, description } = en.meta.vocab(vocab);
        expect(title).toBe('思う (おもう) meaning: to be thoroughly and completely exhausted…');
        expect(description).toBe(`思う (おもう, omou), polite 思います (omoimasu), means "${long}" in English.`);
        expect(description.length).toBeLessThanOrEqual(160);
    });

    it("keeps a verb's meaning whole: the short tail first, then the polite form's romaji alone", () => {
        const verb = (gloss: string) => en.meta.vocab(vocabulary({ senses: [{ pos: ['v5u'], misc: { rawTags: [] }, glosses: [gloss], related: { compounds: [] } }] })).description;
        expect(verb('to think about something for a long time before deciding')).toBe('思う (おもう, omou), polite 思います (omoimasu), means "to think about something for a long time before deciding" in English. Forms, readings and examples.');
        const longer = 'to be thoroughly and completely exhausted after a long day of hard work out in the wide open rice fields';
        expect(verb(longer)).toBe(`思う (おもう, omou), polite omoimasu, means "${longer}" in English.`);
    });

    it('drops a whole gloss rather than cutting one, so a cut never falls inside a word', () => {
        const vocab = vocabulary({
            senses: [{ pos: ['n'], misc: { rawTags: [] }, glosses: ['the act of thinking about something', 'consideration'], related: { compounds: [] } }],
        });
        expect(en.meta.vocab(vocab).title).toBe('思う (おもう) meaning: the act of thinking about something');
    });

    it("names a verb's polite form with its romaji, as learners search it (#349)", () => {
        expect(en.meta.vocab(vocabulary({ jlptLevel: 4 })).description)
            .toBe('思う (おもう, omou), polite 思います (omoimasu), means "to think, to consider" in English. Its forms, readings, every meaning, and example sentences.');
        const noun = vocabulary({ senses: [{ pos: ['n'], misc: { rawTags: [] }, glosses: ['thought'], related: { compounds: [] } }] });
        expect(en.meta.vocab(noun).description).toMatch(/^思う \(おもう, omou\) means "thought"/);
    });

    it('carries no site name, and stays within the limit (#349)', () => {
        expect(en.meta.vocab(vocabulary({ jlptLevel: 4 })).title).toBe('思う (おもう) meaning: to think, to consider | JLPT N4');
    });

    it('appends the JLPT level when present', () => {
        const { title } = en.meta.vocab(vocabulary({ jlptLevel: 4 }));
        expect(title).toContain('JLPT N4');
    });

    it('leads with the kana for a word learned in kana, keeping its kanji spelling', () => {
        const here = vocabulary({
            writtenForm: { kanji: '此処', alternatives: [], containedKanji: ['此', '処'] },
            reading: { primary: 'ここ', alternatives: [] },
            usuallyKana: true,
        });
        expect(en.meta.vocab(here).title).toMatch(/^ここ \(此処\)/);
    });

    it('omits the JLPT suffix when absent', () => {
        const { title } = en.meta.vocab(vocabulary());
        expect(title).not.toContain('JLPT');
    });

    it('falls back to a generic description when there are no glosses', () => {
        const { description } = en.meta.vocab(vocabulary({ senses: [] }));
        expect(description).not.toContain('undefined');
        expect(description).toContain('思う');
    });
});

describe('meta.kanji', () => {
    it('titles the kanji by its meaning, as it is searched', () => {
        expect(en.meta.kanji(kanji(), 3).title).toBe('学 kanji meaning: study, learning, science (JLPT N5)');
    });

    it('describes the meaning, the readings as typed and the words that use it', () => {
        expect(en.meta.kanji(kanji(), 42).description)
            .toBe('The kanji 学 means "study, learning, science", read ガク, まなぶ. Its 8 strokes, components and readings, and the 42 words that use it.');
    });

    it('uses singular wording for exactly one word, and none for zero', () => {
        expect(en.meta.kanji(kanji(), 1).description).toContain(', and the 1 word that uses it.');
        expect(en.meta.kanji(kanji(), 0).description).not.toContain(' word');
    });

    it('falls back to the character alone for a kanji with no meaning', () => {
        const zero = kanji({ character: '〇', meanings: [], readings: { on: [], kun: [], nanori: [] }, strokeCount: 1, steps: {} });
        expect(en.meta.kanji(zero, 0)).toEqual({ title: '〇 kanji', description: 'The kanji 〇. Its 1 stroke, components and readings.' });
    });
});

describe('meta.grammar', () => {
    it('titles a construction by its searchable pattern, romaji and quoted meaning', () => {
        const { title } = en.meta.grammar(grammarPoint());
        // Both meanings would put it over the limit: the second is dropped whole, never cut.
        expect(title).toBe('を問わず (wo towazu) meaning: regardless of | JLPT N2 grammar');
    });

    it('falls back to "meaning and usage" when the explanation quotes no equivalent', () => {
        const { title } = en.meta.grammar(grammarPoint({ shortExplanation: 'Indicates a contrast.' }));
        expect(title).toContain('を問わず (wo towazu) meaning and usage');
    });

    it("describes a point in a word page's shape: pattern, romaji, what it means, the explanation, its level (#349)", () => {
        const tokidoki = grammarPoint({
            id: 'n5-100', title: 'ときどき～', romaji: 'tokidoki～', jlptLevel: 5,
            shortExplanation: "Used to indicate the frequency of an event; 'sometimes', 'occasionally', 'now and then'.",
        });
        expect(en.meta.grammar(tokidoki).description)
            .toBe('ときどき (tokidoki) means "sometimes, occasionally" in Japanese. Used to indicate the frequency of an event. JLPT N5 grammar with examples.');
        const nanika = grammarPoint({ id: 'n5-116', title: 'なにか～', romaji: 'nanika～', jlptLevel: 5, shortExplanation: "Indicates 'something' or 'some kind of'." });
        expect(en.meta.grammar(nanika).description)
            .toBe('なにか (nanika) means "something, some kind of" in Japanese. Indicates \'something\' or \'some kind of\'. JLPT N5 grammar with examples.');
    });

    it('says what a point with no quoted meaning means through its explanation, its "～" and ";" rewritten', () => {
        const point = grammarPoint({ title: '～に関して', romaji: '〜ni kanshite', jlptLevel: 3, shortExplanation: 'Regarding; concerning ~ something.' });
        expect(en.meta.grammar(point).description)
            .toBe('に関して (ni kanshite) means, in Japanese: Regarding, concerning... something. JLPT N3 grammar with examples.');
    });

    it("spells a point's romaji from its kana when the dataset has none, and names a conjugation's form", () => {
        expect(en.meta.grammar(grammarPoint({ title: 'A とか B とか', romaji: undefined, shortExplanation: "Lists examples; 'such as'." })).description)
            .toMatch(/^A とか B とか \(A toka B toka\) means "such as" in Japanese\./);
        const polite = grammarPoint({
            title: 'Polite past negative: Verb ませんでした', romaji: undefined, kind: 'inflection', derives: 'polite past negative (ませんでした)', jlptLevel: 5,
            shortExplanation: 'The polite past negative: 書きませんでした.',
        });
        expect(en.meta.grammar(polite)).toEqual({
            title: 'Polite past negative (ませんでした) conjugation and usage',
            description: 'ませんでした (masendeshita) means the polite past negative form in Japanese. The polite past negative: 書きませんでした. JLPT N5 grammar with examples.',
        });
    });

    it('names a conjugation by the form it makes in words, and one whose pattern is English by its form alone', () => {
        const zuNi = grammarPoint({ title: '～ずに', romaji: '〜zu ni', jlptLevel: 3, kind: 'inflection', derives: 'ず (negative adverbial)', shortExplanation: "Express 'without doing' something." });
        expect(en.meta.grammar(zuNi).description).toMatch(/^ずに \(zu ni\) means the negative adverbial form \(ず\) in Japanese\./);
        const english = grammarPoint({ title: 'い-Adjective: Negative Polite Form', romaji: undefined, jlptLevel: 5, kind: 'inflection', derives: 'i-adjective negative polite', shortExplanation: 'Change an い-adjective into a polite negative form.' });
        expect(en.meta.grammar(english).description).toMatch(/^The i-adjective negative polite form in Japanese\./);
    });

    it('keeps the gap of a placeholder in the middle of a pattern: を…として, never をとして', () => {
        const point = grammarPoint({ title: '～を～として', romaji: '〜wo〜toshite', shortExplanation: "Express 'as', 'in the capacity of'." });
        expect(en.meta.grammar(point).description).toMatch(/^を…として \(wo toshite\) means "as, in the capacity of"/);
    });

    it('drops the last clauses of an explanation too long, never cutting inside a word', () => {
        const point = grammarPoint({
            title: 'A は B が～', romaji: 'A wa B ga～', jlptLevel: 5,
            shortExplanation: 'Indicates that there is something unique or different about A and describes what is specific about B within the context of A.',
        });
        expect(en.meta.grammar(point).description)
            .toBe('A は B が (A wa B ga) means, in Japanese: Indicates that there is something unique or different about A. JLPT N5 grammar with examples.');
    });

    it('omits the romaji when the point has none', () => {
        expect(en.meta.grammar(grammarPoint({ romaji: undefined })).title).toMatch(/^を問わず meaning/);
    });

    it('titles a conjugation by the form it derives', () => {
        const point = grammarPoint({ title: 'Verb させる', romaji: 'Verb-saseru', jlptLevel: 4, kind: 'inflection', derives: 'causative (させる)' });
        expect(en.meta.grammar(point).title).toMatch(/^Causative \(させる\) conjugation and usage \| JLPT N4 grammar/);
    });

    it('keeps an i-adjective conjugation in lowercase', () => {
        const point = grammarPoint({ title: 'い-Adjective て', kind: 'inflection', derives: 'i-adjective て-form (くて)' });
        expect(en.meta.grammar(point).title).toMatch(/^i-adjective て-form/);
    });

    it('keeps the explanation in the description', () => {
        expect(en.meta.grammar(grammarPoint()).description).toContain("'regardless of'");
    });
});

describe('meta.home', () => {
    it('returns a non-empty title and description', () => {
        const { title, description } = en.meta.home();
        expect(title.length).toBeGreaterThan(0);
        expect(description.length).toBeGreaterThan(0);
    });
});

function makeChapter(overrides: Partial<GrammarChapter> = {}): GrammarChapter {
    return {
        id: 'n5-c01',
        title: 'Topic, identity and の',
        summary: 'The は topic marker and the copula pattern.',
        jlptLevel: 5,
        points: ['n5-040', 'n5-125', 'n5-011'],
        ...overrides,
    };
}

describe('meta.grammarChaptersIndex', () => {
    it('includes the chapter and point counts', () => {
        const { title, description } = en.meta.grammarChaptersIndex(151, 760);
        expect(title).toContain('151');
        expect(description).toContain('151');
        expect(description).toContain('760');
    });
});

describe('meta.grammarChapter', () => {
    it('includes the chapter title and point count', () => {
        const { title, description } = en.meta.grammarChapter(makeChapter());
        expect(title).toContain('Topic, identity and の');
        expect(description).toContain('3 grammar points');
    });

    it('uses singular wording for a one-point chapter', () => {
        const { description } = en.meta.grammarChapter(makeChapter({ points: ['n5-040'] }));
        expect(description).toContain('1 grammar point ');
        expect(description).not.toContain('1 grammar points');
    });
});

describe('meta.grammarFamily', () => {
    it('includes the family name and member count', () => {
        const { title, description } = en.meta.grammarFamily('Causality (Because / Since / Due to)', 5);
        expect(title).toContain('Causality');
        expect(description).toContain('5 related Japanese grammar points');
    });
});

describe('meta.grammarConjugationsIndex', () => {
    it('includes the form and point counts', () => {
        const { description } = en.meta.grammarConjugationsIndex(38, 40);
        expect(description).toContain('38 conjugation forms');
        expect(description).toContain('40 inflection patterns');
    });
});

describe('meta.vocabJlpt', () => {
    it('names the page after the first, so every list page has its own title', () => {
        expect(en.meta.vocabJlpt(1, 2817).title).toBe('JLPT N1 Vocabulary List (2,817 words)');
        expect(en.meta.vocabJlpt(1, 2817, 3).title).toBe('JLPT N1 Vocabulary List (2,817 words), page 3');
        expect(en.meta.vocabJlpt(1, 2817, 3).title).not.toBe(en.meta.vocabJlpt(1, 2817, 2).title);
    });
});

describe('meta.grammarFamiliesIndex and searchMeta', () => {
    it('describe their pages', () => {
        expect(en.meta.grammarFamiliesIndex(123).description).toContain('123 groups');
        expect(en.meta.search().title).toContain('Search');
    });
});

describe('kanji order pages', () => {
    it('lead the titles with what a learner types', () => {
        expect(en.meta.kanjiOrder(kanjiOrder('kklc'), 2300, 34187).title).toBe('KKLC vocabulary by kanji step');
        expect(en.meta.kanjiRange(kanjiOrder('kklc'), { first: 1, last: 100 }, 412).title).toBe('KKLC vocabulary for kanji 1 to 100');
        expect(en.meta.kanjiOrders(KANJI_ORDERS).title).toBe('Vocabulary by kanji learning order: KKLC, RTK and more');
    });

    it('name an order that is not a book, or an older edition, as it is searched', () => {
        expect(en.meta.kanjiOrder(kanjiOrder('jlpt'), 2211, 32186).title).toBe('JLPT kanji order vocabulary by kanji step');
        expect(en.meta.kanjiOrder(kanjiOrder('rtkLegacy'), 3007, 34694).title).toBe('RTK 1st to 5th editions vocabulary by kanji step');
    });

    it('head a range page with what its title says, for every order, never naming kanji twice in a row', () => {
        for (const order of KANJI_ORDERS) {
            const range = { first: 301, last: 400 };
            const heading = en.kanjiRangeHeading(order, range);
            expect(heading).not.toContain(`${order.searchName} kanji`);
            expect(heading).toContain(`${order.searchName} vocabulary`);
            expect(en.meta.kanjiRange(order, range, 10).title).toBe(`${order.searchName} vocabulary for kanji 301 to 400`);
        }
    });

    it('title every order and range within the limit, the order with the page heading (#349)', () => {
        for (const order of KANJI_ORDERS) {
            expect(en.meta.kanjiOrder(order, 3000, 30000).title).toBe(en.kanjiOrderHeading(order));
            expect(titleProblem(en.meta.kanjiRange(order, { first: 2901, last: 3000 }, 10).title, 'en')).toBeNull();
        }
    });

    it('say how many kanji and words each page covers', () => {
        expect(en.meta.kanjiOrders(KANJI_ORDERS).description).toContain(`${KANJI_ORDERS.length} kanji learning orders`);
        const order = en.meta.kanjiOrder(kanjiOrder('kklc'), 2300, 34187).description;
        expect(order).toContain('KKLC (Kodansha Kanji Learner\'s Course): 2,300 kanji');
        expect(order).toContain('34,187 words');
        const range = en.meta.kanjiRange(kanjiOrder('henshall'), { first: 1901, last: 1945 }, 1);
        expect(range.description).toContain('The 45 kanji of Henshall steps 1901 to 1945 and the 1 word they unlock');
    });
});

describe('meta.error', () => {
    it('names a missing page and a failure apart', () => {
        expect(en.meta.error(404).title).toBe('Page not found');
        expect(en.meta.error(500).title).toBe('Page unavailable');
        expect(en.meta.error(503)).toEqual(en.meta.error(500));
    });
});

describe('studyWays app copy', () => {
    const kklc = kanjiOrder('kklc');

    it('on a range page leaves the word count to its intro, and starts the learner after its last step', () => {
        const range = en.studyWays.appRange({ order: kanjiOrder('jlpt'), step: 400 });
        expect(range.text).toEqual(['Know the JLPT kanji order up to step 400? Gokan starts you with the words those kanji unlock.']);
        expect(range.action).toBe('Start after step 400');
    });

    it('names an order by its prose name: a derived order or a card set in lower case with "the", a book as titled', () => {
        expect(en.studyWays.appOrder(kanjiOrder('frequency')).text).toEqual(['Study vocabulary with the kanji frequency order, from your first kanji.']);
        expect(en.studyWays.appOrder(kanjiOrder('kanjiFlashcards')).text).toEqual(['Study vocabulary with the White Rabbit kanji cards, from your first kanji.']);
        expect(en.studyWays.appRange({ order: kanjiOrder('rtkLegacy'), step: 300 }).text).toEqual(['Know RTK (1st to 5th editions) up to step 300? Gokan starts you with the words those kanji unlock.']);
        expect(en.studyWays.appOrder(kklc).text[0]).toContain('with KKLC,');
    });
});

describe('appPoints', () => {
    // One entry, read by the home page's app section and the "In Gokan SRS" card (#327).
    it('says in three short lines what the app adds, in every catalog', () => {
        expect(en.appPoints).toHaveLength(3);
        expect(zhHans.appPoints).toHaveLength(en.appPoints.length);
    });
});

describe("a word's kanji order fact (#327)", () => {
    it('names the order by its search name and the step, the name marked in its language', () => {
        expect(en.vocab.kanjiOrder.step(kanjiOrder('kklc'), 212)).toEqual(['KKLC step 212']);
        expect(en.vocab.kanjiOrder.step(kanjiOrder('frequency'), 1873)).toEqual(['Kanji frequency order step 1873']);
        expect(en.vocab.kanjiOrder.step(kanjiOrder('maniette'), 12)).toEqual([{ text: 'Les Kanjis dans la tête', lang: 'fr' }, ' step 12']);
        // Chinese: the English name marked, and the link's English page said (英文).
        expect(zhHans.vocab.kanjiOrder.step(kanjiOrder('kklc'), 212)).toEqual([{ text: 'KKLC', lang: 'en' }, ' 第 212 步（英文）']);
    });
});

// Every catalog, every order: the app card's sentences name an order by a name that reads inside a
// sentence (English's proseName, Chinese's searchName), never its short label ("Frequency", "RTK,
// older editions").
describe.each([['en', en, (order: KanjiOrder) => order.proseName], ['zh-hans', zhHans, (order: KanjiOrder) => order.searchName]] as const)('%s studyWays app copy, every order', (_locale, messages, nameOf) => {
    const proseOf = (copy: { text: LinkedText; action: string }) => [...copy.text.map(part => (typeof part === 'string' ? part : part.text)), copy.action].join('');

    it.each(KANJI_ORDERS.map(order => [order.id, order] as const))('%s', (_id, order) => {
        const at = { order, step: 7 };
        const outputs = [messages.studyWays.appRange(at), messages.studyWays.appOrder(order)].map(proseOf);
        const name = nameOf(order);
        expect(name).not.toContain(',');
        // Mid-sentence, an article is lower case: "with the kanji frequency order".
        expect(name).not.toMatch(/^The /);
        // Maniette's name is a French title: a run marked French, in either catalog.
        if (order.id === 'maniette') for (const copy of [messages.studyWays.appRange(at), messages.studyWays.appOrder(order)]) expect(copy.text).toContainEqual({ text: name, lang: 'fr' });
        for (const output of outputs) {
            expect(output).toContain(name);
            if (!name.includes(order.label)) expect(output.replaceAll(name, '')).not.toContain(order.label);
        }
    });
});

// Every order's app card copy, written out once so a reviewer reads all eleven and a change to an
// article or a name (each order's proseName) shows in the diff.
// A marked run reads {lang:text}.
describe('studyWays app copy per order', () => {
    it('reads well for every order', () => {
        expect(appCopyPerOrder(en)).toMatchInlineSnapshot(`
          "kklc:
            Know KKLC up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with KKLC, from your first kanji. [Start with this order]
          rtk:
            Know RTK up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with RTK, from your first kanji. [Start with this order]
          jlpt:
            Know the JLPT kanji order up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with the JLPT kanji order, from your first kanji. [Start with this order]
          frequency:
            Know the kanji frequency order up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with the kanji frequency order, from your first kanji. [Start with this order]
          kanjiKana:
            Know Kanji & Kana up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with Kanji & Kana, from your first kanji. [Start with this order]
          kanjiInContext:
            Know Kanji in Context up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with Kanji in Context, from your first kanji. [Start with this order]
          rtkLegacy:
            Know RTK (1st to 5th editions) up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with RTK (1st to 5th editions), from your first kanji. [Start with this order]
          henshall:
            Know Henshall up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with Henshall, from your first kanji. [Start with this order]
          kanjiFlashcards:
            Know the White Rabbit kanji cards up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with the White Rabbit kanji cards, from your first kanji. [Start with this order]
          tuttleCards:
            Know the Tuttle kanji cards up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with the Tuttle kanji cards, from your first kanji. [Start with this order]
          maniette:
            Know {fr:Les Kanjis dans la tête} up to step 1234? Gokan starts you with the words those kanji unlock. [Start after step 1234]
            Study vocabulary with {fr:Les Kanjis dans la tête}, from your first kanji. [Start with this order]"
        `);
    });
});

describe('pitch accent', () => {
    it('names heiban and where any other pattern drops, most usual first', () => {
        expect(en.vocab.pitchAccent([0])).toBe('Pitch accent: heiban');
        expect(en.vocab.pitchAccent([2, 0])).toBe('Pitch accent: drop after mora 2, or heiban');
        expect(zhHans.vocab.pitchAccent([2, 0])).toBe('音调：第2拍后下降，或平板型');
    });
});

describe('romajiPage intro (#278)', () => {
    const prose = (parts: LinkedText) => parts.map(part => (typeof part === 'string' ? part : part.text)).join('');

    it('says the kana tell apart words whose kana differ, never that only the context does', () => {
        // 禁煙 きんえん and 記念 きねん share /romaji/kinen/, the apostrophe dropped.
        for (const catalog of [en, zhHans]) {
            const intro = prose(catalog.romajiPage.intro(2, ['きんえん', 'きねん'], 'kinen', 'readings'));
            expect(intro).not.toBe(prose(catalog.romajiPage.intro(2, ['きんえん', 'きねん'], 'kinen', 'same')));
        }
        const intro = prose(en.romajiPage.intro(2, ['きんえん', 'きねん'], 'kinen', 'readings'));
        expect(intro).toBe('Two words are read きんえん or きねん (kinen). When written, their spelling tells them apart, but when spoken, their readings do.');
        expect(intro).not.toContain('only the context');
    });

    it('credits the readings with only some words when two share their kana: 人員, 辞任 and 自認 (jinin)', () => {
        const intro = prose(en.romajiPage.intro(3, ['じんいん', 'じにん'], 'jinin', 'partly-same'));
        expect(intro).toBe('Three words are read じんいん or じにん (jinin). When written, their spelling tells them apart, but when spoken, their readings tell some of them apart, and only the context the rest.');
        expect(intro).not.toContain('their readings do');
    });
});

describe('romajiPage note (#278)', () => {
    it('keeps each pitch pattern whole with no-break spaces, breaking only at a " · " or after "or"', () => {
        const note = en.romajiPage.note({ jlpt: 3, top: null, downsteps: [1, 0] });
        expect(note).toBe('N3 · Not in the frequency list · Pitch\u00a0accent:\u00a0drop\u00a0after\u00a0mora\u00a01, or heiban');
        const single = en.romajiPage.note({ top: null, downsteps: [0] });
        const pitch = single.slice(single.indexOf('Pitch'));
        expect(pitch).toBe('Pitch\u00a0accent:\u00a0heiban');
        expect(pitch).not.toContain(' ');
        expect(en.vocab.pitchAccent([1])).toBe('Pitch accent: drop after mora 1');
    });
});

describe('lookalikes.reason', () => {
    it('says the app\'s line, its first word capitalized and its Japanese runs marked', () => {
        expect(en.lookalikes.reason([{ kind: 'shape', route: 'sharedPart' }, { kind: 'reading', readings: ['ケン'] }, { kind: 'closeMeaning' }]))
            .toEqual(['Shared part · same reading ', { text: 'ケン', lang: 'ja' }, ' · close in meaning']);
        expect(en.lookalikes.reason([{ kind: 'radical', radical: null }])).toEqual(['Same radical']);
    });

    it('opens on the kanji that differs, with nothing to capitalize', () => {
        expect(en.lookalikes.reason([{ kind: 'kanji', other: '志', own: '思' }, { kind: 'sameSound', reading: 'いし' }]))
            .toEqual([{ text: '志', lang: 'ja' }, ' instead of ', { text: '思', lang: 'ja' }, ' · same sound ', { text: 'いし', lang: 'ja' }]);
    });

    it('says each part in Chinese on a Chinese page, the Japanese runs marked', () => {
        expect(zhHans.lookalikes.reason([{ kind: 'kanji', other: '味', own: '思' }, { kind: 'closeSound' }, { kind: 'closeMeaning' }]))
            .toEqual([{ text: '味', lang: 'ja' }, ' 而非 ', { text: '思', lang: 'ja' }, ' · 读音相近 · 意思相近']);
    });
});
