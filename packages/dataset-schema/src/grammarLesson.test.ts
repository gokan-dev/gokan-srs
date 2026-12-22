import { describe, expect, it } from 'vitest';
import { grammarHeading, plainFormationLines, targetRanges } from './grammarLesson';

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
