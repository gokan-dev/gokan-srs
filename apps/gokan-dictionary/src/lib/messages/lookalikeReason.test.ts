import { describe, expect, it } from 'vitest';
import { japanese, lookalikeLinkedText } from './lookalikeReason';

describe('lookalikeLinkedText', () => {
    it('marks each Japanese run lang="ja" and keeps the plain ones as text', () => {
        expect(lookalikeLinkedText([japanese('志'), { text: ' for ' }, japanese('思'), { text: ' · close' }]))
            .toEqual([{ text: '志', lang: 'ja' }, ' for ', { text: '思', lang: 'ja' }, ' · close']);
    });

    it('says nothing for a line with no runs', () => {
        expect(lookalikeLinkedText([])).toEqual([]);
    });
});
