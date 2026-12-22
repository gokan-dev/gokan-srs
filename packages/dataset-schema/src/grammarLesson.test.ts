import { describe, expect, it } from 'vitest';
import { grammarHeading, plainFormationLines, targetRanges, wordsSplitAt } from './grammarLesson';

describe('grammarHeading', () => {
    it('heads a named point with its name, the pattern under it', () => {
        expect(grammarHeading({ title: 'Potential form: Verb える／られる', name: 'Potential form' }))
            .toEqual({ title: 'Potential form', pattern: 'Verb える／られる' });
    });

    it('heads any other point with its pattern alone', () => {
        expect(grammarHeading({ title: '～かどうか' })).toEqual({ title: '～かどうか' });
    });

    it('keeps the title whole when it does not start with the name', () => {
        expect(grammarHeading({ title: 'Verb ます', name: 'Polite form' })).toEqual({ title: 'Verb ます' });
    });
});

describe('plainFormationLines', () => {
    it('gives one line per way to form it', () => {
        expect(plainFormationLines('Verb (casual form) + かどうか, い-Adjective + かどうか, Noun + かどうか'))
            .toEqual(['Verb (casual form) + かどうか', 'い-Adjective + かどうか', 'Noun + かどうか']);
    });

    it('splits on a slash between two ways too', () => {
        expect(plainFormationLines('Noun + は + いかがですか / (Verb て-form + は) いかがですか'))
            .toEqual(['Noun + は + いかがですか', '(Verb て-form + は) いかがですか']);
    });

    it('never splits inside parentheses', () => {
        expect(plainFormationLines('Verb (volitional form) + にも + (reason/potential negative, etc.)'))
            .toEqual(['Verb (volitional form) + にも + (reason/potential negative, etc.)']);
    });

    it('keeps a single way as one line', () => {
        expect(plainFormationLines('Noun + をよそに')).toEqual(['Noun + をよそに']);
    });
});

describe('targetRanges', () => {
    it('finds every place the target occurs', () => {
        expect(targetRanges('行こうと行くまいと', 'うと')).toEqual([{ start: 2, length: 2 }]);
        expect(targetRanges('雨が降ろうと降るまいと、行く。', 'と')).toEqual([{ start: 5, length: 1 }, { start: 10, length: 1 }]);
    });

    it('finds nothing for an empty target', () => {
        expect(targetRanges('書いてください。', '')).toEqual([]);
    });
});

describe('wordsSplitAt', () => {
    it('cuts a word where the highlight starts, the first piece keeping its link and its own reading', () => {
        const words = [
            { surface: '書いてください', vocabId: '1343950', reading: 'かいてください', baseForm: '書く' },
            { surface: '。', vocabId: null },
        ];
        expect(wordsSplitAt(words, targetRanges('書いてください。', 'てください'))).toEqual([
            { surface: '書い', vocabId: '1343950', reading: 'かい', baseForm: '書く' },
            { surface: 'てください', vocabId: null },
            { surface: '。', vocabId: null },
        ]);
    });

    it('cuts a word the highlight ends inside, and leaves the words it does not cut alone', () => {
        const words = [
            { surface: '見ていた', vocabId: '1259290', reading: 'みていた', baseForm: '見る' },
            { surface: 'だけ', vocabId: null },
        ];
        expect(wordsSplitAt(words, [{ start: 1, length: 2 }])).toEqual([
            { surface: '見', vocabId: '1259290', reading: 'み', baseForm: '見る' },
            { surface: 'てい', vocabId: null },
            { surface: 'た', vocabId: null },
            { surface: 'だけ', vocabId: null },
        ]);
    });

    it('drops a reading it cannot cut', () => {
        const words = [{ surface: '来てもらいたい', vocabId: '1547720', reading: 'くる' }];
        expect(wordsSplitAt(words, [{ start: 1, length: 6 }])[0]).toEqual({ surface: '来', vocabId: '1547720' });
    });
});
