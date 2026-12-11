import { describe, it, expect } from 'vitest';
import type { Vocabulary } from '@gokan/dataset-schema';
import { keigoWords, vocabulary } from '../../test/fixtures';
import type { ProductionCloze } from '../../utils/productionCloze.utils';
import type { QuizType } from '../../utils/srs.utils';
import { vocabExercise } from './builders';
import { effectsOf } from './effects';
import { gradeExercise } from './grading';
import { registerNote } from './keigo';
import { OUTCOME_LOOK } from './wordRelation';

const { oru, irassharu, mairu, okaasan, mieru, mieruMerged, ocha } = keigoWords();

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
        expect(grade.message).toBe('いらっしゃる is honorific, おる is humble. Humble: what you do.');
    });

    it('reaches every plain word of a word that stands for several (いらっしゃる for いる, 行く and 来る)', () => {
        expect(answer(irassharu, 'いく').grade.message).toBe('行く is the plain form. This card asks for the honorific one.');
        expect(answer(irassharu, '来る').grade.slots[0].synonym).toMatchObject({ vocabId: 'kuru', register: { type: 'plain' } });
        expect(answer(irassharu, 'まいる').grade.message).toBe('参る is humble, いらっしゃる is honorific. Honorific: what others do.');
        expect(answer(irassharu, '伺う').grade.slots[0].synonym).toMatchObject({ vocabId: 'ukagau', outcome: 'register' });
    });

    it('says what any kind is for, from the words a keigo table says it with', () => {
        expect(registerNote({ type: 'form', kind: 'sonkeigo' }, 'いらっしゃいます', 'おります', { kind: 'teineigo', side: null }))
            .toBe('いらっしゃいます is honorific, おります is polite. Polite: to the listener.');
        expect(registerNote({ type: 'form', kind: 'sonkeigo' }, 'お召し', 'お着物', { kind: 'bikago', side: null }))
            .toBe('お召し is honorific, お着物 is beautified. Beautified: said of anyone\'s.');
    });

    it('says every plain word on the card', () => {
        const { exercise } = answer(irassharu, '');
        expect(exercise.register?.lines).toEqual([{ type: 'form', kind: 'sonkeigo', plain: [
            expect.objectContaining({ id: 'iru' }), expect.objectContaining({ id: 'iku' }), expect.objectContaining({ id: 'kuru' }),
        ] }]);
        expect(exercise.register?.prompt).toEqual(exercise.register?.lines);
        // The prompt wrote it out: the feedback does not say it again.
        expect(exercise.register?.note).toBeUndefined();
    });

    it('says a line within another once: いる alone (its second sense) is within いる, 行く and 来る (its first)', () => {
        expect(exerciseOf(irassharu, 'meaning').register?.note).toBe('いらっしゃる is the honorific form of いる, 行く and 来る.');
        expect(exerciseOf(irassharu, 'reading').register?.lines).toHaveLength(1);
    });
});

describe('the other side of a family pair (issue #316)', () => {
    it('is a register miss, worded by side', () => {
        const { exercise, grade } = answer(okaasan, 'はは');
        expect(exercise.register?.lines).toEqual([{ type: 'pair', kind: 'sonkeigo', side: 'others' }]);
        expect(grade.overall).toBe('minor_error');
        // kenjougo is 母's own entry kind, the side of the pair it stands on.
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'haha', register: { type: 'pair', kind: 'kenjougo' } });
        expect(grade.message).toBe('母 is said of your own family or group, お母さん of someone else\'s. This card asks for someone else\'s.');
    });
});

describe('a family word on a cloze (お母さん, issue #316)', () => {
    /** A cloze on `original`, its お母さん blanked wherever it stands. */
    const sentence = (en: string, original: string): ProductionCloze => ({
        ...clozeOf(okaasan, en), sentence: { ...clozeOf(okaasan, en).sentence, original },
        blankStart: original.indexOf('お母さん'), blankLength: 'お母さん'.length,
    });

    // お母さん is also how you speak to your own mother, or of her within the family: no sentence
    // says whose family is meant, whatever its shape.
    it.each([
        ['said to her, opening the sentence', 'Good morning, Mother.', 'お母さん、おはよう。'],
        ['said to her, at its end', 'I\'m home, Mother.', 'ただいま、お母さん。'],
        ['said to her, inside a quote', '"Mother, can I ask you something?" she said.', '「お母さん、質問してもいい？」と彼女は言った。'],
        ['said of her within the family', 'Dad, when is Mother coming back?', 'お父さん、お母さんはいつ帰るのですか。'],
        ['said of her to someone', 'Is your mother at home?', 'お母さんはいらっしゃいますか。'],
    ])('claims no side, %s: no chip, no side line, and 母 a near miss said only for what it is', (_shape, en, original) => {
        const { exercise, grade } = answer(okaasan, 'はは', sentence(en, original));
        expect(exercise.kind).toBe('production-cloze');
        expect(exercise.register).toBeUndefined();
        // kenjougo is 母's own entry kind, the side of the pair it stands on, not the card's.
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'haha', outcome: 'register', register: { type: 'pair', kind: 'kenjougo' } });
        expect(grade.message).toBe('母 is said of your own family or group.');
        expect(grade.message).not.toContain('This card asks');
    });

    it('while the gloss card, which no sentence frames, still asks for someone else\'s', () => {
        const { exercise, grade } = answer(okaasan, 'はは');
        expect(exercise.register?.prompt).toEqual([{ type: 'pair', kind: 'sonkeigo', side: 'others' }]);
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
        expect(exercise.register?.prompt).toEqual([{ type: 'form', kind: 'sonkeigo', plain: [expect.objectContaining({ id: 'kuru' })] }]);
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'kuru', outcome: 'register' });
        expect(answer(mieru, 'くる', clozeOf(mieru, 'Mount Fuji is visible.')).exercise.register).toBeUndefined();
    });
});

describe('a cloze whose sentence uses none of the word\'s glosses (参る as "I give up", issue #316)', () => {
    const giveUp = () => clozeOf(mairu, 'I give up.');

    it('asks no keigo: no chip, no line, and a plain word graded with no register claimed', () => {
        const { exercise, grade } = answer(mairu, 'いく', giveUp());
        expect(exercise.kind).toBe('production-cloze');
        expect(exercise.register).toBeUndefined();
        expect(exercise.slots[0].word?.register?.kind).toBeNull();
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'iku', outcome: 'register' });
        expect(grade.message).toBe('行く is the plain form of 参る.');
    });

    it('while the gloss card, which prints the first sense, still asks its register', () => {
        const { exercise, grade } = answer(mairu, 'いく');
        expect(exercise.register?.prompt).toEqual([{ type: 'form', kind: 'kenjougo', plain: [expect.objectContaining({ id: 'iku' }), expect.objectContaining({ id: 'kuru' })] }]);
        expect(exerciseOf(mairu, 'meaning').register?.note).toBe('参る is the humble form of 行く and 来る.');
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'iku', outcome: 'register' });
    });
});

describe('a cloze whose sentence uses no gloss of a word keigo in every sense (いらっしゃる, issue #316)', () => {
    const atHome = () => clozeOf(irassharu, 'Is your mother at home?');

    it('asks the register its every sense has: the chip and line, and a humble verb graded as a register miss', () => {
        const { exercise, grade } = answer(irassharu, 'まいる', atHome());
        expect(exercise.kind).toBe('production-cloze');
        expect(exercise.register?.prompt).toEqual([{ type: 'form', kind: 'sonkeigo', plain: [expect.objectContaining({ id: 'iru' }), expect.objectContaining({ id: 'iku' }), expect.objectContaining({ id: 'kuru' })] }]);
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'mairu', outcome: 'register' });
        expect(answer(irassharu, 'いる', atHome()).grade.slots[0].synonym).toMatchObject({ vocabId: 'iru', outcome: 'register' });
    });

    it('but not a word with a sense that is not keigo: おる\'s fourth sense, "to (have the audacity to) do", is not humble', () => {
        const { exercise } = answer(oru, 'いる', clozeOf(oru, 'I\'m looking forward to it.'));
        expect(exercise.register).toBeUndefined();
    });
});

describe('a cloze that cannot tell a keigo sense from a plain one (おる\'s 楽しみにしております, issue #316)', () => {
    const lookingForward = () => clozeOf(oru, 'I\'m looking forward to it.');

    it('grades the plain word as another register, not a typo, and claims no register for the card', () => {
        const { exercise, grade } = answer(oru, 'いる', lookingForward());
        expect(exercise.register).toBeUndefined();
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'iru', outcome: 'register' });
        expect(grade.message).toBe('いる is the plain form of おる.');
        expect(answer(oru, 'いて', lookingForward()).grade.slots[0].synonym).toMatchObject({ vocabId: 'iru', outcome: 'register' });
    });

    it('and another keigo form of it by its kind alone', () => {
        const { grade } = answer(oru, 'いらっしゃる', lookingForward());
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'irassharu', outcome: 'register' });
        expect(grade.message).toBe('いらっしゃる is an honorific word.');
    });

    it('but a word whose first sense is plain grades none: 来る is no near miss of 見える\'s "I can\'t see"', () => {
        const { exercise, grade } = answer(mieru, 'くる', clozeOf(mieru, 'I can\'t see either one.'));
        expect(exercise.slots[0].word?.register).toBeUndefined();
        expect(grade.slots[0].synonym).toBeUndefined();
    });
});

describe('a cloze that blanks a reading a keigo sense does not apply to (見える\'s まみえる sense, issue #316)', () => {
    /** "I can't see either one.", the word blanked read `reading`. */
    const cantSee = (reading: string): ProductionCloze => ({ ...clozeOf(mieruMerged, 'I can\'t see either one.'), blankReading: reading });

    it('asks no keigo when the sentence reads the word みえる', () => {
        const { exercise, grade } = answer(mieruMerged, 'あう', cantSee('みえない'));
        expect(exercise.kind).toBe('production-cloze');
        expect(exercise.register).toBeUndefined();
        expect(exercise.slots[0].word?.register).toBeUndefined();
        expect(grade.slots[0].synonym).toBeUndefined();
        expect(answer(mieruMerged, 'あう', cantSee('みえる')).exercise.register).toBeUndefined();
    });

    it('still asks the humble register when the sentence reads it まみえる', () => {
        const { exercise, grade } = answer(mieruMerged, 'あう', cantSee('まみえる'));
        expect(exercise.register?.prompt).toEqual([{ type: 'form', kind: 'kenjougo', plain: [expect.objectContaining({ id: 'au' })] }]);
        expect(grade.slots[0].synonym).toMatchObject({ vocabId: 'au', outcome: 'register' });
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

    it('is not written on the card before answering, since it answers it: the chip alone says beautified', () => {
        const { exercise } = answer(ocha, '');
        expect(exercise.register?.lines.map(line => line.kind)).toEqual(['bikago']);
        expect(exercise.register?.prompt).toEqual([]);
        expect(answer(oru, '').exercise.register?.prompt).toEqual(answer(oru, '').exercise.register?.lines);
    });
});

describe('a keigo word with no plain word on a production card (issue #316)', () => {
    /** 殿: honorific, with neither a plain word nor a pair. */
    const tono = vocabulary({ id: 'tono', senses: [{ pos: ['n'], glosses: ['feudal lord'], misc: { rawTags: [] }, related: { compounds: [] } }], keigo: [{ senses: [0], kind: 'sonkeigo' }] });

    it('writes no line under the chip, which already names the kind, and names it after the answer', () => {
        const { register } = exerciseOf(tono);
        expect(register?.lines).toEqual([{ type: 'word', kind: 'sonkeigo' }]);
        expect(register?.prompt).toEqual([]);
        expect(register?.note).toMatch(/ is an honorific word\.$/);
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
