import { describe, expect, it } from 'vitest';
import type { ConjugationForm, GrammarConjugationIndex, GrammarExample, GrammarExampleWord, GrammarPoint } from '@gokan/dataset-schema';
import { CONSTANTS } from '../../commons/constants';
import { publishedFiles } from '../../test/datasetFiles';
import { grammarExample } from '../../test/fixtures';
import { formChoiceOf, formOf, formOptionNote } from './formChoice';
import type { FormChoice } from './formChoice';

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

    it('gives the name alone when the word\'s meaning is not known', () => {
        expect(formOptionNote({ text: '話せる', key: 'potential', tail: 'plain' }, 'verb', names, null)).toBe('Potential form');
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
