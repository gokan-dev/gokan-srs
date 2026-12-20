import { describe, it, expect } from 'vitest';
import { checkoutData, resolveCompiledDir } from './dataset.server';
import { messagesFor } from './messages';
import { politeFormOf } from './politeForm';
import { titleProblem } from './seo';
import type { DictionaryData } from './types';

// Every word, kanji and grammar page's title within its locale's limit (TITLE_LIMITS, #349), and
// every grammar description in the shape search engines use, over the whole dataset. Those pages
// render on request in CI's build, so check-build, which holds every built page's title to the same
// limit (the list pages, in each locale), never sees them; the list pages are its alone, since
// building them all here takes minutes. A title over its limit is a template to rework, never an
// exemption.
const english: DictionaryData = checkoutData(resolveCompiledDir(), 'en');
const chinese: DictionaryData = checkoutData(resolveCompiledDir(), 'zh-hans');

// Reading every vocab file is the cost, as in romajiCoverage.test.ts: a hang guard, not a loosening.
const WHOLE_DATASET_TIMEOUT_MS = 180_000;

describe('titles fit their locale over the whole dataset', () => {
    it('every English word page, and every verb names its polite form in its description', { timeout: WHOLE_DATASET_TIMEOUT_MS }, async () => {
        const { meta } = messagesFor('en');
        const problems: string[] = [];
        let verbs = 0;
        for (const id of await english.vocabIds()) {
            const vocab = await english.vocab(id);
            const { title, description } = meta.vocab(vocab);
            const problem = titleProblem(title, 'en');
            if (problem) problems.push(`${id}: ${problem}`);
            const polite = politeFormOf(vocab);
            if (polite) {
                verbs += 1;
                if (!description.includes(`polite ${polite.written} (${polite.romaji})`)) problems.push(`${id}: "${description}" does not name its polite form`);
            }
        }
        expect(verbs).toBeGreaterThan(1000);
        expect(problems).toEqual([]);
    });

    it('every Chinese word page', { timeout: WHOLE_DATASET_TIMEOUT_MS }, async () => {
        const text = chinese.localeText;
        if (text === null) throw new Error('no Chinese text in the checkout');
        const { meta } = messagesFor('zh-hans');
        const problems: string[] = [];
        const ids = await text.wordIds();
        for (const id of ids) {
            const word = await text.wordText(id);
            const problem = titleProblem(meta.vocab(await chinese.vocab(id), word ?? undefined).title, 'zh-hans');
            if (problem) problems.push(`${id}: ${problem}`);
        }
        expect(ids.length).toBeGreaterThan(1000);
        expect(problems).toEqual([]);
    });

    it('every kanji page, in each locale', async () => {
        const kanji = await english.kanjiList();
        const problems = (['en', 'zh-hans'] as const).flatMap(locale => kanji.map(entry => titleProblem(messagesFor(locale).meta.kanji(entry, 0).title, locale)));
        expect(kanji.length).toBeGreaterThan(1000);
        expect(problems.filter(problem => problem !== null)).toEqual([]);
    });

    it('every grammar point: its title, and a description that opens with its pattern, its romaji and "means", with no "～" or ";"', async () => {
        const problems: string[] = [];
        const ids = await english.grammarIds();
        for (const id of ids) {
            const point = await english.grammarPoint(id);
            for (const locale of ['en', 'zh-hans'] as const) {
                const problem = titleProblem(messagesFor(locale).meta.grammar(point).title, locale);
                if (problem) problems.push(`${id}: ${problem}`);
            }
            const { description } = messagesFor('en').meta.grammar(point);
            // The pattern, its romaji in Latin letters in parentheses, then "means": "ときどき (tokidoki) means".
            const opening = /^(.+?) (?:\(([\x20-\x7e\u00c0-\u024f]+)\) )?means\b/.exec(description);
            if (!opening) problems.push(`${id}: "${description}" does not open with its pattern and "means"`);
            // A romaji wherever one can be had: a pattern with kanji and no romaji in the dataset has none to give.
            else if (opening[2] === undefined && (point.romaji || !/\p{sc=Han}/u.test(opening[1])) && /[\p{sc=Hiragana}\p{sc=Katakana}]/u.test(opening[1])) problems.push(`${id}: "${description}" has no romaji`);
            if (/[～〜;；]/.test(description)) problems.push(`${id}: "${description}" has a "～" or a ";"`);
        }
        expect(ids.length).toBeGreaterThan(500);
        expect(problems).toEqual([]);
    });
});
