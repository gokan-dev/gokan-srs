/**
 * Shared test fixtures. Every test builds its progress, settings and dataset objects here
 * rather than declaring its own copy: a model change then updates one factory instead of
 * a dozen drifting ones (AGENTS.md, No duplication).
 *
 * Every factory returns fresh nested objects. Spreading the DEFAULT_ constants directly
 * shares their `history` arrays between fixtures, so a test pushing a review log would
 * leak it into every other fixture built in the same file.
 */
import type { AudioIndex, GrammarBrowseRow, GrammarExample, GrammarPoint, Kanji, KeigoPlainLink, Sense, Sentence, Vocabulary } from '@gokan/dataset-schema';
import { humbleOfIku, keigoKindLink, keigoLink } from '@gokan/dataset-schema/testing/keigo';
import { DEFAULT_GRAMMAR_PROGRESS, type GrammarProgress } from '../models/grammar.model';
import { DEFAULT_SETTINGS, type UserSettings } from '../models/user.model';
import { DEFAULT_SRS_ENTRY, DEFAULT_VOCABULARY_PROGRESS, type ReviewLog, type SRSEntry, type VocabProgress } from '../models/vocabulary.model';
import type { ProgressWithMetadata } from '../services/sync/types';
import type { AnswerSlot } from '../services/exercise/types';
import type { MixupRecord } from '../models/mixup.model';
import type { GrammarMistakeRecord } from '../models/grammarMistake.model';

export function srsEntry(overrides: Partial<SRSEntry> = {}): SRSEntry {
    return { ...DEFAULT_SRS_ENTRY, history: [], ...overrides };
}

export function reviewLog(overrides: Partial<ReviewLog> = {}): ReviewLog {
    return { date: Date.UTC(2026, 5, 10), result: 'correct', interval: 1, latency: 1000, ...overrides };
}

/** 光る typed on a 輝く gloss card, accepted out of context. */
export function mixupRecord(overrides: Partial<MixupRecord> = {}): MixupRecord {
    return { asked: '1224020', answer: '光る', outcome: 'accepted', typed: '1272820', date: Date.UTC(2026, 5, 10), ...overrides };
}

export function grammarMistakeRecord(overrides: Partial<GrammarMistakeRecord> = {}): GrammarMistakeRecord {
    return { grammarId: 'n5-906', cause: 'form:potential>negative', answer: '書けない', expected: '書かない', date: Date.UTC(2026, 11, 19), ...overrides };
}

/** A learning word with all three directions present (production inert until activated). */
export function vocabProgress(overrides: Partial<VocabProgress> = {}): VocabProgress {
    return {
        ...DEFAULT_VOCABULARY_PROGRESS,
        vocabId: 'v1',
        reading: srsEntry(),
        meaning: srsEntry(),
        production: srsEntry(),
        ...overrides,
    };
}

export function grammarProgress(overrides: Partial<GrammarProgress> = {}): GrammarProgress {
    return { ...DEFAULT_GRAMMAR_PROGRESS, grammarId: 'n5-001', entry: srsEntry(), ...overrides };
}

export function userProgress(overrides: Partial<ProgressWithMetadata> = {}): ProgressWithMetadata {
    return {
        kanjiKnowledge: { method: 'kklc', step: 10, kanjiSet: new Set(['日']) },
        learningQueue: [],
        grammarQueue: [],
        completedChapters: [],
        stats: { newLearnedToday: 0, totalLearned: 0, totalReviews: 0 },
        dailyOverride: false,
        adaptive: { level: 1.0, history: [] },
        ...overrides,
    };
}

export function userSettings(overrides: Partial<UserSettings> = {}): UserSettings {
    return { ...DEFAULT_SETTINGS, ...overrides };
}

export function vocabulary(overrides: Partial<Vocabulary> = {}): Vocabulary {
    return {
        id: 'v1',
        writtenForm: { kanji: '日本', alternatives: [], containedKanji: ['日', '本'] },
        reading: { primary: 'にほん', alternatives: [] },
        frequency: { kanjiRank: 1 },
        progression: { kklcStep: 1 },
        senses: [{ pos: ['n'], misc: { rawTags: [] }, glosses: ['Japan'], related: { compounds: [] } }],
        ...overrides,
    };
}

/** 学: one on and one kun reading (まな.ぶ, okurigana after the dot), no learning orders. */
export function kanji(overrides: Partial<Kanji> = {}): Kanji {
    return {
        character: '学',
        steps: {},
        meanings: ['study', 'learning'],
        readings: { on: ['ガク'], kun: ['まな.ぶ'], nanori: [] },
        strokeCount: 8,
        components: [],
        ...overrides,
    };
}

/** An example sentence: its Japanese, one English line, no words matched. */
export function sentence(overrides: Partial<Sentence> = {}): Sentence {
    const id = overrides.id ?? 's1';
    return { id, original: '日本です。', en: [{ id: `${id}-en`, text: 'It is Japan.' }], vocabIds: [], ...overrides };
}

/** A deciding answer slot with no word: revealing it shows its first accepted form. */
export function answerSlot(overrides: Partial<AnswerSlot> = {}): AnswerSlot {
    const accept = overrides.accept ?? [];
    return { accept, near: [], leniency: 'standard', script: 'japanese', role: 'core', reveal: accept[0] ?? '', gloss: '', ...overrides };
}

export function grammarExample(overrides: Partial<GrammarExample> = {}): GrammarExample {
    return {
        jp: '寿司が一番好きです。',
        romaji: 'sushi ga ichiban suki desu',
        en: 'I like sushi the most.',
        patternWordIndices: [],
        words: [],
        ...overrides,
    };
}

export function grammarPoint(overrides: Partial<GrammarPoint> = {}): GrammarPoint {
    return {
        id: 'n5-001',
        title: 'A が いちばん～',
        jlptLevel: 5,
        shortExplanation: 'superlative',
        longExplanation: 'superlative, in detail',
        formation: 'Noun + が + いちばん',
        examples: [grammarExample()],
        ...overrides,
    };
}


export function grammarBrowseRow(overrides: Partial<GrammarBrowseRow> = {}): GrammarBrowseRow {
    return {
        id: 'n5-001',
        title: 'A が いちばん～',
        jlptLevel: 5,
        kind: 'construction',
        formation: 'Noun + が + いちばん',
        shortExplanation: 'superlative',
        orderIndex: 0,
        exampleCount: 1,
        anchoredExampleCount: 1,
        ...overrides,
    };
}

/** The voice the dataset's clips are read in, as `index/audio.json` names it. */
export function audioIndex(overrides: Partial<AudioIndex> = {}): AudioIndex {
    return {
        engine: 'voicevox',
        engineVersion: '0.26.0',
        voice: '冥鳴ひまり',
        style: 'ノーマル',
        credit: 'VOICEVOX:冥鳴ひまり',
        termsUrl: 'https://meimeihimari.wixsite.com/himari/terms-of-use',
        extension: 'opus',
        contentType: 'audio/ogg',
        ...overrides,
    };
}

/** A keigo word's sense. */
const keigoSense = (glosses: string[], pos: string[] = ['v5r']): Sense => ({ pos, glosses, misc: { rawTags: [] }, related: { compounds: [] } });

/** A word written `kanji`, read `reading`, with these senses and keigo. */
const keigoVocab = (id: string, kanji: string, reading: string, fields: Partial<Vocabulary>): Vocabulary => vocabulary({
    id,
    writtenForm: { kanji, alternatives: [], containedKanji: [] },
    reading: { primary: reading, alternatives: [] },
    ...fields,
});

/**
 * Keigo words as the dataset compiles them (gokan-dataset#69, #73), each with the plain links
 * and forms embedded: おる (humble in three senses, not the fourth), いらっしゃる (several plain words, and a second line within the first),
 * 参る (keigo in its first sense only), お母さん (a family pair), 見える (keigo in one sense only; merged with
 * 謁える, a sense read まみえる only) and お茶 (beautified).
 */
export function keigoWords() {
    /**
     * おる: humble of いる in "to be" and, as an auxiliary, in "to be ...-ing" and "to have ...-ed"
     * (two entries, as compiled), not in "to have the audacity to do". いる's other forms are honorific.
     */
    const oruPlain = (senses: number[]): KeigoPlainLink => ({
        ...keigoLink('iru', '居る', 'いる'), senses, u: true, pos: ['v1'],
        others: [{ ...keigoKindLink('sonkeigo', 'irassharu', '居らっしゃる', 'いらっしゃる'), u: true, pos: ['v5aru'] }],
    });
    const oru = keigoVocab('oru', '居る', 'おる', {
        usuallyKana: true,
        senses: [
            keigoSense(['to be (animate)', 'to be', 'to exist']),
            keigoSense(['to be ...-ing'], ['v5r', 'aux-v']),
            keigoSense(['to have ...-ed', 'to be ...-ed'], ['v5r', 'aux-v']),
            keigoSense(['to (have the audacity to) do']),
        ],
        keigo: [
            { senses: [0], kind: 'kenjougo', plain: [oruPlain([0])] },
            { senses: [1, 2], kind: 'kenjougo', plain: [oruPlain([2, 3])] },
        ],
    });

    /** いらっしゃる: honorific of いる, 行く and 来る, and of いる alone as an auxiliary. 行く's humble forms come with its link. */
    const irassharu = keigoVocab('irassharu', '居らっしゃる', 'いらっしゃる', {
        usuallyKana: true,
        senses: [keigoSense(['to come', 'to go', 'to be (somewhere)'], ['v5aru']), keigoSense(['to be (doing)'], ['v5aru', 'aux-v'])],
        keigo: [
            { senses: [0], kind: 'sonkeigo', plain: [
                { ...keigoLink('iru', '居る', 'いる'), u: true, pos: ['v1'] },
                { ...keigoLink('iku', '行く', 'いく'), pos: ['v5k-s'], others: humbleOfIku },
                { ...keigoLink('kuru', '来る', 'くる'), pos: ['vk'] },
            ] },
            { senses: [1], kind: 'sonkeigo', plain: [{ ...keigoLink('iru', '居る', 'いる'), u: true, pos: ['v1'] }] },
        ],
    });

    /** 参る: humble of 行く and 来る in "to go, to come", not in "to be defeated". */
    const mairu = keigoVocab('mairu', '参る', 'まいる', {
        senses: [keigoSense(['to go', 'to come', 'to call']), keigoSense(['to be defeated', 'to collapse', 'to die'])],
        keigo: [{ senses: [0], kind: 'kenjougo', plain: [
            { ...keigoLink('iku', '行く', 'いく'), pos: ['v5k-s'], others: [{ ...keigoKindLink('sonkeigo', 'irassharu', '居らっしゃる', 'いらっしゃる'), u: true, pos: ['v5aru'] }] },
            { ...keigoLink('kuru', '来る', 'くる'), pos: ['vk'] },
        ] }],
    });

    /** お母さん, said of someone else's mother; 母 is said of your own. */
    const okaasan = keigoVocab('okaasan', 'お母さん', 'おかあさん', {
        senses: [keigoSense(['mother'], ['n'])],
        keigo: [{ senses: [0], kind: 'sonkeigo', pair: [keigoKindLink('kenjougo', 'haha', '母', 'はは')] }],
    });

    /** 見える: honorific of 来る only as "to come", its third sense. */
    const mieru = keigoVocab('mieru', '見える', 'みえる', {
        senses: [keigoSense(['to be seen', 'to be visible'], ['v1']), keigoSense(['to look', 'to seem'], ['v1']), keigoSense(['to come'], ['v1'])],
        keigo: [{ senses: [2], kind: 'sonkeigo', plain: [{ ...keigoLink('kuru', '来る', 'くる'), pos: ['vk'] }] }],
    });

    /** 見える merged with 謁える (as the dataset merges them): its last sense, read まみえる only, is humble of 会う. */
    const mieruMerged = keigoVocab('mieru', '見える', 'みえる', {
        reading: { primary: 'みえる', alternatives: ['まみえる'] },
        senses: [keigoSense(['to be seen', 'to be visible'], ['v1']), { ...keigoSense(['to have an audience', 'to meet', 'to see'], ['v1']), appliesToReadings: ['まみえる'] }],
        keigo: [{ senses: [1], kind: 'kenjougo', plain: [{ ...keigoLink('au', '会う', 'あう'), pos: ['v5u'] }] }],
    });

    /** お茶, the beautified form of 茶. */
    const ocha = keigoVocab('ocha', 'お茶', 'おちゃ', {
        senses: [keigoSense(['tea'], ['n'])],
        keigo: [{ senses: [0], kind: 'bikago', plain: [{ ...keigoLink('cha', '茶', 'ちゃ'), pos: ['n'] }] }],
    });
    return { oru, irassharu, mairu, okaasan, mieru, mieruMerged, ocha };
}
