import { describe, expect, it } from 'vitest';
import { hubFirstSteps, hubPrimaryActivity, hubSummary } from './hub.utils';

const none = { review: 0, new: 0, retries: 0 };
/** A brand-new learner: no word yet, grammar shut. */
const fresh = { learned: 0, threshold: 20, grammarOpen: false, grammarUnstarted: false };
/** The moment the first words open grammar: no point introduced yet. */
const opened = { learned: 20, threshold: 20, grammarOpen: true, grammarUnstarted: true };
/** Short of the words, grammar shut. */
const shut = { learned: 5, threshold: 20, grammarOpen: false, grammarUnstarted: false };
/** No word yet, but a point under way (learned from its page, or synced): grammar is open. */
const pointFirst = { learned: 0, threshold: 20, grammarOpen: true, grammarUnstarted: false };

describe('hubPrimaryActivity', () => {
    it('picks vocabulary first when it has any work', () => {
        expect(hubPrimaryActivity({ ...none, review: 3 }, { ...none, review: 9 })).toBe('vocab');
        expect(hubPrimaryActivity({ ...none, new: 1 }, none)).toBe('vocab');
        expect(hubPrimaryActivity({ ...none, retries: 1 }, none)).toBe('vocab');
    });

    it('picks grammar when only grammar has work', () => {
        expect(hubPrimaryActivity(none, { ...none, new: 2 })).toBe('grammar');
    });

    it('picks nothing when there is no work anywhere', () => {
        expect(hubPrimaryActivity(none, none)).toBeNull();
    });

    it('picks vocabulary, the only first step, while grammar is shut', () => {
        expect(hubPrimaryActivity(none, none, shut)).toBe('vocab');
        expect(hubPrimaryActivity(none, { ...none, review: 2 }, shut)).toBe('vocab');
        expect(hubPrimaryActivity(none, none, fresh)).toBe('vocab');
    });

    it('picks grammar once it opens with its first point waiting, when vocabulary has nothing', () => {
        expect(hubPrimaryActivity(none, none, opened)).toBe('grammar');
        expect(hubPrimaryActivity({ ...none, new: 3 }, none, opened)).toBe('vocab');
    });
});

describe('hubSummary', () => {
    const now = Date.UTC(2026, 3, 19, 12);

    it('counts the reviews due', () => {
        expect(hubSummary(43, [], now)).toBe('43 reviews due');
        expect(hubSummary(1, [], now)).toBe('1 review due');
    });

    it('names the earliest next review once caught up', () => {
        const soon = new Date(now + 135 * 60_000);
        const later = new Date(now + 5 * 3_600_000);
        expect(hubSummary(0, [later, null, soon], now)).toBe('All caught up. Next review in 2 h 15 min.');
        expect(hubSummary(0, [null], now)).toBe('All caught up.');
    });

    it('says what comes next instead of "All caught up" for a learner with no word yet', () => {
        expect(hubSummary(0, [null], now, fresh, 'vocab')).toBe('Grammar opens at 20 words.');
        expect(hubSummary(0, [null], now, shut, 'vocab')).toBe('All caught up.');
    });

    it('never says grammar is closed to a learner with no word but a point under way', () => {
        expect(hubSummary(0, [null], now, pointFirst, 'vocab')).toBe('All caught up.');
    });

    it('never repeats the Vocabulary card\'s headline for a learner with no word yet', () => {
        const headline = hubFirstSteps(fresh).vocab;
        expect(headline).not.toBeNull();
        expect(hubSummary(0, [null], now, fresh, 'vocab').replace(/\.$/, '')).not.toBe(headline);
    });

    it('names grammar\'s first point only when Grammar is the primary button', () => {
        expect(hubSummary(0, [null], now, opened, 'grammar')).toBe('Grammar is open. Its first point is ready.');
        expect(hubSummary(0, [null], now, opened, 'vocab')).toBe('All caught up.');
    });
});

describe('hubFirstSteps', () => {
    it('names what a card waits on when its preview counts nothing (issue 279)', () => {
        expect(hubFirstSteps(fresh)).toEqual({ vocab: 'Start with your first words', grammar: null });
        expect(hubFirstSteps(opened)).toEqual({ vocab: null, grammar: 'First point ready' });
        expect(hubFirstSteps(shut)).toEqual({ vocab: null, grammar: null });
    });
});
