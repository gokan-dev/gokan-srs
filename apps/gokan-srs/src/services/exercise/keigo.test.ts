import { describe, it, expect } from 'vitest';
import type { Sense, Vocabulary } from '@gokan/dataset-schema';
import { humbleOfIku, keigoKindLink, keigoLink } from '@gokan/dataset-schema/testing/keigo';
import { vocabulary } from '../../test/fixtures';
import type { ProductionCloze } from '../../utils/productionCloze.utils';
import type { QuizType } from '../../utils/srs.utils';
import { vocabExercise } from './builders';
import { effectsOf } from './effects';
import { gradeExercise } from './grading';
import { OUTCOME_LOOK } from './wordRelation';

const sense = (glosses: string[], pos: string[] = ['v5r']): Sense => ({ pos, glosses, misc: { rawTags: [] }, related: { compounds: [] } });

/** A word written `kanji`, read `reading`, with these senses and keigo. */
const word = (id: string, kanji: string, reading: string, fields: Partial<Vocabulary>): Vocabulary => vocabulary({
    id,
    writtenForm: { kanji, alternatives: [], containedKanji: [] },
    reading: { primary: reading, alternatives: [] },
    ...fields,
});

/** おる: humble of いる in its first two senses, not in "to have the audacity". いる's other forms are honorific. */
const oru = word('oru', '居る', 'おる', {
    usuallyKana: true,
    senses: [sense(['to be (animate)', 'to exist']), sense(['to be doing']), sense(['to have the audacity to do'])],
    keigo: [{ senses: [0, 1], kind: 'kenjougo', plain: [{
        ...keigoLink('iru', '居る', 'いる'), u: true, pos: ['v1'],
        others: [{ ...keigoKindLink('sonkeigo', 'irassharu', '居らっしゃる', 'いらっしゃる'), u: true, pos: ['v5aru'] }],
    }] }],
});

/** いらっしゃる: honorific of いる, 行く and 来る. 行く's humble forms come with its link. */
const irassharu = word('irassharu', '居らっしゃる', 'いらっしゃる', {
    usuallyKana: true,
    senses: [sense(['to come', 'to go', 'to be (somewhere)'], ['v5aru'])],
    keigo: [{ senses: [0], kind: 'sonkeigo', plain: [
        { ...keigoLink('iru', '居る', 'いる'), u: true, pos: ['v1'] },
        { ...keigoLink('iku', '行く', 'いく'), pos: ['v5k-s'], others: humbleOfIku },
        { ...keigoLink('kuru', '来る', 'くる'), pos: ['vk'] },
    ] }],
});

/** お母さん, said of someone else's mother; 母 is said of your own. */
const okaasan = word('okaasan', 'お母さん', 'おかあさん', {
    senses: [sense(['mother'], ['n'])],
    keigo: [{ senses: [0], kind: 'sonkeigo', pair: [keigoKindLink('kenjougo', 'haha', '母', 'はは')] }],
});

/** 見える: honorific of 来る only as "to come", its third sense. */
const mieru = word('mieru', '見える', 'みえる', {
    senses: [sense(['to be seen', 'to be visible'], ['v1']), sense(['to look', 'to seem'], ['v1']), sense(['to come'], ['v1'])],
    keigo: [{ senses: [2], kind: 'sonkeigo', plain: [{ ...keigoLink('kuru', '来る', 'くる'), pos: ['vk'] }] }],
});

/** お茶, the beautified form of 茶. */
const ocha = word('ocha', 'お茶', 'おちゃ', {
    senses: [sense(['tea'], ['n'])],
    keigo: [{ senses: [0], kind: 'bikago', plain: [{ ...keigoLink('cha', '茶', 'ちゃ'), pos: ['n'] }] }],
});

const exerciseOf = (vocab: Vocabulary, quizType: QuizType = 'production', cloze: ProductionCloze | null = null) =>
    vocabExercise(vocab, { quizType, quizMode: 'base' }, { sentence: null, cloze });

/** A production cloze whose English sentence is `en`, the word blanked at the start. */
function clozeOf(vocab: Vocabulary, en: string): ProductionCloze {
    const original = `${vocab.reading.primary}か。`;
    return { sentence: { id: 's1', original, en: [{ id: 'e1', text: en }], vocabIds: [vocab.id] }, blankStart: 0, blankLength: vocab.reading.primary.length };
}

const answer = (vocab: Vocabulary, typed: string, cloze: ProductionCloze | null = null) => {
    const exercise = exerciseOf(vocab, 'production', cloze);
    return { exercise, grade: gradeExercise(exercise, [typed], [0]) };
};

describe('the plain word typed for a keigo word (issue #316)', () => {
    it('is the right meaning in the wrong register: a near miss, named as such', () => {
        const { grade } = answer(oru, 'いる');
        expect(grade.overall).toBe('minor_error');
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'iru', outcome: 'register', register: { type: 'plain' }, match: 'form' });
        expect(grade.message).toBe('いる is the plain form. This card asks for the humble one.');
        expect(grade.autoAdvance).toBe(false);
    });

    it('is the plain word in any of its forms', () => {
        expect(answer(oru, 'いた').grade.slots[0].synonym?.outcome).toBe('register');
        expect(answer(oru, 'いません').grade.slots[0].synonym?.outcome).toBe('register');
        // 居る writes おる too: the word itself, whichever reading was meant.
        expect(answer(oru, '居る').grade).toMatchObject({ overall: 'correct', slots: [{ result: 'correct' }] });
    });

    it('is told apart from a typo: いる is one keystroke from おる, and is still named as いる', () => {
        expect(answer(oru, 'いる').grade.slots[0].synonym?.vocabId).toBe('iru');
        // A typo is no register's word: うる is a typo of おる, not いる typed.
        expect(answer(oru, 'うる').grade.slots[0]).toEqual({ result: 'minor_error', shown: 'おる' });
    });

    it('leaves the word itself correct', () => {
        expect(answer(oru, 'おる').grade.overall).toBe('correct');
        expect(answer(oru, 'おります').grade.overall).toBe('correct');
    });

    it('earns what an interchangeable synonym earns: the typed word credited, the asked one retried, a mix-up recorded', () => {
        expect(OUTCOME_LOOK.register).toEqual(OUTCOME_LOOK.minor_error);
        const { exercise, grade } = answer(oru, 'いる');
        const effects = effectsOf(exercise, grade, { latencyMs: 3000, hintLevels: [0], answers: ['いる'] });
        expect(effects).toEqual([
            { kind: 'retry', item: exercise.host, label: 'おる', result: 'minor_error', neutral: false },
            { kind: 'reinforce', vocabId: 'iru', label: 'いる', result: 'minor_error', direction: 'production' },
            { kind: 'mixup', mixup: { asked: 'oru', answer: 'いる', outcome: 'accepted', typed: 'iru' } },
        ]);
    });
});

describe('another keigo form of the same plain word (issue #316)', () => {
    it('names both kinds and what the asked one is for', () => {
        const { grade } = answer(oru, 'いらっしゃる');
        expect(grade.overall).toBe('minor_error');
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'irassharu', register: { type: 'form', kind: 'sonkeigo' } });
        expect(grade.message).toBe('いらっしゃる is honorific, おる is humble: humble is for what you do.');
    });

    it('reaches every plain word of a word that stands for several (いらっしゃる for いる, 行く and 来る)', () => {
        expect(answer(irassharu, 'いく').grade.message).toBe('行く is the plain form. This card asks for the honorific one.');
        expect(answer(irassharu, '来る').grade.slots[0].synonym).toMatchObject({ vocabId: 'kuru', register: { type: 'plain' } });
        expect(answer(irassharu, 'まいる').grade.message).toBe('参る is humble, いらっしゃる is honorific: honorific is for what others do.');
        expect(answer(irassharu, '伺う').grade.slots[0].synonym).toMatchObject({ vocabId: 'ukagau', outcome: 'register' });
    });

    it('says every plain word on the card', () => {
        const { exercise } = answer(irassharu, '');
        expect(exercise.register?.lines).toEqual([{ type: 'form', kind: 'sonkeigo', plain: [
            expect.objectContaining({ id: 'iru' }), expect.objectContaining({ id: 'iku' }), expect.objectContaining({ id: 'kuru' }),
        ] }]);
        expect(exercise.register?.note).toBe('いらっしゃる is the honorific form of いる, 行く and 来る.');
    });
});

describe('the other side of a family pair (issue #316)', () => {
    it('is a register miss, worded by side', () => {
        const { exercise, grade } = answer(okaasan, 'はは');
        expect(exercise.register?.lines).toEqual([{ type: 'pair', kind: 'sonkeigo', side: 'others' }]);
        expect(grade.overall).toBe('minor_error');
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'haha', register: { type: 'pair', kind: 'kenjougo' } });
        expect(grade.message).toBe('母 is said of your own family or group, お母さん of someone else\'s. This card asks for someone else\'s.');
    });
});

describe('a word keigo in one sense only (見える, issue #316)', () => {
    it('shows and grades nothing of it when the card asks another sense', () => {
        const { exercise, grade } = answer(mieru, 'くる');
        expect(exercise.register).toBeUndefined();
        expect(exercise.slots[0].word?.register).toBeUndefined();
        expect(grade.overall).toBe('wrong');
        expect(grade.slots[0].synonym).toBeUndefined();
    });

    it('asks it in keigo when the cloze\'s sentence uses the keigo sense', () => {
        const cloze = clozeOf(mieru, 'Will the guest come tomorrow?');
        const { exercise, grade } = answer(mieru, 'くる', cloze);
        expect(exercise.kind).toBe('production-cloze');
        expect(exercise.register?.note).toBe('見える is the honorific form of 来る.');
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'kuru', outcome: 'register' });
        expect(answer(mieru, 'くる', clozeOf(mieru, 'Mount Fuji is visible.')).exercise.register).toBeUndefined();
    });
});

describe('a beautified noun answered with its bare noun (issue #316)', () => {
    it('is correct: bikago is optional in most speech', () => {
        const { exercise, grade } = answer(ocha, 'ちゃ');
        expect(grade.overall).toBe('correct');
        expect(grade.slots[0].synonym).toBeUndefined();
        expect(answer(ocha, '茶').grade.overall).toBe('correct');
        expect(exercise.register?.note).toBe('お茶 is the beautified form of 茶.');
    });
});

describe('every card of a keigo word names its kind and plain word (issue #316)', () => {
    it('on the reading and meaning cards, every line of the word', () => {
        expect(exerciseOf(oru, 'reading').register?.note).toBe('おる is the humble form of いる.');
        expect(exerciseOf(oru, 'meaning').register?.note).toBe('おる is the humble form of いる.');
        expect(exerciseOf(mieru, 'meaning').register?.note).toBe('見える is the honorific form of 来る.');
        expect(exerciseOf(okaasan, 'reading').register?.note).toBe('お母さん is said of someone else\'s family or group.');
    });

    it('nothing on a word that is not keigo', () => {
        const plain = vocabulary();
        expect(exerciseOf(plain, 'reading').register).toBeUndefined();
        expect(exerciseOf(plain, 'production').register).toBeUndefined();
        expect(exerciseOf(plain, 'production').slots[0].word?.register).toBeUndefined();
    });
});
