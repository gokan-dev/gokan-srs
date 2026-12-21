import { describe, expect, it } from 'vitest';
import { japanese, lookalikeReasonLine } from './lookalikeReason';

describe('lookalikeReasonLine', () => {
    it('joins the worded parts with a middle dot, keeping each Japanese run marked and joining the plain ones', () => {
        expect(lookalikeReasonLine([{ kind: 'kanji', other: '志', own: '思' }, { kind: 'closeMeaning' }], part => (part.kind === 'kanji' ? [japanese(part.other), ' for ', japanese(part.own)] : ['close'])))
            .toEqual([{ text: '志', lang: 'ja' }, ' for ', { text: '思', lang: 'ja' }, ' · close']);
    });

    it('says nothing for a reason with no parts', () => {
        expect(lookalikeReasonLine([], () => ['never'])).toEqual([]);
    });
});
