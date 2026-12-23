import { describe, expect, it } from 'vitest';
import type { ConjugationForm, GrammarConjugationIndex, GrammarExample, GrammarExampleWord, GrammarPoint } from '@gokan/dataset-schema';
import { CONSTANTS } from '../../commons/constants';
import { publishedFiles } from '../../test/datasetFiles';
import { grammarExample, vocabulary } from '../../test/fixtures';
import { formChoiceOf, formOf, formOptionNote, hostGlossOf, hostVocabIdOf, hostWordOf } from './formChoice';
import type { FormChoice, FormOption } from './formChoice';

const LIMITS = { min: CONSTANTS.srs.grammar.minChoiceDistractors, max: CONSTANTS.srs.grammar.maxChoiceDistractors };

/** An example whose words are `surfaces`, the host (with its lemma) and the pattern on `asked`. */
function example(surfaces: string[], asked: number[], lemma: string, pattern = asked): GrammarExample {
    const words: GrammarExampleWord[] = surfaces.map(surface => ({ surface, vocabId: null }));
    return grammarExample({
        jp: surfaces.join(''),
        words,
        patternWordIndices: pattern,
        host: { wordIndices: asked, lemma, reading: '' },
    });
}

const texts = (choice: FormChoice | null) => choice?.distractors.map(d => d.text);

describe('formChoiceOf', () => {
    it('offers the same verb in the forms confused with the potential', () => {
        const choice = formChoiceOf(example(['日本語', 'が', '話せる', '。'], [2], '話す'), 'potential', LIMITS);
        expect(choice?.answer.text).toBe('話せる');
        expect(choice?.span).toEqual([2]);
        expect(texts(choice)).toEqual(['話される', '話させる', '話す']);
    });

    it('never offers the passive of an ichidan potential, the same string (食べられる)', () => {
        const choice = formChoiceOf(example(['生', 'で', '食べられる', '。'], [2], '食べる'), 'potential', LIMITS);
        expect(choice?.answer.text).toBe('食べられる');
        expect(texts(choice)).not.toContain('食べられる');
        expect(texts(choice)).toEqual(['食べさせる', '食べる', '食べさせられる']);
    });

    it('leaves out 来られる beside the potential of 来る, its passive too', () => {
        const choice = formChoiceOf(example(['明日', '来られる', '。'], [1], '来る'), 'potential', LIMITS);
        expect(texts(choice)).toEqual(['来させる', '来る', '来させられる']);
    });

    it('builds a する verb\'s forms on する (させ + ました, widened over the polite past)', () => {
        const words = ['先生', 'が', '宿題', 'を', 'さ', 'せ', 'まし', 'た', '。'];
        const choice = formChoiceOf(example(words, [4, 5], 'する'), 'causative', LIMITS);
        expect(choice?.span).toEqual([4, 5, 6, 7]);
        expect(choice?.answer).toEqual({ text: 'させました', key: 'causative', tail: 'polite-past' });
        expect(texts(choice)).toEqual(['されました', 'させられました', 'できました']);
    });

    it('carries the asked inflection into every option (読めない)', () => {
        const choice = formChoiceOf(example(['字', 'が', '読め', 'ない', '。'], [2, 3], '読む'), 'potential', LIMITS);
        expect(choice?.answer).toEqual({ text: '読めない', key: 'potential', tail: 'negative' });
        // The word itself under the negative is the plain negative: 読まない.
        expect(texts(choice)).toEqual(['読まれない', '読ませない', '読まない']);
    });

    it('reads a godan verb that looks ichidan by the form the sentence has (帰らない)', () => {
        const choice = formChoiceOf(example(['家', 'に', '帰らない', '。'], [2], '帰る'), 'plain-negative', LIMITS);
        expect(texts(choice)).toEqual(['帰る', '帰った', '帰らなかった']);
    });

    it('offers adjectives in their own forms (静かじゃないです)', () => {
        const choice = formChoiceOf(example(['町', 'は', '静か', 'じゃ', 'ない', 'です', '。'], [2, 3, 4, 5], '静か'), 'na-adj-negative-polite', LIMITS);
        expect(choice?.kind).toBe('na-adjective');
        expect(texts(choice)).toEqual(['静かです', '静かでした', '静かじゃなかったです']);
    });

    it('has no card when the rule table does not make the sentence\'s form', () => {
        // 楽しくありません is a polite negative the lessons do not teach as the asked form.
        expect(formChoiceOf(example(['楽しく', 'ありません', '。'], [0, 1], '楽しい'), 'i-adj-negative-polite', LIMITS)).toBeNull();
        expect(formChoiceOf(grammarExample({ words: [{ surface: '話せる', vocabId: null }], patternWordIndices: [0] }), 'potential', LIMITS)).toBeNull();
    });
});

describe('formOf', () => {
    it('makes the forms the lessons teach on top of the rule table', () => {
        expect(formOf('する', 'suru', 'zu')).toBe('せずに');
        expect(formOf('飲む', 'godan', 'zu')).toBe('飲まずに');
        expect(formOf('読む', 'godan', 'chatta')).toBe('読んじゃった');
        expect(formOf('作る', 'godan', 'toku')).toBe('作っとく');
        expect(formOf('入る', 'godan', 'prohibitive')).toBe('入るな');
        expect(formOf('高い', 'i-adj', 'negative-te')).toBe('高くなくて');
        expect(formOf('静か', 'na-adj', 'negative-te')).toBe('静かじゃなくて');
        expect(formOf('静か', 'na-adj', 'zu')).toBeNull();
    });
});

describe('formOptionNote', () => {
    const NAMES: Partial<Record<ConjugationForm, string>> = { potential: 'Potential form', passive: 'Passive form', 'plain-negative': 'Casual negative (ない-form)' };
    const names = (form: ConjugationForm) => NAMES[form];

    it('names the form as its lesson does, then says what it means', () => {
        expect(formOptionNote({ text: '読めない', key: 'potential', tail: 'negative' }, 'verb', names, 'read')).toBe("Potential form, negative: can't read");
        expect(formOptionNote({ text: '読まれない', key: 'passive', tail: 'negative' }, 'verb', names, 'read')).toBe("Passive form, negative: isn't read");
        expect(formOptionNote({ text: '読まない', key: 'negative', tail: 'plain' }, 'verb', names, 'read')).toBe("Casual negative (ない-form): doesn't read");
        expect(formOptionNote({ text: '食べさせられた', key: 'causative-passive', tail: 'past' }, 'verb', names, 'eat')).toBe('Causative-passive, past: was made to eat');
        expect(formOptionNote({ text: '高くない', key: 'negative', tail: 'plain' }, 'i-adjective', names, 'expensive')).toBe("Negative: isn't expensive");
    });

    it('inflects the "be" of a "be ..." gloss, and names its passives only (to be born)', () => {
        const note = (key: FormOption['key'], tail: FormOption['tail']) => formOptionNote({ text: '', key, tail }, 'verb', names, 'be born');
        const notes = {
            negative: note('negative', 'plain'),
            past: note('past', 'plain'),
            politePastNegative: note('polite-past-negative', 'plain'),
            passive: note('passive', 'plain'),
            causativePassive: note('causative-passive', 'past'),
        };
        expect(notes.negative).toBe("Casual negative (ない-form): isn't born");
        expect(notes.past).toBe('Past: was born');
        expect(notes.politePastNegative).toBe("Polite past negative: wasn't born");
        expect(notes.passive).toBe('Passive form');
        expect(notes.causativePassive).toBe('Causative-passive, past');
        for (const line of Object.values(notes)) expect(line).not.toMatch(/doesn't be|didn't be|been/);
        expect(note('te', 'plain')).toMatch(/: is born, and$/);
        expect(note('ba', 'plain')).toMatch(/: if you are born$/);
    });

    it('gives the name alone when the word\'s meaning is not known', () => {
        expect(formOptionNote({ text: '話せる', key: 'potential', tail: 'plain' }, 'verb', names, null)).toBe('Potential form');
    });
});

describe('hostWordOf', () => {
    const choiceOf = (e: GrammarExample, form: ConjugationForm) => formChoiceOf(e, form, LIMITS)!;

    it('takes the example\'s link and its lemma, or する\'s own gloss', () => {
        const linked = example(['日本語', 'が', '話せる', '。'], [2], '話す');
        linked.words[2] = { surface: '話せる', vocabId: 'v-hanasu' };
        expect(hostWordOf(linked, choiceOf(linked, 'potential'))).toEqual({ vocabId: 'v-hanasu', lemma: '話す' });
        const unlinked = example(['日本語', 'が', '話せる', '。'], [2], '話す');
        expect(hostWordOf(unlinked, choiceOf(unlinked, 'potential'))).toEqual({ vocabId: null, lemma: '話す' });
        const homework = example(['宿題', 'を', 'し', 'て', '、', '寝ます', '。'], [2, 3], 'する');
        expect(hostWordOf(homework, choiceOf(homework, 'te'))).toEqual({ gloss: 'do' });
    });

    it('gives no meaning to a する joined to its noun (熱狂して)', () => {
        const fanatical = example(['彼ら', 'は', '信仰', 'に', '熱狂', 'し', 'て', '、', '叫ぶ', '。'], [5, 6], 'する');
        expect(hostWordOf(fanatical, choiceOf(fanatical, 'te'))).toBeNull();
        const notes = [choiceOf(fanatical, 'te').answer, ...choiceOf(fanatical, 'te').distractors]
            .map(o => formOptionNote(o, 'verb', () => undefined, null));
        for (const line of notes) expect(line).not.toMatch(/\bdo(es)?\b/);
    });

    it('gives no meaning to a て-form an auxiliary follows (熱狂している, 読んでいる)', () => {
        const fanatical = example(['彼ら', 'は', '信仰', 'に', '熱狂', 'し', 'て', 'いる', '。'], [5, 6], 'する');
        expect(hostWordOf(fanatical, choiceOf(fanatical, 'te'))).toBeNull();
        const reading = example(['本', 'を', '読ん', 'で', 'いる', '。'], [2, 3], '読む');
        reading.words[2] = { surface: '読ん', vocabId: 'v-yomu' };
        expect(hostWordOf(reading, choiceOf(reading, 'te'))).toBeNull();
        const then = example(['本', 'を', '読ん', 'で', '、', '寝る', '。'], [2, 3], '読む');
        then.words[2] = { surface: '読ん', vocabId: 'v-yomu' };
        expect(hostWordOf(then, choiceOf(then, 'te'))).toEqual({ vocabId: 'v-yomu', lemma: '読む' });
    });
});

describe('hostGlossOf', () => {
    const kantan = vocabulary({
        writtenForm: { kanji: '簡単', alternatives: [], containedKanji: ['簡', '単'] },
        reading: { primary: 'かんたん', alternatives: [] },
        senses: [{ pos: ['adj-na'], glosses: ['simple', 'easy'], misc: { rawTags: [] }, related: { compounds: [] } }],
    });

    it('takes the gloss the card\'s translation uses, else the lead gloss', () => {
        expect(hostGlossOf(kantan, '簡単', 'na-adjective', "It wasn't easy for me.")).toBe('easy');
        expect(hostGlossOf(kantan, '簡単', 'na-adjective', 'The test was a breeze.')).toBe('simple');
        // A whole word only: "easygoing" is not "easy".
        expect(hostGlossOf(kantan, '簡単', 'na-adjective', 'He is easygoing.')).toBe('simple');
    });

    it('gives nothing for a word that is not the lemma\'s own', () => {
        expect(hostGlossOf(kantan, '単純', 'na-adjective', 'It is easy.')).toBeNull();
    });
});

describe('hostVocabIdOf', () => {
    const choiceOf = (e: GrammarExample, form: ConjugationForm) => formChoiceOf(e, form, LIMITS)!;
    const item = (vocabId: string, lemma: string, lemmaReading: string) => (
        { vocabId, lemma, lemmaReading, target: lemma, targetReading: lemmaReading, wordClass: 'godan' as const }
    );
    const index = (items: ReturnType<typeof item>[]): GrammarConjugationIndex => ({
        'n5-046': { form: 'te', formLabel: 'te-form', items },
        'n5-906': { form: 'plain-negative', formLabel: 'negative', items: [item('v-yomu', '読む', 'よむ')] },
    });
    const speaks = (vocabId: string | null, reading = 'はなせる') => {
        const e = example(['日本語', 'が', '話せる', '。'], [2], '話す');
        e.words[2] = { surface: '話せる', vocabId };
        e.host = { ...e.host!, reading };
        return e;
    };

    it('takes the link when the index gives it the lemma', () => {
        const e = speaks('v-hanasu');
        expect(hostVocabIdOf(e, choiceOf(e, 'potential'), index([item('v-hanasu', '話す', 'はなす')]))).toEqual({ vocabIds: ['v-hanasu'] });
    });

    it('tries the lemma\'s id from the index after a link to another entry (話せる\'s own)', () => {
        const e = speaks('v-hanaseru');
        expect(hostVocabIdOf(e, choiceOf(e, 'potential'), index([item('v-hanasu', '話す', 'はなす')]))).toEqual({ vocabIds: ['v-hanaseru', 'v-hanasu'] });
    });

    it('puts a link first even when the index gives the lemma another single id (要る linked, 居る indexed)', () => {
        const needs = example(['お金', 'が', 'いらない', '。'], [2], 'いる');
        needs.words[2] = { surface: 'いらない', vocabId: 'v-iru-need' };
        const word = hostVocabIdOf(needs, choiceOf(needs, 'plain-negative'), index([item('v-iru-be', 'いる', 'いる')]));
        expect(word).toEqual({ vocabIds: ['v-iru-need', 'v-iru-be'] });
    });

    it('takes it from another point\'s items for an unlinked host', () => {
        const e = speaks(null);
        const conjugations: GrammarConjugationIndex = {
            'n4-906': { form: 'potential', formLabel: 'potential', items: [] },
            'n5-046': { form: 'te', formLabel: 'te-form', items: [item('v-hanasu', '話す', 'はなす')] },
        };
        expect(hostVocabIdOf(e, choiceOf(e, 'potential'), conjugations)).toEqual({ vocabIds: ['v-hanasu'] });
    });

    it('gives nothing for a lemma with two ids the sentence does not tell apart, or none', () => {
        const e = speaks(null);
        expect(hostVocabIdOf(e, choiceOf(e, 'potential'), index([item('v-a', '話す', 'はなす'), item('v-b', '話す', 'はなす')]))).toBeNull();
        expect(hostVocabIdOf(e, choiceOf(e, 'potential'), index([]))).toBeNull();
        // The link stands where the index cannot name the lemma's word.
        const linked = speaks('v-hanasu');
        expect(hostVocabIdOf(linked, choiceOf(linked, 'potential'), index([]))).toEqual({ vocabIds: ['v-hanasu'] });
    });

    it('tells two ids apart by how the sentence reads the word (入る: はいる or いる)', () => {
        const enters = (reading: string) => {
            const e = example(['部屋', 'に', '入れる', '。'], [2], '入る');
            e.host = { ...e.host!, reading };
            return e;
        };
        const both = index([item('v-hairu', '入る', 'はいる'), item('v-iru', '入る', 'いる')]);
        const hairu = enters('はいれる');
        expect(hostVocabIdOf(hairu, choiceOf(hairu, 'potential'), both)).toEqual({ vocabIds: ['v-hairu'] });
        const iru = enters('いれる');
        expect(hostVocabIdOf(iru, choiceOf(iru, 'potential'), both)).toEqual({ vocabIds: ['v-iru'] });
    });

    it('keeps hostWordOf\'s own gloss, and its silence', () => {
        const homework = example(['宿題', 'を', 'し', 'て', '、', '寝ます', '。'], [2, 3], 'する');
        expect(hostVocabIdOf(homework, choiceOf(homework, 'te'), index([]))).toEqual({ gloss: 'do' });
        const reading = example(['本', 'を', '読ん', 'で', 'いる', '。'], [2, 3], '読む');
        expect(hostVocabIdOf(reading, choiceOf(reading, 'te'), index([item('v-yomu', '読む', 'よむ')]))).toBeNull();
    });
});

describe('every inflection point in the compiled dataset', () => {
    const points = Object.values(publishedFiles(import.meta.glob('../../../dataset/compiled/grammar/points/*.json', { eager: true, import: 'default' }))) as GrammarPoint[];
    const mined = publishedFiles(import.meta.glob('../../../dataset/compiled/grammar/mined/*.json', { eager: true, import: 'default' })) as Record<string, GrammarExample[]>;
    const conjugations = Object.values(publishedFiles(import.meta.glob('../../../dataset/compiled/grammar/conjugations.json', { eager: true, import: 'default' })))[0] as GrammarConjugationIndex;
    const inflections = points.filter(p => p.kind === 'inflection');

    it('has a form choice card', () => {
        expect(inflections.length).toBeGreaterThanOrEqual(40);
        const without = inflections.filter(point => {
            const form = conjugations[point.id]?.form;
            if (!form) return true;
            const examples = [...point.examples, ...(mined[`grammar/mined/${point.id}.json`] ?? [])];
            return !examples.some(e => formChoiceOf(e, form, LIMITS) !== null);
        }).map(p => p.id);
        expect(without).toEqual([]);
    });

    it('never offers the answer, or one option twice', () => {
        for (const point of inflections) {
            const form = conjugations[point.id]?.form;
            if (!form) continue;
            for (const e of [...point.examples, ...(mined[`grammar/mined/${point.id}.json`] ?? [])]) {
                const choice = formChoiceOf(e, form, LIMITS);
                if (!choice) continue;
                const all = [choice.answer.text, ...choice.distractors.map(d => d.text)];
                expect(new Set(all).size, `${point.id} ${e.jp}`).toBe(all.length);
            }
        }
    });
});
