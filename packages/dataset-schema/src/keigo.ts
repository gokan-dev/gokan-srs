/**
 * The keigo map (gokan-dataset#69, #73), as both apps read it: the types mirror the dataset's own
 * src/models/keigo.model.ts (see its docs/SCHEMA.md, section keigo), and this file is the only
 * place either app reads `Vocabulary.keigo` and `Vocabulary.keigoForms` (enforced: one-keigo-reader).
 * gokan-srs reads it through services/exercise/keigo.ts.
 *
 * What a word page shows of it, in both apps: a line naming a keigo word's kind and plain words
 * (`keigoLinesOf`, "Humble form of いる"), and the set it belongs to as one table, the same on every
 * word of the set (`keigoTableOf`): one column per plain word, a row per kind.
 */
import { synonymFormsOf, type SynonymForms } from './synonyms';
import type { Vocabulary } from './vocabulary';

/**
 * - `sonkeigo`: honorific, raises the person spoken about (いらっしゃる, おっしゃる, お母さん).
 * - `kenjougo`: humble, lowers the speaker and their side (おる, 申す, 母).
 * - `teineigo`: polite, to the listener (ございます, ありがとうございます).
 * - `bikago`: a beautified word, the お/ご of お茶 and お金, said of anyone's.
 */
export type KeigoKind = 'sonkeigo' | 'kenjougo' | 'teineigo' | 'bikago';

/** Every kind, in the order a page lists them. */
export const KEIGO_KINDS: readonly KeigoKind[] = ['sonkeigo', 'kenjougo', 'teineigo', 'bikago'];

/** A kind's name, and when it is used: a keigo table's row heading (English; the dictionary's catalog has its own). */
export const KEIGO_KIND_LABEL: Readonly<Record<KeigoKind, { name: string; use: string }>> = {
    sonkeigo: { name: 'Honorific', use: 'what others do' },
    kenjougo: { name: 'Humble', use: 'what you do' },
    teineigo: { name: 'Polite', use: 'to the listener' },
    bikago: { name: 'Beautified', use: 'said of anyone\'s' },
};

/**
 * "an" before a word said with a vowel first, from its spelling, so a renamed kind takes its article
 * with it: a vowel letter, or a silent h ("an honorific"; a first letter alone would say "a honorific").
 */
const articleOf = (word: string) => /^(?:[aeiou]|hon(?:or|est)|hour|heir)/i.test(word) ? 'an' : 'a';

/**
 * The English words of a keigo line and table, both apps' (the dictionary's English catalog reads
 * them too), so the two products say a line alike.
 */
export const KEIGO_WORDS = {
    /** "Humble form of", before the plain words (joined by `keigoListJoin`). */
    formOf: (kind: KeigoKind) => `${KEIGO_KIND_LABEL[kind].name} form of `,
    /** A kind alone, for a word that stands for no plain word in use: "Beautified word". */
    word: (kind: KeigoKind) => `${KEIGO_KIND_LABEL[kind].name} word`,
    /** The same inside a sentence, after "is": "an honorific word", "a humble word" (the article from the name). */
    aWord: (kind: KeigoKind) => `${articleOf(KEIGO_KIND_LABEL[kind].name)} ${KEIGO_KIND_LABEL[kind].name.toLowerCase()} word`,
    /** A family word's line, by its side (`KeigoLine`'s `side`): whose family it is said of. */
    saidOf: { own: 'Said of your own family or group', others: 'Said of someone else\'s family or group' } satisfies Record<KeigoSide, string>,
    plain: 'Plain',
    own: 'Your own',
    others: 'Someone else\'s',
    more: (n: number) => `+${n} more`,
    none: 'None',
} as const;

/** What goes before a list's item `at` of `count` in English: "いる", "いる and 来る", "いる, 行く and 来る". */
export function keigoListJoin(at: number, count: number): string {
    if (at === 0) return '';
    return at === count - 1 ? ' and ' : ', ';
}

/** Another word, by id and by the senses that take part, with its forms embedded (as a near-synonym's). */
export interface KeigoLink {
    id: string;
    /** The other word's senses: indices into its English senses. */
    senses: number[];
    w: string[];
    r: string[];
    pos?: string[];
    u?: true;
}

/** A pair's other side, or a keigo form of a plain word, with its own kind. */
export interface KeigoKindLink extends KeigoLink {
    kind: KeigoKind;
}

/** A plain word a keigo entry stands for, with the plain word's other keigo forms on those senses (#73). */
export interface KeigoPlainLink extends KeigoLink {
    others?: KeigoKindLink[];
}

/** The word is keigo in these senses (`Vocabulary.keigo`). */
export interface KeigoEntry {
    /** Its own senses the entry covers: 見える is honorific only in "to come". */
    senses: number[];
    kind: KeigoKind;
    /** The plain words it stands for: いらっしゃる for いる, 行く and 来る. Absent when none is in use. */
    plain?: KeigoPlainLink[];
    /** The other side of a pair, neither side plain: 母 (kenjougo) and お母さん (sonkeigo). */
    pair?: KeigoKindLink[];
}

/** A plain word's keigo forms in these senses (`Vocabulary.keigoForms`): the reverse of `KeigoEntry.plain`. */
export interface KeigoForms {
    senses: number[];
    forms: KeigoKindLink[];
}

/** A word as a keigo line or table names it: its id and enough of its forms for `headwordOf`. */
export interface KeigoWord {
    id: string;
    forms: SynonymForms;
}

/**
 * What a keigo line says:
 * - `form`: "Humble form of いる", "Honorific form of いる, 行く and 来る", "Beautified form of 茶";
 * - `pair`: a family word, "Said of your own family or group" (`side: 'own'`, kenjougo) or "of
 *   someone else's" (`side: 'others'`, sonkeigo);
 * - `word`: its kind alone, when it stands for no plain word in use ("Beautified word": お腹), or a
 *   pair whose kind names no side.
 */
export type KeigoLine =
    | { type: 'form'; kind: KeigoKind; plain: KeigoWord[] }
    | { type: 'pair'; kind: KeigoKind; side: KeigoSide }
    | { type: 'word'; kind: KeigoKind };

/** Whose family or group a pair word is said of: a humble one of your own, an honorific one of someone else's. */
export type KeigoSide = 'own' | 'others';

/** Where a word page puts its keigo lines. */
export interface KeigoLines {
    /** One line read the same on every sense: once, at the top of Meanings (お茶). */
    atop: KeigoLine | null;
    /** Otherwise, under each sense it covers, by the sense's index in the word's English senses. */
    bySense: ReadonlyMap<number, KeigoLine[]>;
}

/** The word as its keigo is read from it: only through this file. */
export type WithKeigo = Pick<Vocabulary, 'id' | 'writtenForm' | 'reading' | 'usuallyKana' | 'keigo' | 'keigoForms'>;

function wordOf(link: KeigoLink): KeigoWord {
    return { id: link.id, forms: synonymFormsOf(link) };
}

/** The page's own word, as its table lists it beside the others. */
function selfOf(vocab: WithKeigo): KeigoWord {
    return { id: vocab.id, forms: { writtenForm: vocab.writtenForm, reading: vocab.reading, ...(vocab.usuallyKana ? { usuallyKana: true as const } : {}) } };
}

/**
 * The side a pair word's kind says it is of, or null for a kind that names none (polite,
 * beautified): decided here once, so no app maps a kind to a side (enforced: one-keigo-words).
 */
export function keigoSideOf(kind: KeigoKind): KeigoSide | null {
    switch (kind) {
        case 'kenjougo': return 'own';
        case 'sonkeigo': return 'others';
        case 'teineigo':
        case 'bikago': return null;
    }
}

function lineOf(entry: KeigoEntry): KeigoLine {
    if (entry.plain && entry.plain.length > 0) return { type: 'form', kind: entry.kind, plain: entry.plain.map(wordOf) };
    const side = keigoSideOf(entry.kind);
    if (entry.pair && entry.pair.length > 0 && side !== null) return { type: 'pair', kind: entry.kind, side };
    return { type: 'word', kind: entry.kind };
}

/** Two lines read the same when they say the same kind of the same words. */
function lineKey(line: KeigoLine): string {
    return line.type === 'form' ? `form:${line.kind}:${line.plain.map(word => word.id).join(',')}` : `${line.type}:${line.kind}`;
}

function distinct(lines: KeigoLine[]): KeigoLine[] {
    const seen = new Set<string>();
    return lines.filter(line => {
        const key = lineKey(line);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

/**
 * A word's keigo lines as its page places them. One line that every sense carries is said once,
 * atop the meanings, rather than under each sense alike; otherwise each sense an entry covers has
 * its line (おる: under its two humble senses, not under "to have the audacity to do").
 */
export function keigoLinesOf(vocab: Pick<WithKeigo, 'keigo'>, senseCount: number): KeigoLines {
    const bySense = new Map<number, KeigoLine[]>();
    for (const entry of vocab.keigo ?? []) {
        const line = lineOf(entry);
        for (const sense of entry.senses) bySense.set(sense, distinct([...(bySense.get(sense) ?? []), line]));
    }
    const all = distinct([...bySense.values()].flat());
    const everySense = senseCount > 0 && Array.from({ length: senseCount }, (_, sense) => bySense.get(sense)?.length === 1).every(Boolean);
    if (all.length === 1 && everySense) return { atop: all[0], bySense: new Map() };
    return { atop: null, bySense };
}

/** The JMdict register tag a kind's line restates: a beautified word is tagged polite (`pol`), as a polite one is. */
const KIND_TAG: Readonly<Record<KeigoKind, string>> = { sonkeigo: 'hon', kenjougo: 'hum', teineigo: 'pol', bikago: 'pol' };

/**
 * The register tags each sense's keigo line restates, by the sense's index: its JMdict label
 * ("humble") is not said again beside "Humble form of いる". Only the line's own kind: a sense
 * tagged both honorific and humble, under a humble line, keeps "honorific".
 */
export function keigoTagsSaid(vocab: Pick<WithKeigo, 'keigo'>): ReadonlyMap<number, ReadonlySet<string>> {
    const said = new Map<number, Set<string>>();
    for (const entry of vocab.keigo ?? []) {
        for (const sense of entry.senses) said.set(sense, new Set([...(said.get(sense) ?? []), KIND_TAG[entry.kind]]));
    }
    return said;
}

/** Whether a form line says no more than another: same kind, its plain words all among the other's. */
function saidBy(line: KeigoLine, other: KeigoLine): boolean {
    if (line === other || line.type !== 'form' || other.type !== 'form' || line.kind !== other.kind) return false;
    const ids = new Set(other.plain.map(word => word.id));
    return line.plain.every(word => ids.has(word.id));
}

/**
 * A word's distinct keigo lines, without their senses: the intro card's, which numbers no sense.
 * A line another one already says is left out: いらっしゃる's "Honorific form of いる" (its second
 * sense) beside "Honorific form of いる, 行く and 来る" (its first).
 */
export function keigoIntroLines(vocab: Pick<WithKeigo, 'keigo'>): KeigoLine[] {
    const lines = distinct((vocab.keigo ?? []).map(lineOf));
    // Two lines naming the same words in another order say each other: the first is kept.
    return lines.filter((line, at) => !lines.some((other, by) => saidBy(line, other) && (by < at || !saidBy(other, line))));
}

/** A word in a keigo table: the page's own word is marked, never linked. */
export interface KeigoTableWord extends KeigoWord {
    current: boolean;
}

/** One cell's words: the page's word first, then by frequency, cut to a few unless the column is the page's own. */
export interface KeigoCell {
    words: KeigoTableWord[];
    /** The words left out, listed in full on the column's plain word's page (its own column there). */
    more: number;
}

/** One plain word and its keigo forms, by kind. */
export interface KeigoColumn {
    plain: KeigoTableWord;
    cells: Partial<Record<KeigoKind, KeigoCell>>;
}

/**
 * The keigo set a word belongs to, the same on every word of it:
 * - `set`: one column per plain word, a row per kind (`kinds`, those any column has);
 * - `pair`: a family word's two rows, said of your own (kenjougo) and of someone else's (sonkeigo).
 */
export type KeigoTable =
    | { type: 'set'; kinds: KeigoKind[]; columns: KeigoColumn[] }
    | { type: 'pair'; own: KeigoCell; others: KeigoCell };

/** A cell of another word's column lists this many forms, then "+N more". */
export const KEIGO_CELL_FORMS = 3;

/** A word's frequency rank (1 the most frequent), or undefined when unranked. */
export type KeigoRank = (id: string) => number | undefined;

function cellOf(words: KeigoWord[], currentId: string, rankOf: KeigoRank, cap: number): KeigoCell {
    const byId = new Map(words.map(word => [word.id, word]));
    const rank = (word: KeigoWord) => (word.id === currentId ? 0 : rankOf(word.id) ?? Number.MAX_SAFE_INTEGER);
    // Stable: unranked words keep the dataset's order.
    const ordered = [...byId.values()].sort((a, b) => rank(a) - rank(b));
    const shown = ordered.slice(0, cap);
    return { words: shown.map(word => ({ ...word, current: word.id === currentId })), more: ordered.length - shown.length };
}

/**
 * The words of a set: a beautified word gets no table (its one line says it all), so only the
 * honorific, humble and polite forms take part. A keigo word's columns are its plain words, each
 * with the word itself and the plain word's other forms (`others`); a plain word's column is its
 * own, with every form (`keigoForms`).
 */
function setTableOf(vocab: WithKeigo, rankOf: KeigoRank): KeigoTable | null {
    const columns = new Map<string, { plain: KeigoWord; byKind: Map<KeigoKind, KeigoWord[]> }>();
    const add = (plain: KeigoWord, kind: KeigoKind, word: KeigoWord) => {
        if (kind === 'bikago') return;
        const column = columns.get(plain.id) ?? { plain, byKind: new Map<KeigoKind, KeigoWord[]>() };
        columns.set(plain.id, column);
        column.byKind.set(kind, [...(column.byKind.get(kind) ?? []), word]);
    };
    const self = selfOf(vocab);
    for (const entry of vocab.keigo ?? []) {
        for (const link of entry.plain ?? []) {
            const plain = wordOf(link);
            add(plain, entry.kind, self);
            for (const other of link.others ?? []) add(plain, other.kind, wordOf(other));
        }
    }
    for (const { forms } of vocab.keigoForms ?? []) {
        for (const form of forms) add(self, form.kind, wordOf(form));
    }
    const shown = [...columns.values()].filter(column => column.byKind.size > 0);
    if (shown.length === 0) return null;
    const kinds = KEIGO_KINDS.filter(kind => shown.some(column => column.byKind.has(kind)));
    return {
        type: 'set',
        kinds,
        columns: shown.map(({ plain, byKind }) => {
            const cap = plain.id === vocab.id ? Number.POSITIVE_INFINITY : KEIGO_CELL_FORMS;
            const cells: Partial<Record<KeigoKind, KeigoCell>> = {};
            for (const [kind, words] of byKind) cells[kind] = cellOf(words, vocab.id, rankOf, cap);
            return { plain: { ...plain, current: plain.id === vocab.id }, cells };
        }),
    };
}

/** A family word's pair: this word on its kind's row, the other side on the other. */
function pairTableOf(vocab: WithKeigo, rankOf: KeigoRank): KeigoTable | null {
    const self = selfOf(vocab);
    const own: KeigoWord[] = [];
    const others: KeigoWord[] = [];
    for (const entry of vocab.keigo ?? []) {
        if (!entry.pair || entry.pair.length === 0) continue;
        (entry.kind === 'sonkeigo' ? others : own).push(self);
        for (const link of entry.pair) (link.kind === 'sonkeigo' ? others : own).push(wordOf(link));
    }
    if (own.length === 0 || others.length === 0) return null;
    return { type: 'pair', own: cellOf(own, vocab.id, rankOf, Number.POSITIVE_INFINITY), others: cellOf(others, vocab.id, rankOf, Number.POSITIVE_INFINITY) };
}

/**
 * The keigo table a word page shows after Meanings, or null: its set (いる, おる, いらっしゃる and
 * 参る all show theirs), else its pair. Read from the word's own file only: the plain links carry
 * the other forms (`others`), so no other word is loaded. Frequency orders a cell, since the
 * embedded forms carry no rank.
 */
export function keigoTableOf(vocab: WithKeigo, rankOf: KeigoRank): KeigoTable | null {
    return setTableOf(vocab, rankOf) ?? pairTableOf(vocab, rankOf);
}

/** Whether a word's page has an In keigo table: what decides loading the frequency index its cells order by. */
export function hasKeigoTable(vocab: WithKeigo): boolean {
    return keigoTableOf(vocab, () => undefined) !== null;
}

/** Ranks by position in a most-frequent-first list (`index/frequency.json`): what a keigo table orders by. */
export function frequencyRanks(index: readonly { id: string }[]): KeigoRank {
    const ranks = new Map(index.map(({ id }, at) => [id, at + 1]));
    return id => ranks.get(id);
}

/** Every other word a page's keigo names (its lines' plain words, its table's words): those it links, when they have a page. */
export function keigoWordIds(vocab: WithKeigo, table: KeigoTable | null): string[] {
    const lines = keigoIntroLines(vocab).flatMap(line => (line.type === 'form' ? line.plain.map(word => word.id) : []));
    const cells = table === null ? [] : table.type === 'pair'
        ? [table.own, table.others]
        : table.columns.flatMap(column => Object.values(column.cells));
    const tableIds = [
        ...(table?.type === 'set' ? table.columns.map(column => column.plain.id) : []),
        ...cells.flatMap(cell => cell.words.map(word => word.id)),
    ];
    return [...new Set([...lines, ...tableIds])].filter(id => id !== vocab.id);
}
