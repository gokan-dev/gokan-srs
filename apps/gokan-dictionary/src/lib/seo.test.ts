import { describe, it, expect } from 'vitest';
import { explanationSentence, fitTitle, glossCopy, quotedGlosses, searchableRomaji, searchablePattern, sentenceCase, shortenedList, titleLength, titleProblem, truncate, truncateList } from './seo';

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
        ['Noun から Noun に 至る まで', 'からに至るまで'],
        ['Noun1 も Noun1 なら、Noun2 も Noun2 だ', 'もなら、もだ'],
        ['い-Adjective て', 'て'],
        ['Verb-te kureru', 'te kureru'],
        ['〜ga Verb rareru', 'ga rareru'],
        ['A は B より～', 'A は B より'],
    ])('%s -> %s', (pattern, expected) => {
        expect(searchablePattern(pattern)).toBe(expected);
    });

    it('returns an empty string for a pattern made only of placeholders', () => {
        expect(searchablePattern('Verb')).toBe('');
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

    it('returns undefined when nothing is quoted', () => {
        expect(quotedGlosses('Expresses a desire.')).toBeUndefined();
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
        // One item too long alone is cut at a word, as any other.
        expect(truncateList('to take (a photograph, a picture, etc.)', 25)).toBe('to take (a photograph, a…');
    });

    it('cuts a first item too long alone at a word', () => {
        expect(truncateList('to be thoroughly exhausted, tired', 20)).toBe('to be thoroughly…');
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
