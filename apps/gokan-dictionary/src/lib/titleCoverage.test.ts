import { describe, it, expect } from 'vitest';
import { headwordOf, secondaryForm } from '@gokan/dataset-schema';
import { checkoutData, resolveCompiledDir } from './dataset.server';
import { messagesFor } from './messages';
import { politeFormOf } from './politeForm';
import { romajiOf } from './romaji';
import { QUOTE, explanationSentence, glossCopy, quotedGlosses, titleProblem } from './seo';
import type { DictionaryData } from './types';

// Every word, kanji and grammar page's title within its locale's limit (TITLE_LIMITS, #349), and
// every grammar description in the shape search engines use, over the whole dataset. Those pages
// render on request in CI's build, so check-build, which holds every built page's title to the same
// limit (the list pages, in each locale), never sees them; the list pages are its alone, since
// building them all here takes minutes. A title over its limit is a template to rework, never an
// exemption.
const english: DictionaryData = checkoutData(resolveCompiledDir(), 'en');
const chinese: DictionaryData = checkoutData(resolveCompiledDir(), 'zh-hans');

/** A search result's description, cut to it (en.ts's DESCRIPTION_LENGTH). */
const DESCRIPTION_LENGTH = 160;

/**
 * Why a title's cut meaning was cut inside a word, or null: the part kept before "…" is followed in
 * `source` (the meaning it was cut from) by a space or a separator, never by a letter.
 */
function cutInsideWord(title: string, source: string): string | null {
    const kept = /: (.+?)…/.exec(title)?.[1];
    if (kept === undefined || !source.startsWith(kept)) return null;
    return /\p{L}/u.test(source.charAt(kept.length)) ? `"${title}" cuts "${source}" inside a word` : null;
}

/** Whether `text` closes every parenthesis and quote it opens (QUOTE: an apostrophe is none). */
const balanced = (text: string) =>
    (text.match(/\(/g)?.length ?? 0) === (text.match(/\)/g)?.length ?? 0)
    && (text.match(QUOTE)?.length ?? 0) % 2 === 0
    && (text.match(/"/g)?.length ?? 0) % 2 === 0;

/** A placeholder in a pattern's middle, between two Japanese characters: the two must never be joined. */
const MIDDLE_PLACEHOLDER = /([\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])\s*(?:(?:[～〜]|(?:[いな]-)?\b(?:i-Adjective|na-Adjective|Adjective|Noun|Verb)\d?)\s*)+([\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])/gu;

// Reading every vocab file is the cost, as in romajiCoverage.test.ts: a hang guard, not a loosening.
const WHOLE_DATASET_TIMEOUT_MS = 180_000;

describe('titles fit their locale over the whole dataset', () => {
    it('every English word page: its title cut at a word, a description within 160 with its meaning quoted whole, and every verb names its polite form', { timeout: WHOLE_DATASET_TIMEOUT_MS }, async () => {
        const { meta } = messagesFor('en');
        const problems: string[] = [];
        let verbs = 0;
        for (const id of await english.vocabIds()) {
            const vocab = await english.vocab(id);
            const { title, description } = meta.vocab(vocab);
            const problem = titleProblem(title, 'en') ?? cutInsideWord(title, vocab.senses[0]?.glosses.slice(0, 2).join(', ') ?? '');
            if (problem) problems.push(`${id}: ${problem}`);
            if (description.length > DESCRIPTION_LENGTH) problems.push(`${id}: "${description}" is over ${DESCRIPTION_LENGTH}`);
            // A meaning is cut inside its quote only when even its first gloss, without its notes and
            // with no polite form nor tail, is over the length.
            const word = `${headwordOf(vocab)} (${secondaryForm(vocab)}, ${romajiOf(vocab.reading.primary)})`;
            const firstGloss = vocab.senses[0]?.glosses[0] ?? '';
            const shortest = `${word} means "${firstGloss.replace(/\s*\([^()]*\)/g, '').trim()}".`;
            if (description.includes('…"') && shortest.length <= DESCRIPTION_LENGTH) problems.push(`${id}: "${description}" quotes its meaning cut`);
            const polite = politeFormOf(vocab);
            if (polite) {
                verbs += 1;
                // In full, or its romaji alone (what the searches type) where the full form leaves its
                // meaning no room; left out only where even its romaji leaves the first gloss none.
                const named = description.includes(`polite ${polite.written} (${polite.romaji})`) || description.includes(`polite ${polite.romaji},`);
                const roomless = `${word}, polite ${polite.romaji}, means "${firstGloss}" in English.`.length > DESCRIPTION_LENGTH;
                if (!named && !roomless) problems.push(`${id}: "${description}" does not name its polite form`);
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

    it('every grammar point: its title, and a description within 160 that opens with its pattern, its romaji and "means", cut at a clause, with no "～" or ";"', async () => {
        const problems: string[] = [];
        const ids = await english.grammarIds();
        for (const id of ids) {
            const point = await english.grammarPoint(id);
            for (const locale of ['en', 'zh-hans'] as const) {
                const problem = titleProblem(messagesFor(locale).meta.grammar(point).title, locale);
                if (problem) problems.push(`${id}: ${problem}`);
            }
            const { title, description } = messagesFor('en').meta.grammar(point);
            const quoted = quotedGlosses(point.shortExplanation);
            const cut = quoted === undefined ? null : cutInsideWord(title, glossCopy(quoted));
            if (cut) problems.push(`${id}: ${cut}`);
            if (description.length > DESCRIPTION_LENGTH) problems.push(`${id}: "${description}" is over ${DESCRIPTION_LENGTH}`);
            if (!balanced(description)) problems.push(`${id}: "${description}" leaves a parenthesis or a quote open`);
            // A letter before "…" is a cut inside a clause, unless the source wrote that ellipsis itself ("both…and…").
            const source = `${explanationSentence(point.shortExplanation)} ${quoted === undefined ? '' : glossCopy(quoted)}`;
            for (const [cutAt] of description.matchAll(/\p{sc=Latin}+…/gu)) if (!source.includes(cutAt)) problems.push(`${id}: "${description}" is cut inside a clause at "${cutAt}"`);
            // A conjugation names its form in words: "the negative adverbial form (ず)", never "the ず form".
            if (point.kind === 'inflection') {
                const form = /(?:means the|^The) (.+?) in Japanese\./.exec(description)?.[1];
                if (form === undefined || !/[A-Za-z]/.test(form.replace(/\(.*\)/, ''))) problems.push(`${id}: "${description}" does not name its form in words`);
                if (description.startsWith('The ')) continue;
            }
            // The pattern, its romaji in Latin letters in parentheses, then "means": "ときどき (tokidoki) means".
            const opening = /^(.+?) (?:\(([\x20-\x7e\u00c0-\u024f]+)\) )?means\b/.exec(description);
            if (!opening) problems.push(`${id}: "${description}" does not open with its pattern and "means"`);
            else {
                if (!/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u.test(opening[1])) problems.push(`${id}: "${description}" opens with no Japanese before "means"`);
                // A romaji wherever one can be had: a pattern with kanji and no romaji in the dataset has none to give.
                if (opening[2] === undefined && (point.romaji || !/\p{sc=Han}/u.test(opening[1])) && /[\p{sc=Hiragana}\p{sc=Katakana}]/u.test(opening[1])) problems.push(`${id}: "${description}" has no romaji`);
                // Two Japanese runs a placeholder kept apart in the source are never joined.
                for (const [, before, after] of point.title.matchAll(MIDDLE_PLACEHOLDER)) {
                    if (opening[1].includes(`${before}${after}`)) problems.push(`${id}: "${description}" joins ${before} and ${after} across a placeholder of "${point.title}"`);
                }
            }
            if (/[～〜;；]/.test(description)) problems.push(`${id}: "${description}" has a "～" or a ";"`);
        }
        expect(ids.length).toBeGreaterThan(500);
        expect(problems).toEqual([]);
    });
});
