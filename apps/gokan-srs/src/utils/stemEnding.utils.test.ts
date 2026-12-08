import { describe, expect, it } from 'vitest';
import { ENDING_KEPT_WHOLE, endingRuns, keepsEndingWhole, splitAtEnding, stemChange } from './stemEnding.utils';

describe('stemChange', () => {
    it('keeps the shared stem and tells the endings apart', () => {
        expect(stemChange('書く', '書かない')).toEqual({ stem: '書', lemmaEnding: 'く', formEnding: 'かない' });
        expect(stemChange('食べる', '食べない')).toEqual({ stem: '食べ', lemmaEnding: 'る', formEnding: 'ない' });
        expect(stemChange('高い', '高くないです')).toEqual({ stem: '高', lemmaEnding: 'い', formEnding: 'くないです' });
    });

    it('shows an irregular change as a whole new ending', () => {
        expect(stemChange('する', 'しない')).toEqual({ stem: '', lemmaEnding: 'する', formEnding: 'しない' });
    });
});

describe('splitAtEnding', () => {
    it('gives the stem the reading left once the ending is taken off', () => {
        expect(splitAtEnding('飲まない', 'のまない', 'まない')).toEqual({ stem: '飲', stemReading: 'の', ending: 'まない' });
        expect(splitAtEnding('来ない', 'こない', 'ない')).toEqual({ stem: '来', stemReading: 'こ', ending: 'ない' });
    });

    it('gives no reading when the reading does not end with the ending', () => {
        expect(splitAtEnding('お見えになる', 'おみえになる', '見えになる')).toEqual({ stem: 'お', ending: '見えになる' });
    });
});

describe('keepsEndingWhole', () => {
    it('keeps an ending whole up to the length a phone column fits, by code points', () => {
        expect(ENDING_KEPT_WHOLE).toBe(5);
        expect(keepsEndingWhole('させられる')).toBe(true);
        expect(keepsEndingWhole('じゃなかった')).toBe(false);
        expect(keepsEndingWhole('ませんでした')).toBe(false);
    });
});

describe('endingRuns', () => {
    it('keeps an ending within the limit as one run', () => {
        expect(endingRuns('させられる')).toEqual(['させられる']);
        expect(endingRuns('ない')).toEqual(['ない']);
    });

    it('splits a longer ending at its middle, by code points, the longer half first', () => {
        expect(endingRuns('ませんでした')).toEqual(['ません', 'でした']);
        expect(endingRuns('じゃなかった')).toEqual(['じゃな', 'かった']);
        expect(endingRuns('いませんでした')).toEqual(['いません', 'でした']);
    });
});
