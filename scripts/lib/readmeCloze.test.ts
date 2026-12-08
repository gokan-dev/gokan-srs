import { describe, expect, it } from 'vitest';
import { alignCloze } from './readmeCloze';

/** An example as the dataset gives it: its words, which are its grammar pattern's, which its host's. */
const example = (surfaces: string[], patternWordIndices: number[], host?: number[]) => ({
    words: surfaces.map(surface => ({ surface, vocabId: null })),
    patternWordIndices,
    ...(host ? { host: { wordIndices: host, lemma: '', reading: '' } } : {}),
});

describe('alignCloze', () => {
    it('reads each blank between fixed runs', () => {
        expect(alignCloze(example(['何', 'が', '好き', 'です', 'か', '？'], []), [null, 'が', null, 'ですか？'])).toEqual([['何'], ['好き']]);
    });

    it('splits side by side blanks where the grammar pattern starts and ends', () => {
        // ＿は＿＿。 for なにも + a negative: the pattern's なに+も is one blank, the verb the next.
        expect(alignCloze(example(['私', 'は', 'なに', 'も', '食べないです', '。'], [2, 3]), [null, 'は', null, null, '。']))
            .toEqual([['私'], ['なに', 'も'], ['食べないです']]);
    });

    it('keeps a blank of several words whole', () => {
        expect(alignCloze(example(['どこ', 'か', 'で', 'お会いした', 'ことがあると', '思います', '。'], [0, 1]), [null, 'でお会いしたことがあると', null, '。']))
            .toEqual([['どこ', 'か'], ['思います']]);
    });

    it('is null for a sentence the card was not built from', () => {
        expect(alignCloze(example(['私', 'は', '学生', 'です', '。'], []), [null, 'が', null, '。'])).toBeNull();
    });

    it('is null when a fixed run ends inside a word', () => {
        expect(alignCloze(example(['食べました', '。'], []), ['食べ', null, '。'])).toBeNull();
    });
});
