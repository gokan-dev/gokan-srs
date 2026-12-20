// Text tools the titles and descriptions are written with (lib/messages): shortening, casing, and
// a grammar pattern or explanation as a learner searches it. Kept apart from the catalogs so each
// is tested once, whatever locale writes with it.

import type { Locale } from './servedLocales';

/** `value` cut to `maxLength`, an ellipsis marking the cut. */
export function truncate(value: string, maxLength: number): string {
    if (value.length <= maxLength) return value;
    return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

/** The separators of a list of glosses: "to think, to consider", "想；认为", "思う、考える". */
const LIST_SEPARATOR = /\s*(?:[,;、，；])\s*/;

/** Whether `text` closes every parenthesis it opens: a list is never cut inside "(a photograph, etc.)". */
const balanced = (text: string) => (text.match(/[(（]/g)?.length ?? 0) === (text.match(/[)）]/g)?.length ?? 0);

/**
 * A list of glosses shortened to fit `fits`: its last items dropped while more than one is left
 * ("to think, to consider" -> "to think"), so a cut never falls inside a word nor inside
 * parentheses, and only a first item too long alone cut, an ellipsis marking the cut (`cut`).
 * Empty when not even that fits.
 */
export function shortenedList(value: string, fits: (candidate: string) => boolean, cut: (item: string) => string): string {
    if (fits(value)) return value;
    const separators = [...value.matchAll(new RegExp(LIST_SEPARATOR, 'g'))].filter(separator => balanced(value.slice(0, separator.index)));
    for (const separator of separators.reverse()) {
        const shorter = value.slice(0, separator.index);
        if (fits(shorter)) return shorter;
    }
    return cut(separators.length > 0 ? value.slice(0, separators[separators.length - 1].index) : value);
}

/** `value`, a list of glosses, shortened to `maxLength` characters (shortenedList), a cut at a word. */
export function truncateList(value: string, maxLength: number): string {
    const fits = (candidate: string) => candidate.length <= maxLength;
    return shortenedList(value, fits, item => cutAtWord(item, fits));
}

/**
 * Entry titles are sentence case: "causative (させる)" -> "Causative (させる)". "i-adjective" and
 * "na-adjective" stay lowercase, as learners write them ("I-adjective" reads as a typo), and a
 * title starting with Japanese has no case to change.
 */
export function sentenceCase(text: string): string {
    if (/^(?:i|na)-/.test(text)) return text;
    return text.charAt(0).toUpperCase() + text.slice(1);
}

// Slot placeholders the dataset writes into patterns ("Noun を余儀なくされる", "い-Adjective く",
// "Verb-te kureru"). Nobody types them into a search box.
const PATTERN_PLACEHOLDER = /(?:[いな]-)?\b(?:i-Adjective|na-Adjective|Adjective|Noun|Verb)\d?/g;

/**
 * A grammar pattern as a learner searches it: "～を問わず" -> "を問わず", "Noun から Noun に至る"
 * -> "からに至る", "Verb-te kureru" -> "te kureru". Japanese is written without spaces, so the
 * gaps a removed placeholder leaves between Japanese characters close up; romaji keeps its own.
 */
export function searchablePattern(pattern: string): string {
    return pattern
        .replace(PATTERN_PLACEHOLDER, ' ')
        .replace(/[～〜~+]/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/(?<=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー、。]) (?=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー、。])/gu, '')
        .replace(/^[\s\-:、,?？]+|[\s\-:、,?？]+$/g, '');
}

/** Japanese script and the punctuation that goes with it. */
const JAPANESE = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー、。・]+/gu;

/**
 * A grammar point's romaji as a learner types it: its placeholders gone as searchablePattern drops
 * them ("〜ni moraimasu" -> "ni moraimasu", "Verb-te aru" -> "te aru"), and any kana written beside
 * it ("つづける, tsuzukeru" -> "tsuzukeru").
 */
export function searchableRomaji(romaji: string): string {
    return searchablePattern(romaji)
        .replace(JAPANESE, ' ')
        .replace(/\s+/g, ' ')
        .replace(/^[\s\-:,.]+|[\s\-:,.]+$/g, '');
}

/** A "～" in English text as an ellipsis: "not difficult to ~" -> "not difficult to...". */
const withoutTilde = (text: string) => text.replace(/\s*[～〜~]\s*/g, '... ').replace(/\.\.\. ([,.'"])/g, '...$1').replace(/\s+/g, ' ').trim();

/** Quoted glosses as a description quotes them: no "～" (withoutTilde), a ";" between two a comma. */
export function glossCopy(gloss: string): string {
    return withoutTilde(gloss).replace(/\s*[;；]\s*/g, ', ').replace(/,\s*$/, '');
}

/** A clause that only lists quoted glosses ("'sometimes', 'occasionally'"): nothing left once they are gone. */
const onlyGlosses = (clause: string) => /'/.test(clause) && clause.replace(/(?<![A-Za-z])'.+?'(?![A-Za-z])/g, '').replace(/\b(?:or|and|e\.g\.)\b|[\s,.]/g, '') === '';

/**
 * A grammar point's short explanation as one sentence of a description, which is learner-facing
 * text: no "～" (an ellipsis in its place: "not difficult to ~" -> "not difficult to..."), no ";"
 * (its clauses joined by commas), a clause that only lists the glosses the description already
 * quotes left out ("Used to indicate the frequency of an event; 'sometimes', 'occasionally'" ->
 * "Used to indicate the frequency of an event."), capitalised and ending in a stop.
 */
export function explanationSentence(explanation: string): string {
    const clauses = withoutTilde(explanation)
        .split(/\s*[;；]\s*/)
        .map(clause => clause.trim().replace(/[.。]$/, ''))
        .filter(clause => clause !== '');
    const kept = clauses.filter(clause => !onlyGlosses(clause));
    const text = (kept.length > 0 ? kept : clauses).join(', ').trim();
    if (text === '') return '';
    return sentenceCase(/[.!?…]$/.test(text) ? text : `${text}.`);
}

/**
 * The quoted English equivalents in a short explanation ("Means 'regardless of' or
 * 'irrespective of'." -> "regardless of, irrespective of"), at most two. The lookarounds keep
 * an apostrophe inside a word ("isn't") from closing a quote.
 */
export function quotedGlosses(explanation: string): string | undefined {
    const glosses = [...explanation.matchAll(/(?<![A-Za-z])'(.+?)'(?![A-Za-z])/g)]
        .map(match => match[1].trim())
        .filter(gloss => gloss.length > 0)
        .slice(0, 2);
    return glosses.length > 0 ? glosses.join(', ') : undefined;
}

/**
 * How long a title may be in each locale, and how it is measured (#349). A result line is cut by
 * its width in pixels, which no engine documents as a count. English: 65 characters, a third-party
 * checker's reading of Bing's guideline (PowerMapper; Bing Webmaster Tools flagged "Title too long"
 * on titles past it), each character counted once, Japanese in an English title too, as that
 * checker counts. Chinese: 60, each Chinese or Japanese character counted twice (`wide`): a CJK
 * character is about twice the width of an average Latin one in the fonts results are set in
 * (20px Arial: about 9px for a Latin letter, 20px for a CJK character), so 30 Chinese characters
 * fill about the width 60 Latin ones do, inside the ~600px Google shows before its ellipsis.
 */
export const TITLE_LIMITS: Record<Locale, { max: number; wide: 1 | 2 }> = {
    en: { max: 65, wide: 1 },
    'zh-hans': { max: 60, wide: 2 },
};

/** A wide character: Chinese or Japanese script, CJK punctuation, a fullwidth form. */
const WIDE = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\u3000-\u303f\uff00-\uffef]/u;

/** A title's length as its locale measures it (TITLE_LIMITS): code points, a wide one counted `wide` times. */
export function titleLength(title: string, locale: Locale): number {
    const { wide } = TITLE_LIMITS[locale];
    let length = 0;
    for (const character of title) length += WIDE.test(character) ? wide : 1;
    return length;
}

/** Why a title is too long for its locale, or null when it fits. */
export function titleProblem(title: string, locale: Locale): string | null {
    const length = titleLength(title, locale);
    const { max } = TITLE_LIMITS[locale];
    return length > max ? `"${title}" is ${length} long, over ${locale}'s ${max}` : null;
}

/**
 * `value` cut, an ellipsis marking the cut, as far as `fits` allows of the cut with its ellipsis:
 * whole words dropped from its end while one is left, then, for one word too long alone (or
 * Chinese, written without spaces), characters. Empty when not even a character fits.
 */
function cutAtWord(value: string, fits: (candidate: string) => boolean): string {
    if (fits(value)) return value;
    const ended = (kept: string) => `${kept.replace(/[\s,;:、，；：]+$/u, '')}…`;
    const words = value.split(' ');
    while (words.length > 1 && !fits(ended(words.join(' ')))) words.pop();
    if (words.length > 1) return ended(words.join(' '));
    const characters = [...value];
    while (characters.length > 0 && !fits(ended(characters.join('')))) characters.pop();
    return characters.length > 0 ? ended(characters.join('')) : '';
}

/** `value` cut at a word to at most `room` as `locale` measures a title (cutAtWord). */
const fitted = (value: string, room: number, locale: Locale) => cutAtWord(value, candidate => titleLength(candidate, locale) <= room);

/**
 * A title from a fixed `lead`, a `middle` cut to whatever room the limit leaves (a meaning, a list
 * of words: whole items dropped first, shortenedList), and a fixed `tail`. A middle with no room
 * left is dropped with what joins it (`joiner`, such as ": "); a lead and tail too long even alone
 * lose the tail and the lead is cut, so no title is ever over its locale's limit.
 */
export function fitTitle(locale: Locale, parts: { lead: string; joiner?: string; middle?: string; tail?: string }): string {
    const { lead, joiner = '', middle = '', tail = '' } = parts;
    const { max } = TITLE_LIMITS[locale];
    const room = max - titleLength(`${lead}${joiner}${tail}`, locale);
    // Fewer than a few characters of meaning say nothing: the title goes without it.
    const cut = middle === '' || room < 8 ? '' : shortenedList(middle, candidate => titleLength(candidate, locale) <= room, item => fitted(item, room, locale));
    const title = cut === '' ? `${lead}${tail}` : `${lead}${joiner}${cut}${tail}`;
    return titleLength(title, locale) <= max ? title : fitted(lead, max, locale);
}
