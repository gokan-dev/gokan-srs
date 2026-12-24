import { describe, it, expect } from 'vitest';
import { grammarPoint } from '../test/fixtures';
import { HAS_JAPANESE, conjugationForm, explanationSentence, fitProse, fitTitle, glossCopy, grammarSaid, kanaRomaji, QUOTE, quotedGlosses, searchableRomaji, searchablePattern, sentenceCase, shortenedList, titleLength, titleProblem, truncate, truncateAtWord, truncateList, withoutNotes } from './seo';

describe('truncate', () => {
    it('keeps a value that fits, and cuts a longer one at a word boundary with an ellipsis', () => {
        expect(truncate('short', 10)).toBe('short');
        expect(truncate('to think, to consider', 10)).toBe('to think,…');
    });
});

describe('searchablePattern', () => {
    it.each([
        ['～を問わず', 'を問わず'],
        ['Noun を余儀なくされる', 'を余儀なくされる'],
        ['Noun から Noun に 至る まで', 'から…に至るまで'],
        ['Noun1 も Noun1 なら、Noun2 も Noun2 だ', 'も…なら、…も…だ'],
        ['～たら いかがですか', 'たらいかがですか'],
        ['い-Adjective て', 'て'],
        ['Verb-te kureru', 'te kureru'],
        ['〜ga Verb rareru', 'ga rareru'],
        ['A は B より～', 'A は B より'],
    ])('%s -> %s', (pattern, expected) => {
        expect(searchablePattern(pattern)).toBe(expected);
    });

    // A placeholder between two Japanese runs leaves its gap: joined, they read as another word (#349).
    it.each([
        ['～を～として', 'を…として'],
        ['～か～ないかのうちに', 'か…ないかのうちに'],
        ['～が Verb られる', 'が…られる'],
        ['Verb ようか Verbるまいか', 'ようか…るまいか'],
        // "Verbる" is one slot, a verb in its dictionary form: its る goes with it.
        ['Verbる までもない', 'までもない'],
    ])('keeps the gap of a placeholder in the middle: %s -> %s', (pattern, expected) => {
        expect(searchablePattern(pattern)).toBe(expected);
    });

    it('returns an empty string for a pattern made only of placeholders', () => {
        expect(searchablePattern('Verb')).toBe('');
    });
});

describe('withoutNotes', () => {
    it('drops every note in parentheses, keeping the glosses', () => {
        expect(withoutNotes('student council (details vary), board (of a school)')).toBe('student council, board');
        expect(withoutNotes('to eat')).toBe('to eat');
    });
});

describe('sentenceCase', () => {
    it.each([
        ['causative (させる)', 'Causative (させる)'],
        ['て-form', 'て-form'],
        ['na-adjective adverbial (に)', 'na-adjective adverbial (に)'],
    ])('%s -> %s', (text, expected) => {
        expect(sentenceCase(text)).toBe(expected);
    });
});

describe('quotedGlosses', () => {
    it('joins at most two quoted equivalents', () => {
        expect(quotedGlosses("'not always', 'not necessarily', 'hardly'")).toBe('not always, not necessarily');
    });

    it('does not end a quote at an apostrophe inside a word', () => {
        expect(quotedGlosses("Emphasis; 'isn't it?', 'right?'.")).toBe("isn't it?, right?");
    });

    it('does not open a quote at the possessive written alone', () => {
        expect(quotedGlosses("の links two nouns, like 's or 'of': 私の本, my book.")).toBe('of');
    });

    it('returns undefined when nothing is quoted', () => {
        expect(quotedGlosses('Expresses a desire.')).toBeUndefined();
    });

    it("opens a quote where QUOTE's balance check counts one, around 's too", () => {
        // Each gloss is one opening and one closing quote: QUOTE counts exactly those, so the
        // two agree on which 's is an apostrophe and which ' opens a gloss.
        const explanations = [
            "の links two nouns, like 's or 'of': 私の本, my book.",
            "Emphasis; 'isn't it?', 'right?'.",
            "The speaker's 'own' view, as in 'it's mine'.",
            "'s alone, then 'so' and 'such'.",
        ];
        for (const explanation of explanations) {
            const glosses = quotedGlosses(explanation)?.split(', ') ?? [];
            expect(explanation.match(QUOTE)?.length ?? 0, explanation).toBe(glosses.length * 2);
        }
    });
});

describe('titleLength and titleProblem (#349)', () => {
    it('counts characters in English, Japanese among them, and a Chinese or Japanese character twice in Chinese', () => {
        expect(titleLength('思う meaning', 'en')).toBe(10);
        expect(titleLength('思う meaning', 'zh-hans')).toBe(12);
        expect(titleLength('（）：', 'zh-hans')).toBe(6);
    });

    it("names a title over its locale's limit, and none within it", () => {
        expect(titleProblem('a'.repeat(65), 'en')).toBeNull();
        expect(titleProblem('a'.repeat(66), 'en')).toBe(`"${'a'.repeat(66)}" is 66 long, over en's 65`);
        expect(titleProblem('词'.repeat(30), 'zh-hans')).toBeNull();
        expect(titleProblem('词'.repeat(31), 'zh-hans')).not.toBeNull();
    });
});

describe('fitTitle', () => {
    it('keeps a title that fits as it is', () => {
        expect(fitTitle('en', { lead: '思う (おもう) meaning', joiner: ': ', middle: 'to think', tail: ' | JLPT N4' })).toBe('思う (おもう) meaning: to think | JLPT N4');
    });

    it('drops whole glosses from the middle first, then cuts the one left at a word', () => {
        const lead = 'a'.repeat(40);
        expect(fitTitle('en', { lead, joiner: ': ', middle: 'to think, to consider', tail: ' | N4' })).toBe(`${lead}: to think | N4`);
        expect(fitTitle('en', { lead, joiner: ': ', middle: 'to think very hard about it', tail: ' | N4' })).toBe(`${lead}: to think very… | N4`);
    });

    it('cuts the gloss left at a word, never inside one, and drops it for the lead alone when not even its first word fits', () => {
        const lead = 'a'.repeat(50);
        expect(fitTitle('en', { lead, joiner: ': ', middle: 'how about if, what if', tail: ' | N4' })).toBe(`${lead}: how… | N4`);
        expect(fitTitle('en', { lead, joiner: ': ', middle: 'considerably more', tail: ' | N4', alone: `${lead} and usage` })).toBe(`${lead} and usage | N4`);
    });

    it('drops a middle with no room left, with its joiner, and cuts a lead too long even alone', () => {
        expect(fitTitle('en', { lead: 'a'.repeat(60), joiner: ': ', middle: 'to think', tail: ' | N4' })).toBe(`${'a'.repeat(60)} | N4`);
        const cut = fitTitle('en', { lead: 'word '.repeat(20).trim(), tail: ' | JLPT N4 grammar' });
        expect(titleLength(cut, 'en')).toBeLessThanOrEqual(65);
        expect(cut.endsWith('word…')).toBe(true);
    });
});

describe('shortenedList and truncateList', () => {
    it('drops the last items while more than one is left, whatever the separator', () => {
        expect(truncateList('to think, to consider', 10)).toBe('to think');
        expect(shortenedList('想、认为', candidate => candidate.length <= 2, item => item)).toBe('想');
    });

    it('never cuts inside parentheses', () => {
        expect(truncateList('to take (a photograph, etc.), to snap', 30)).toBe('to take (a photograph, etc.)');
        // One item too long alone is cut at a word, as any other, never leaving its parenthesis open.
        expect(truncateList('to take (a photograph, a picture, etc.)', 25)).toBe('to take…');
    });

    it('cuts a first item too long alone at a word', () => {
        expect(truncateList('to be thoroughly exhausted, tired', 20)).toBe('to be thoroughly…');
    });

    it('never cuts an English word by its characters, and cuts Chinese, written without spaces, by them', () => {
        expect(truncateList('considerably', 8)).toBe('');
        expect(shortenedList('想想想想想', candidate => candidate.length <= 3, item => truncateAtWord(item, 3))).toBe('想想…');
    });
});

describe('truncateAtWord', () => {
    it('cuts at a word, never inside one nor inside a quote or parentheses', () => {
        expect(truncateAtWord('describes what is special about B', 22)).toBe('describes what is…');
        expect(truncateAtWord("Express 'nothing else but' that", 20)).toBe('Express…');
        expect(truncateAtWord('modifying the verb (adverbial use)', 30)).toBe('modifying the verb…');
        expect(truncateAtWord('considerably', 8)).toBe('');
    });
});

describe('fitProse', () => {
    it('keeps prose that fits', () => {
        expect(fitProse('Making polite suggestions.', 40)).toBe('Making polite suggestions.');
    });

    it('drops its last sentences, then its last clauses, the one kept ending in a stop', () => {
        expect(fitProse('Indicates a range. Used with numbers and measurements.', 30)).toBe('Indicates a range.');
        expect(fitProse('Indicates that there is something unique about A and describes what is special about B.', 60)).toBe('Indicates that there is something unique about A.');
        expect(fitProse("Express the idea of 'only', 'no other option but', 'nothing else but'.", 60)).toBe("Express the idea of 'only', 'no other option but'.");
    });

    it('never ends inside parentheses, and is empty when not even its first clause fits', () => {
        expect(fitProse('Used to connect an い-adjective to a verb, modifying the verb (adverbial use).', 50)).toBe('Used to connect an い-adjective to a verb.');
        expect(fitProse('Describes what is special about the subject of the sentence.', 20)).toBe('');
    });
});

describe('HAS_JAPANESE and kanaRomaji', () => {
    it('finds Japanese script, and none in English', () => {
        expect(HAS_JAPANESE.test('を問わず')).toBe(true);
        expect(HAS_JAPANESE.test('Negative Polite Form')).toBe(false);
    });

    it("spells a kana pattern's runs in Hepburn, a gap as a space, and nothing for kanji", () => {
        expect(kanaRomaji('A とか B とか')).toBe('A toka B toka');
        expect(kanaRomaji('を…として')).toBe('wo toshite');
        expect(kanaRomaji('を問わず')).toBe('');
    });
});

describe('grammarSaid', () => {
    it('names a pattern as searched, with its gap, and its romaji', () => {
        expect(grammarSaid(grammarPoint({ title: '～を～として', romaji: '〜wo〜toshite' }))).toEqual({ pattern: 'を…として', romaji: 'wo toshite' });
    });

    it('drops a dictionary-form slot from the romaji as from the pattern', () => {
        expect(grammarSaid(grammarPoint({ title: 'Verbる までもない', romaji: '〜ru made mo nai' }))).toEqual({ pattern: 'までもない', romaji: 'made mo nai' });
    });

    it("takes a conjugation's pattern from after its colon", () => {
        const point = grammarPoint({ title: 'Polite past negative: Verb ませんでした', romaji: undefined, kind: 'inflection', derives: 'polite past negative (ませんでした)' });
        expect(grammarSaid(point)).toEqual({ pattern: 'ませんでした', romaji: 'masendeshita', derives: 'polite past negative (ませんでした)' });
    });
});

describe('conjugationForm', () => {
    it.each([
        ['polite past negative (ませんでした)', 'polite past negative form'],
        ['て-form', 'て-form'],
        ['i-adjective negative polite', 'i-adjective negative polite form'],
        ['ず (negative adverbial)', 'negative adverbial form (ず)'],
        ['たい (desiderative)', 'desiderative form (たい)'],
        ['ちゃった (て-form contraction)', 'て-form contraction (ちゃった)'],
    ])('%s -> %s', (derives, expected) => {
        expect(conjugationForm(derives)).toBe(expected);
    });
});

describe('searchableRomaji', () => {
    it.each([
        ['〜ni moraimasu', 'ni moraimasu'],
        ['Verb-te aru', 'te aru'],
        ['つづける, tsuzukeru', 'tsuzukeru'],
        ['tokidoki～', 'tokidoki'],
        ['～? sore tomo ～?', 'sore tomo'],
    ])('%s -> %s', (romaji, expected) => {
        expect(searchableRomaji(romaji)).toBe(expected);
    });
});

describe('explanationSentence and glossCopy: learner-facing text, no "～" and no ";"', () => {
    it('drops a clause that only lists the glosses the description quotes', () => {
        expect(explanationSentence("Used to indicate the frequency of an event; 'sometimes', 'occasionally', 'now and then'."))
            .toBe('Used to indicate the frequency of an event.');
    });

    it('joins the other clauses with commas, writes "～" as an ellipsis, and ends in a stop', () => {
        expect(explanationSentence('to become; to change into')).toBe('To become, to change into.');
        expect(explanationSentence("Expresses 'not to mention ~, even ~'")).toBe("Expresses 'not to mention..., even...'.");
    });

    it('keeps an explanation that is only glosses rather than leave nothing', () => {
        expect(explanationSentence("'sometimes'; 'occasionally'")).toBe("'sometimes', 'occasionally'.");
    });

    it('rewrites a gloss list the same way', () => {
        expect(glossCopy('depending on; based on')).toBe('depending on, based on');
        expect(glossCopy('B is more ～ than A')).toBe('B is more... than A');
    });
});
