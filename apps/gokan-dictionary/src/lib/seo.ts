// Text tools the titles and descriptions are written with (lib/messages): shortening, casing, and
// a grammar pattern or explanation as a learner searches it. Kept apart from the catalogs so each
// is tested once, whatever locale writes with it.

import type { GrammarPoint } from '@gokan/dataset-schema';
import { romajiOf } from './romaji';
import type { Locale } from './servedLocales';

/** Chinese and Japanese script, the one class every test for Japanese text here is built from. */
const SCRIPT = String.raw`\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}`;

/** Any Japanese script: a pattern with none is no pattern a learner types (an inflection named in English). */
export const HAS_JAPANESE = new RegExp(`[${SCRIPT}]`, 'u');

/** Japanese script and the punctuation that goes with it. */
const JAPANESE = new RegExp(`[${SCRIPT}ー、。・]+`, 'gu');

/** `value` cut to `maxLength`, an ellipsis marking the cut. */
export function truncate(value: string, maxLength: number): string {
    if (value.length <= maxLength) return value;
    return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

/** The separators of a list of glosses: "to think, to consider", "想；认为", "思う、考える". */
const LIST_SEPARATOR = /\s*(?:[,;、，；])\s*/;

/** A quote that opens: not inside a word ("isn't"), nor the possessive written alone ("like 's"). */
const OPEN_QUOTE = String.raw`(?<![A-Za-z])'(?!s\b)`;

/** A single quote, not an apostrophe: none inside a word ("isn't"), nor before a possessive s ("from...'s"). */
export const QUOTE = new RegExp(String.raw`${OPEN_QUOTE}|(?<=[A-Za-z])'(?![A-Za-z])`, 'g');

/** A quoted run: an opening quote, then the shortest text up to a quote no letter follows. */
const QUOTED = new RegExp(String.raw`${OPEN_QUOTE}(.+?)'(?![A-Za-z])`, 'g');

/**
 * Whether `text` closes every parenthesis and quote it opens: a cut never falls inside
 * "(a photograph, etc.)" nor inside "'nothing else but'".
 */
const balanced = (text: string) =>
    (text.match(/[(（]/g)?.length ?? 0) === (text.match(/[)）]/g)?.length ?? 0)
    && (text.match(QUOTE)?.length ?? 0) % 2 === 0
    && (text.match(/"/g)?.length ?? 0) % 2 === 0;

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
// "Verb-te kureru"), "～" among them. Nobody types them into a search box. "Verbる" before a space
// is one slot, a verb in its dictionary form ("Verbる までもない"): its る is no part of the pattern.
const PATTERN_PLACEHOLDER = /(?:[いな]-)?\b(?:i-Adjective|na-Adjective|Adjective|Noun|Verb)\d?(?:る(?=\s|$))?|[～〜~]/gu;

/** Where a placeholder sat, until searchablePattern decides what it leaves. */
const SLOT = '\u{e000}';

/**
 * A grammar pattern as a learner searches it: "～を問わず" -> "を問わず", "Verb-te kureru" ->
 * "te kureru". Japanese is written without spaces, so the spaces between Japanese characters close
 * up ("Verb ている" -> "ている", "～たら いかがですか" -> "たらいかがですか"); romaji keeps its own. A
 * placeholder between two Japanese runs leaves its gap as "…", where a reader puts the slot's
 * word ("～を～として" -> "を…として", "Noun から Noun に至る" -> "から…に至る"): joined, they read as
 * another word ("がられる" is a form of its own). One at either end is dropped.
 */
export function searchablePattern(pattern: string): string {
    const japanese = `[${SCRIPT}ー、。]`;
    return pattern
        .replace(PATTERN_PLACEHOLDER, SLOT)
        .replace(/\+/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(new RegExp(`(?<=${japanese})[\\s${SLOT}]*${SLOT}[\\s${SLOT}]*(?=${japanese})`, 'gu'), '…')
        .replace(new RegExp(`(?<=${japanese}) (?=${japanese})`, 'gu'), '')
        .replaceAll(SLOT, ' ')
        .replace(/\s+/g, ' ')
        .replace(/^[\s\-:、,?？]+|[\s\-:、,?？]+$/g, '');
}

/**
 * A grammar point's romaji as a learner types it: its placeholders gone as searchablePattern drops
 * them ("〜ni moraimasu" -> "ni moraimasu", "Verb-te aru" -> "te aru"), and any kana written beside
 * it ("つづける, tsuzukeru" -> "tsuzukeru").
 */
export function searchableRomaji(romaji: string): string {
    return searchablePattern(romaji)
        .replace(JAPANESE, ' ')
        .replace(/…/g, ' ')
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
 * an apostrophe inside a word ("isn't") from closing a quote, and the possessive written alone
 * ("like 's or 'of'") from opening one: the opening quote is QUOTE's own (`OPEN_QUOTE`).
 */
export function quotedGlosses(explanation: string): string | undefined {
    const glosses = [...explanation.matchAll(QUOTED)]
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

/**
 * About what a result shows of a description (#349): a word's or a grammar point's is cut to it,
 * its meaning or explanation giving way.
 */
export const DESCRIPTION_LENGTH = 160;

/** Glosses without their notes in parentheses: "student council (details vary...)" -> "student council". */
export const withoutNotes = (glosses: string) => glosses.replace(/\s*\([^()]*\)/g, '').trim();

/** A wide character: Chinese or Japanese script, CJK punctuation, a fullwidth form. */
const WIDE = new RegExp(`[${SCRIPT}\\u3000-\\u303f\\uff00-\\uffef]`, 'u');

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

/** A cut's kept part with its ellipsis, any separator it ended on dropped: "to think," -> "to think…". */
const ended = (kept: string) => `${kept.replace(/[\s,;:、，；：]+$/u, '')}…`;

/** `value` cut character by character, an ellipsis marking the cut, as far as `fits` allows: empty when not even one fits. */
function cutCharacters(value: string, fits: (candidate: string) => boolean): string {
    const characters = [...value];
    while (characters.length > 0 && !fits(ended(characters.join('')))) characters.pop();
    return characters.length > 0 ? ended(characters.join('')) : '';
}

/**
 * `value` cut, an ellipsis marking the cut, as far as `fits` allows of the cut with its ellipsis:
 * whole words dropped from its end ("how about if" -> "how about…"), never leaving a parenthesis
 * or a quote open. Empty when not even its first word fits: a word is never cut inside. Only
 * Chinese, written without spaces and without a Latin letter, is cut by characters.
 */
function cutAtWord(value: string, fits: (candidate: string) => boolean): string {
    if (fits(value)) return value;
    const words = value.split(' ');
    if (words.length === 1 && !/[A-Za-z]/.test(value)) return cutCharacters(value, candidate => fits(candidate) && balanced(candidate));
    while (words.length > 0 && !(fits(ended(words.join(' '))) && balanced(words.join(' ')))) words.pop();
    return words.length > 0 ? ended(words.join(' ')) : '';
}

/** `value` cut at a word to at most `maxLength` characters (cutAtWord): empty when not even its first word fits. */
export function truncateAtWord(value: string, maxLength: number): string {
    return cutAtWord(value, candidate => candidate.length <= maxLength);
}

/** Where a clause of prose ends: a comma, a colon, a dash, or before a conjunction that opens the next one. */
const CLAUSE_END = /[,:]\s|\s-\s|\s(?=(?:and|or|but|which|while|because|so|when|where|as well as|rather than)\s)/g;

/**
 * Prose (an explanation) shortened to `maxLength` characters where it reads whole: its last
 * sentences dropped while more than one is left, then its last clauses (CLAUSE_END, never inside
 * parentheses or quotes), the one kept ending in a stop. Empty when not even its first clause
 * fits: it is never cut inside one (truncateAtWord does that, for a caller with nothing else).
 */
export function fitProse(value: string, maxLength: number): string {
    if (value.length <= maxLength) return value;
    const fits = (candidate: string) => candidate.length <= maxLength;
    const stopped = (kept: string) => `${kept.replace(/[\s,;:]+$/, '').replace(/[.!?]$/, '')}.`;
    const sentences = [...value.matchAll(/(?<=[.!?]) +(?=[A-Z(])/g)].map(boundary => value.slice(0, boundary.index)).filter(balanced);
    for (const sentence of sentences.reverse()) if (fits(sentence)) return sentence;
    const first = sentences.at(-1) ?? value;
    const clauses = [...first.matchAll(CLAUSE_END)].map(boundary => first.slice(0, boundary.index)).filter(clause => balanced(clause) && /\s/.test(clause));
    for (const clause of clauses.reverse()) if (fits(stopped(clause))) return stopped(clause);
    return '';
}

/** `value` cut at a word to at most `room` as `locale` measures a title (cutAtWord). */
const fitted = (value: string, room: number, locale: Locale) => cutAtWord(value, candidate => titleLength(candidate, locale) <= room);

/**
 * A title from a fixed `lead`, a `middle` cut to whatever room the limit leaves (a meaning, a list
 * of words: whole items dropped first, shortenedList, then the one left cut at a word), and a fixed
 * `tail`. A middle with no room left, or none for even its first word, is dropped with what joins
 * it (`joiner`, such as ": "), the lead then `alone` when given ("を問わず meaning and usage"); a
 * lead and tail too long even alone lose the tail and the lead is cut, so no title is ever over
 * its locale's limit.
 */
export function fitTitle(locale: Locale, parts: { lead: string; joiner?: string; middle?: string; tail?: string; alone?: string }): string {
    const { lead, joiner = '', middle = '', tail = '' } = parts;
    const { max } = TITLE_LIMITS[locale];
    const room = max - titleLength(`${lead}${joiner}${tail}`, locale);
    // Fewer than a few characters of meaning say nothing: the title goes without it.
    const cut = middle === '' || room < 8 ? '' : shortenedList(middle, candidate => titleLength(candidate, locale) <= room, item => fitted(item, room, locale));
    const alone = parts.alone !== undefined && titleLength(`${parts.alone}${tail}`, locale) <= max ? parts.alone : lead;
    const title = cut === '' ? `${alone}${tail}` : `${lead}${joiner}${cut}${tail}`;
    if (titleLength(title, locale) <= max) return title;
    const fits = (candidate: string) => titleLength(candidate, locale) <= max;
    return cutAtWord(lead, fits) || cutCharacters(lead, fits);
}

/**
 * A pattern's romaji from its kana, for a point the dataset gives none: each kana run spelled in
 * Hepburn ("A とか B とか" -> "A toka B toka", "よう／おう" -> "you/ou"), or nothing for a pattern
 * with kanji, whose reading it does not know.
 */
export function kanaRomaji(pattern: string): string {
    if (/\p{sc=Han}/u.test(pattern)) return '';
    const spelled = pattern.replace(/[\p{sc=Hiragana}\p{sc=Katakana}ー]+/gu, run => romajiOf(run)).replace(/／/g, '/').replace(/[。、…]/g, ' ').replace(/\s+/g, ' ').trim();
    return /^[\x20-\x7e]+$/.test(spelled) ? spelled : '';
}

/**
 * A grammar point as a title and a description name it: its pattern as a learner searches it, its
 * romaji, and for a conjugation the form it makes ("polite past negative (ませんでした)"). A
 * conjugation's title is "Polite past negative: Verb ませんでした": its pattern is what follows the
 * colon. A romaji written in the title ("～という (〜to iu) Noun") is taken out of the pattern; the
 * romaji is the dataset's, else that one, else its kana's (kanaRomaji). A dictionary-form slot the
 * pattern dropped ("Verbる までもない") is dropped from the romaji too ("ru made mo nai" -> "made mo nai").
 */
export function grammarSaid(point: GrammarPoint): { pattern: string; romaji: string; derives?: string } {
    const derives = point.kind === 'inflection' ? point.derives : undefined;
    const written = derives ? point.title.split(': ').at(-1) ?? point.title : point.title;
    const inTitle = /\(([^)]*[A-Za-z][^)]*)\)/.exec(written)?.[1];
    const searched = searchablePattern(inTitle === undefined ? written : written.replace(`(${inTitle})`, ' '));
    const pattern = searched || point.title;
    const said = [point.romaji, inTitle].map(romaji => (romaji ? searchableRomaji(romaji) : '')).find(romaji => /[a-z]/i.test(romaji))
        ?? (HAS_JAPANESE.test(pattern) ? kanaRomaji(pattern) : '');
    const romaji = !pattern.startsWith('る') && /^ru /.test(said) ? said.slice('ru '.length) : said;
    return { pattern, romaji, ...(derives ? { derives } : {}) };
}

/**
 * The form a conjugation makes, named in words: "polite past negative (ませんでした)" -> "polite
 * past negative form", "て-form" as it is, and one named by its ending alone by what its
 * parenthesis says ("ず (negative adverbial)" -> "negative adverbial form (ず)").
 */
export function conjugationForm(derives: string): string {
    const named = derives.replace(/\s*\(.*\)$/, '');
    const inParenthesis = /\(([^)]*)\)$/.exec(derives)?.[1];
    const form = (name: string) => (/form\b|contraction$/.test(name) ? name : `${name} form`);
    return /[A-Za-z]/.test(named) || inParenthesis === undefined ? form(named) : `${form(inParenthesis)} (${named})`;
}
