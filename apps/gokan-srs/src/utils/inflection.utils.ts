import type { Vocabulary } from '@gokan/dataset-schema';
import { hasKanji, isKanaOnly, kanjiSkeleton } from './kanji.utils';
import { godanClassOf, toHiragana } from '@gokan/dataset-schema';

/**
 * How a word inflects, from its JMdict part-of-speech tags.
 *
 * A word can carry several (心配 is both a な-adjective and a する-noun), and
 * every applicable class contributes forms: 心配だ and 心配した are both forms of
 * 心配, so answering either must count as the right word.
 */
export type WordClass =
    | 'godan' | 'godan-iku' | 'godan-aru' | 'godan-aru-honorific'
    | 'ichidan' | 'kuru' | 'suru' | 'suru-s' | 'suru-noun'
    | 'i-adj' | 'ii' | 'na-adj'
    // The copula (だ, である): only ever inferred from a sentence, never a vocab tag.
    | 'copula';

/** The minimal shape the generator needs, small enough to carry on a quiz plan. */
export interface InflectableWord {
    /** Written forms (kanji first, then alternatives). */
    written: string[];
    /** Readings (primary first, then alternatives). */
    readings: string[];
    classes: WordClass[];
}

export interface InflectedForm {
    written: string;
    kana: string;
}

const GODAN_TAGS: Record<string, WordClass> = {
    'v5u': 'godan', 'v5u-s': 'godan', 'v5k': 'godan', 'v5k-s': 'godan-iku', 'v5g': 'godan',
    'v5s': 'godan', 'v5t': 'godan', 'v5n': 'godan', 'v5b': 'godan', 'v5m': 'godan',
    'v5r': 'godan', 'v5r-i': 'godan-aru', 'v5aru': 'godan-aru-honorific',
};

/** Every inflection class the word's senses declare. Empty for a word that does not inflect. */
export function wordClassesOf(vocab: Partial<Pick<Vocabulary, 'senses'>>): WordClass[] {
    const classes = new Set<WordClass>();
    for (const sense of vocab.senses ?? []) {
        for (const tag of sense.pos ?? []) {
            if (GODAN_TAGS[tag]) classes.add(GODAN_TAGS[tag]);
            else if (tag === 'v1' || tag === 'v1-s') classes.add('ichidan');
            else if (tag === 'vk') classes.add('kuru');
            else if (tag === 'vs-i') classes.add('suru');
            // 愛する (vs-s) conjugates partly as a godan す verb (愛さない) and partly
            // as する (愛します); offering both is the lenient, correct reading.
            else if (tag === 'vs-s') classes.add('suru-s');
            else if (tag === 'vs') classes.add('suru-noun');
            else if (tag === 'adj-i') classes.add('i-adj');
            else if (tag === 'adj-ix') classes.add('ii');
            else if (tag === 'adj-na') classes.add('na-adj');
        }
    }
    return [...classes];
}

export function toInflectableWord(vocab: Pick<Vocabulary, 'writtenForm' | 'reading'> & Partial<Pick<Vocabulary, 'senses'>>): InflectableWord {
    return {
        written: [vocab.writtenForm.kanji, ...(vocab.writtenForm.alternatives ?? [])].filter(Boolean),
        readings: [vocab.reading.primary, ...(vocab.reading.alternatives ?? [])].filter(Boolean),
        classes: wordClassesOf(vocab),
    };
}

/* ---------- suffix tables (kana appended to a stem) ---------- */

const NEGATIVE = ['ない', 'なかった', 'なくて', 'ないで', 'なければ', 'なきゃ', 'ないです', 'なかったです'];
const MASU = ['ます', 'ました', 'ません', 'ませんでした', 'ましょう', 'ませんか', '', 'ながら', 'たい', 'たくない', 'たかった', 'たくて', 'たくなかった', 'たいです'];

/** The て-form and everything built directly on it. `te` ends in て or で. */
function teFamily(te: string): string[] {
    const voiced = te.endsWith('で');
    const base = te.slice(0, -1);
    const ta = base + (voiced ? 'だ' : 'た');
    return [
        te, ta, ta + 'ら', ta + 'り', ta + 'ろう',
        te + 'いる', te + 'いた', te + 'います', te + 'いました', te + 'いない', te + 'いなかった',
        te + 'る', te + 'た', te + 'ない',
        te + 'おく', te + 'おいた', base + (voiced ? 'どく' : 'とく'),
        te + 'しまう', te + 'しまった', base + (voiced ? 'じゃう' : 'ちゃう'), base + (voiced ? 'じゃった' : 'ちゃった'),
        te + 'ください', te + 'も', te + 'は',
    ];
}

/** An ichidan verb's forms off its stem (食べ). `derive` adds potential/passive/causative, each expanded once. */
function ichidanSuffixes(derive: boolean): string[] {
    const base = [
        'る', 'るな', 'れば', 'よう', 'ろ', 'よ', 'ず', 'ずに',
        ...NEGATIVE, ...MASU, ...teFamily('て'),
    ];
    if (!derive) return base;
    const derived = ['られ', 'れ', 'させ', 'させられ']
        .flatMap(d => ichidanSuffixes(false).map(s => d + s));
    return [...base, ...derived];
}

const GODAN_ROWS: Record<string, { a: string; i: string; e: string; o: string; te: string }> = {
    'う': { a: 'わ', i: 'い', e: 'え', o: 'お', te: 'って' },
    'く': { a: 'か', i: 'き', e: 'け', o: 'こ', te: 'いて' },
    'ぐ': { a: 'が', i: 'ぎ', e: 'げ', o: 'ご', te: 'いで' },
    'す': { a: 'さ', i: 'し', e: 'せ', o: 'そ', te: 'して' },
    'つ': { a: 'た', i: 'ち', e: 'て', o: 'と', te: 'って' },
    'ぬ': { a: 'な', i: 'に', e: 'ね', o: 'の', te: 'んで' },
    'ぶ': { a: 'ば', i: 'び', e: 'べ', o: 'ぼ', te: 'んで' },
    'む': { a: 'ま', i: 'み', e: 'め', o: 'も', te: 'んで' },
    'る': { a: 'ら', i: 'り', e: 'れ', o: 'ろ', te: 'って' },
};

/** A godan verb's suffixes off its stem (書く → 書), or null when the ending does not fit the class. */
function godanSuffixes(ending: string, cls: WordClass): string[] | null {
    const row = GODAN_ROWS[ending];
    if (!row) return null;
    const te = cls === 'godan-iku' ? 'って' : row.te;
    const i = cls === 'godan-aru-honorific' ? 'い' : row.i;
    const imperative = cls === 'godan-aru-honorific' ? 'い' : row.e;

    const out = [
        ending, ending + 'な',
        i, ...MASU.map(s => i + s),
        row.e + 'ば', imperative, row.o + 'う',
        ...teFamily(te),
        // Potential (書ける), passive (書かれる), causative (書かせる) and
        // causative-passive (書かせられる / 書かされる) are ichidan verbs.
        ...ichidanSuffixes(false).map(s => row.e + s),
        ...ichidanSuffixes(false).map(s => row.a + 'れ' + s),
        ...ichidanSuffixes(false).map(s => row.a + 'せ' + s),
        ...ichidanSuffixes(false).map(s => row.a + 'せられ' + s),
        ...(ending !== 'す' ? ichidanSuffixes(false).map(s => row.a + 'され' + s) : []),
        row.a + 'ず', row.a + 'ずに',
    ];
    // ある's negative is ない, never あらない.
    if (cls !== 'godan-aru') out.push(...NEGATIVE.map(s => row.a + s));
    return out;
}

const SURU_SUFFIXES = [
    'する', 'するな', 'すれば', 'しよう', 'しろ', 'せよ', 'せず', 'せずに',
    ...NEGATIVE.map(s => 'し' + s), ...MASU.map(s => 'し' + s), 'し',
    ...teFamily('して'),
    ...ichidanSuffixes(false).map(s => 'され' + s),
    ...ichidanSuffixes(false).map(s => 'させ' + s),
    ...ichidanSuffixes(false).map(s => 'させられ' + s),
    ...ichidanSuffixes(false).map(s => 'でき' + s),
];

const I_ADJ_SUFFIXES = [
    'い', 'いです', 'く', 'くて', 'かった', 'かったです', 'くない', 'くないです', 'くなかった', 'くなかったです',
    'くなくて', 'くありません', 'くありませんでした', 'ければ', 'くなければ', 'かろう', 'かろ', 'さ', 'そう', 'すぎる', 'すぎた',
    'くなる', 'くなった', 'くする', 'かったら', 'くても',
];

const NA_ADJ_SUFFIXES = [
    '', 'だ', 'な', 'に', 'で', 'です', 'だった', 'でした', 'だろう', 'でしょう', 'なら', 'だったら',
    'じゃない', 'ではない', 'じゃなかった', 'ではなかった', 'じゃなくて', 'ではなくて',
    'じゃないです', 'じゃなかったです', 'じゃありません', 'ではありません', 'じゃありませんでした', 'ではありませんでした',
    'さ', 'そう', 'すぎる', 'になる', 'になった', 'にする',
];

/** The copula's forms. It has no stem: its word is the empty string. */
const COPULA_SUFFIXES = [
    'だ', 'な', 'で', 'です', 'だった', 'でした', 'だろう', 'でしょう', 'なら', 'だったら', 'であれば',
    'である', 'であった', 'であろう', 'であって', 'であり',
    'じゃない', 'ではない', 'じゃなかった', 'ではなかった', 'じゃなくて', 'ではなくて',
    'じゃないです', 'じゃなかったです', 'じゃありません', 'ではありません', 'じゃありませんでした', 'ではありませんでした',
];

/** Pairs `written stem + suffix` with `kana stem + suffix` for every suffix. */
function attach(wStem: string, kStem: string, suffixes: string[]): InflectedForm[] {
    return suffixes.map(s => ({ written: wStem + s, kana: kStem + s }));
}

/** Forms of one (written, reading) pair under one class. Empty when the pair does not fit the class. */
function formsFor(w: string, k: string, cls: WordClass): InflectedForm[] {
    switch (cls) {
        case 'godan':
        case 'godan-iku':
        case 'godan-aru':
        case 'godan-aru-honorific': {
            const ending = k.slice(-1);
            if (w.slice(-1) !== ending) return [];
            const suffixes = godanSuffixes(ending, cls);
            if (!suffixes) return [];
            const out = attach(w.slice(0, -1), k.slice(0, -1), suffixes);
            // ある (有る): the negative drops the verb entirely.
            if (cls === 'godan-aru') out.push(...NEGATIVE.map(s => ({ written: s, kana: s })));
            return out;
        }
        case 'ichidan':
            if (!w.endsWith('る') || !k.endsWith('る')) return [];
            return attach(w.slice(0, -1), k.slice(0, -1), ichidanSuffixes(true));
        case 'kuru': {
            const wPrefix = w.endsWith('来る') ? w.slice(0, -2) : w.endsWith('くる') ? w.slice(0, -2) : null;
            if (wPrefix === null || !k.endsWith('くる')) return [];
            const kPrefix = k.slice(0, -2);
            const usesKanji = w.endsWith('来る');
            // The kanji stays 来 while its reading moves between こ, き and く.
            const stem = (kana: string) => ({ w: wPrefix + (usesKanji ? '来' : kana), k: kPrefix + kana });
            const ko = stem('こ'), ki = stem('き'), ku = stem('く');
            return [
                ...attach(ku.w, ku.k, ['る', 'るな', 'れば']),
                ...attach(ko.w, ko.k, [
                    ...NEGATIVE, 'よう', 'い', 'ず', 'ずに',
                    ...ichidanSuffixes(false).map(s => 'られ' + s),
                    ...ichidanSuffixes(false).map(s => 'れ' + s),
                    ...ichidanSuffixes(false).map(s => 'させ' + s),
                    ...ichidanSuffixes(false).map(s => 'させられ' + s),
                ]),
                ...attach(ki.w, ki.k, [...MASU, ...teFamily('て')]),
            ];
        }
        case 'suru': {
            if (!w.endsWith('する') || !k.endsWith('する')) return [];
            return attach(w.slice(0, -2), k.slice(0, -2), SURU_SUFFIXES);
        }
        case 'suru-s': {
            // 愛する: する forms (愛します) plus the godan す verb 愛す (愛さない).
            if (!w.endsWith('する') || !k.endsWith('する')) return [];
            return [
                ...attach(w.slice(0, -2), k.slice(0, -2), SURU_SUFFIXES),
                ...formsFor(w.slice(0, -1), k.slice(0, -1), 'godan'),
            ];
        }
        case 'suru-noun':
            return attach(w, k, SURU_SUFFIXES);
        case 'i-adj':
            if (!w.endsWith('い') || !k.endsWith('い')) return [];
            return attach(w.slice(0, -1), k.slice(0, -1), I_ADJ_SUFFIXES);
        case 'ii': {
            // いい conjugates off よい: よくない, よかった. 良い keeps its kanji.
            if (!k.endsWith('い')) return [];
            const kStem = k === 'いい' ? 'よ' : k.slice(0, -1);
            const wStem = w === 'いい' ? 'よ' : w.endsWith('い') ? w.slice(0, -1) : null;
            if (wStem === null) return [];
            return [
                { written: w, kana: k }, { written: w + 'です', kana: k + 'です' },
                ...attach(wStem, kStem, I_ADJ_SUFFIXES),
            ];
        }
        case 'na-adj':
            return attach(w, k, NA_ADJ_SUFFIXES);
        case 'copula':
            return attach(w, k, COPULA_SUFFIXES);
    }
}

/**
 * Every inflected form of the word, each written form paired with its kana. Kana
 * readings also generate kana-only forms, so たべた is produced as a form in its
 * own right and not only as the reading of 食べた.
 */
export function generateInflections(word: InflectableWord): InflectedForm[] {
    if (word.classes.length === 0 || word.readings.length === 0) return [];
    const primary = word.readings[0];
    const sources: Array<[string, string]> = [
        ...word.written.map((w): [string, string] => [w, primary]),
        ...word.readings.map((r): [string, string] => [r, r]),
    ];

    const seen = new Set<string>();
    const out: InflectedForm[] = [];
    for (const [w, k] of sources) {
        for (const cls of word.classes) {
            for (const form of formsFor(w, k, cls)) {
                const key = `${form.written}|${form.kana}`;
                if (seen.has(key)) continue;
                seen.add(key);
                out.push(form);
            }
        }
    }
    return out;
}

/** The kana of an inflected surface (食べたら gives たべたら), or null when the generator does not produce it. */
export function kanaOfSurface(surface: string, word: InflectableWord): string | null {
    const match = generateInflections(word).find(f => f.written === surface);
    return match ? match.kana : null;
}

/**
 * True when a sentence span READ `reading` (hiragana, possibly inflected and
 * extended with auxiliaries, e.g. あそんでる / いえるでしょう) plausibly belongs to
 * `word`. Unlike `isFormOfWord`, this asks only about the reading, and tolerates
 * trailing auxiliaries/particles the inflection tables do not enumerate.
 *
 * It is the app-side guard against the dataset's homograph-match bug: a written
 * form shared by differently-read entries (遊ぶ is both あそぶ and the rare すさぶ)
 * can leave a sentence about あそぶ carrying a match for the すさぶ entry, whose
 * production cloze would then blank 遊んでる and grade it correct against a "grow
 * wild" cue. The reading tells them apart - あそんでる is not a form of すさぶ.
 *
 * A non-inflecting word must match a reading (or a kana written form) exactly. An
 * inflecting word fits when the reading begins with a generated inflection: every
 * form of あそぶ starts あそ, of いえる starts いえ, so すすんでいた (すすむ) does not
 * belong to a すさむ entry. Katakana is normalized so a loanword's hiragana
 * sentence reading (こーひー) matches its katakana dictionary reading (コーヒー).
 */
export function readingMatchesWord(reading: string, word: InflectableWord): boolean {
    const r = toHiragana(normalize(reading));
    if (!r) return true; // no reading to judge by -> never exclude on this basis
    const readings = word.readings.map(toHiragana);
    if (readings.includes(r)) return true;
    if (word.written.map(toHiragana).includes(r)) return true; // kana-only written forms
    if (word.classes.length === 0) return false;
    // generateInflections off the normalized readings yields hiragana kana forms;
    // a real occurrence begins with one (trailing particles/auxiliaries aside).
    return generateInflections({ ...word, readings }).some(
        f => f.kana.length >= 2 && r.startsWith(toHiragana(f.kana)),
    );
}

/** A written form's stem: what stays fixed while the word inflects. */
function writtenStem(w: string, cls: WordClass): string | null {
    switch (cls) {
        case 'godan': case 'godan-iku': case 'godan-aru': case 'godan-aru-honorific':
            return w.slice(0, -1);
        case 'ichidan': return w.endsWith('る') ? w.slice(0, -1) : null;
        case 'kuru': return w.endsWith('来る') ? w.slice(0, -1) : null;
        case 'suru': case 'suru-s': return w.endsWith('する') ? w.slice(0, -2) : null;
        case 'suru-noun': case 'na-adj': return w;
        case 'i-adj': case 'ii': return w.endsWith('い') ? w.slice(0, -1) : null;
        case 'copula': return null;
    }
}

/* ---------- politeness: the same form, plain or polite ---------- */

/** The forms of a verb that carry politeness, all built off these. */
interface VerbStems { dict: string; masu: string; te: string; nai: string; vol: string }

const ichidanStems = (stem: string): VerbStems => ({ dict: stem + 'る', masu: stem, te: stem + 'て', nai: stem + 'ない', vol: stem + 'よう' });

/** Each group is one tense and polarity of the verb, plain then polite. */
function verbRegisterGroups({ dict, masu, te, nai, vol }: VerbStems): string[][] {
    const ta = te.slice(0, -1) + (te.endsWith('で') ? 'だ' : 'た');
    const nakatta = nai.slice(0, -1) + 'かった';
    return [
        [dict, masu + 'ます'],
        [ta, masu + 'ました'],
        [nai, masu + 'ません', nai + 'です'],
        [nakatta, masu + 'ませんでした', nakatta + 'です'],
        [vol, masu + 'ましょう'],
        [te + 'いる', te + 'います'],
        [te + 'いた', te + 'いました'],
        [te + 'いない', te + 'いません'],
        [te + 'いなかった', te + 'いませんでした'],
        [masu + 'たい', masu + 'たいです'],
        [masu + 'たかった', masu + 'たかったです'],
        [masu + 'たくない', masu + 'たくないです', masu + 'たくありません'],
    ];
}

/** An い-adjective's groups off its stem (高). */
const iAdjRegisterGroups = (s: string): string[][] => [
    [s + 'かった', s + 'かったです'],
    [s + 'くない', s + 'くないです', s + 'くありません'],
    [s + 'くなかった', s + 'くなかったです', s + 'くありませんでした'],
];

/** The copula's groups after `p` (a な-adjective, or nothing for the copula itself). である is its written plain form. */
const copulaRegisterGroups = (p: string): string[][] => [
    [p + 'だ', p + 'です', p + 'である'],
    [p + 'だった', p + 'でした', p + 'であった'],
    [p + 'だろう', p + 'でしょう', p + 'であろう'],
    ['ではない', 'じゃない', 'ではありません', 'じゃありません', 'じゃないです', 'ではないです'].map(s => p + s),
    ['ではなかった', 'じゃなかった', 'ではありませんでした', 'じゃありませんでした', 'じゃなかったです', 'ではなかったです'].map(s => p + s),
];

/** One (written, kana) source's groups under one class, in the same order for both sides. */
function registerGroupsOf(w: string, cls: WordClass, side: 'written' | 'kana'): string[][] {
    switch (cls) {
        case 'godan':
        case 'godan-iku':
        case 'godan-aru':
        case 'godan-aru-honorific': {
            const row = GODAN_ROWS[w.slice(-1)];
            if (!row) return [];
            const s = w.slice(0, -1);
            const verb = verbRegisterGroups({
                dict: w,
                masu: s + (cls === 'godan-aru-honorific' ? 'い' : row.i),
                te: s + (cls === 'godan-iku' ? 'って' : row.te),
                nai: cls === 'godan-aru' ? 'ない' : s + row.a + 'ない',
                vol: s + row.o + 'う',
            });
            // Potential, passive and causative are ichidan verbs of their own.
            const derived = [row.e, row.a + 'れ', row.a + 'せ'].flatMap(d => verbRegisterGroups(ichidanStems(s + d)));
            return [...verb, ...derived];
        }
        case 'ichidan':
            return w.endsWith('る') ? verbRegisterGroups(ichidanStems(w.slice(0, -1))) : [];
        case 'kuru': {
            const p = w.slice(0, -2);
            const kanji = side === 'written' && w.endsWith('来る');
            const st = (kana: string) => p + (kanji ? '来' : kana);
            return verbRegisterGroups({ dict: w, masu: st('き'), te: st('き') + 'て', nai: st('こ') + 'ない', vol: st('こ') + 'よう' });
        }
        case 'suru':
        case 'suru-s':
            return w.endsWith('する') ? verbRegisterGroups({ dict: w, masu: w.slice(0, -2) + 'し', te: w.slice(0, -2) + 'して', nai: w.slice(0, -2) + 'しない', vol: w.slice(0, -2) + 'しよう' }) : [];
        case 'suru-noun':
            return verbRegisterGroups({ dict: w + 'する', masu: w + 'し', te: w + 'して', nai: w + 'しない', vol: w + 'しよう' });
        case 'i-adj':
            return w.endsWith('い') ? [[w, w + 'です'], ...iAdjRegisterGroups(w.slice(0, -1))] : [];
        case 'ii':
            return [[w, w + 'です'], ...iAdjRegisterGroups(w === 'いい' ? 'よ' : w.slice(0, -1))];
        case 'na-adj':
        case 'copula':
            return copulaRegisterGroups(w);
    }
}

/**
 * True when `a` and `b` are the same form of the word up to politeness: one tense and
 * polarity, plain or polite (ある / あります, なかった / ありませんでした, だ / です,
 * ではない / じゃありません), in kanji or in kana. Any other difference (tense,
 * polarity, て-form, volitional) is another form.
 */
export function sameFormUpToRegister(a: string, b: string, word: InflectableWord): boolean {
    const [x, y] = [normalize(a), normalize(b)];
    if (!x || !y) return false;
    const primary = word.readings[0] ?? '';
    const sources: Array<[string, string]> = [...word.written.map((w): [string, string] => [w, primary]), ...word.readings.map((r): [string, string] => [r, r])];
    return sources.some(([w, k]) => word.classes.some(cls => {
        const written = registerGroupsOf(w, cls, 'written');
        const kana = registerGroupsOf(k, cls, 'kana');
        // A group holds both spellings, so 来ます answers くる.
        return written.some((group, i) => {
            const all = [...group, ...(kana[i] ?? [])];
            return all.includes(x) && all.includes(y);
        });
    }));
}

const HONORIFIC_ARU = ['なさる', 'くださる', '下さる', 'いらっしゃる', 'おっしゃる', 'ござる'];
const U_ROW = 'うくぐすつぬぶむる';

/**
 * How a word inflects, read off one occurrence of it, for a token the dataset links
 * to no dictionary entry: most grammar markers (あり for ある, し for する, なけれ for
 * ない), so there are no part-of-speech tags to read. `surface` is the occurrence,
 * `dictionaryForm` its dictionary form (the same string when it is not conjugated).
 *
 * The verbs that conjugate irregularly are named; the rest is told apart by shape.
 * A る verb is ichidan when the occurrence is its bare stem (食べ, い) and godan when
 * the stem continues in り, ら or っ (帰り, 帰ら, 帰っ); れ and ろ fit both (食べれば,
 * 帰れば), as does the dictionary form itself, so both are offered: these words only
 * ever grade a near miss, where the lenient reading is the safe one. Null for what
 * the generator does not conjugate (ます, た, ぬ, a noun).
 */
export function inferredWord(dictionaryForm: string, surface: string): InflectableWord | null {
    const classes = inferredClasses(dictionaryForm, surface);
    if (classes.length === 0) return null;
    const written = classes.includes('copula') ? '' : dictionaryForm;
    // With no reading at hand, a kanji word conjugates in kanji only; 来る's forms
    // need its kana to move between こ, き and く.
    const reading = written.replace(/来る$/, 'くる');
    return { written: [written], readings: [reading], classes };
}

function inferredClasses(base: string, surface: string): WordClass[] {
    if (base === 'だ' || base === 'です') return ['copula'];
    // The polite auxiliary ends like a godan す verb but is no verb of its own: its
    // forms come with the verb before it (あり + ます).
    if (base.length < 2 || base === 'ます') return [];
    if (base.endsWith('する') || base === '為る') return ['suru'];
    if (base === 'くる' || base.endsWith('来る')) return ['kuru'];
    // 行く and ある change their own way (行って, ない); 問う's own (問うて) this generator reads as godan.
    const godan = godanClassOf(base);
    if (godan === 'godan-iku' || godan === 'godan-aru') return [godan];
    if (HONORIFIC_ARU.includes(base)) return ['godan-aru-honorific'];
    if (base === 'いい') return ['ii'];
    // Only a conjugated い word is known to be an adjective: a bare noun such as
    // くらい ends in い too.
    if (base.endsWith('い')) return surface !== base ? ['i-adj'] : [];
    const ending = base.slice(-1);
    if (!U_ROW.includes(ending)) return [];
    if (ending !== 'る') return ['godan'];
    const stem = base.slice(0, -1);
    if (surface === stem) return ['ichidan'];
    const next = surface.startsWith(stem) ? surface.charAt(stem.length) : '';
    return next !== '' && 'りらっ'.includes(next) ? ['godan'] : ['ichidan', 'godan'];
}

const normalize = (s: string) => s.trim().replace(/\s+/g, '');

/**
 * True when `input` is SOME form of the word: the dictionary form, any generated
 * inflection, in kanji or in kana.
 *
 * The fallback covers forms the tables do not list (食べさせられなかったら): a
 * kanji answer with the same kanji skeleton that starts with the written stem and
 * continues in kana. It is a prefix test on the STEM, which is what keeps 上げる
 * from passing as a form of 上がる (stem 上が) and 会社 from passing as 会話. A bare
 * stem (書 for 書く) is deliberately not a form: that stays the dropped-okurigana
 * `minor_error` matchAnswer already gives it. The fallback is loose (止む passes as a
 * form of 止す), so `loose: false` asks for a listed form only: a mix-up record names
 * a word only when the answer was that word.
 */
export function isFormOfWord(input: string, word: InflectableWord, { loose = true }: { loose?: boolean } = {}): boolean {
    const u = normalize(input);
    if (!u) return false;
    if (word.written.includes(u) || word.readings.includes(u)) return true;

    const forms = generateInflections(word);
    if (forms.some(f => f.written === u || f.kana === u)) return true;

    if (!loose || !hasKanji(u)) return false;
    for (const w of word.written) {
        if (kanjiSkeleton(w) !== kanjiSkeleton(u)) continue;
        for (const cls of word.classes) {
            const stem = writtenStem(w, cls);
            if (!stem || !hasKanji(stem) || !u.startsWith(stem)) continue;
            const rest = u.slice(stem.length);
            if (rest.length > 0 && isKanaOnly(rest)) return true;
        }
    }
    return false;
}
