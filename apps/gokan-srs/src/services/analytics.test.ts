import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const event = { name: 'session_started', data: { activity: 'vocab' } } as const;

let script: EventTarget | null;
let win: { umami?: { track: (name: string, data: Record<string, string>) => void } };

/** The module watches the tag when it is first evaluated, so each test imports it afresh. */
async function loadAnalytics() {
    vi.resetModules();
    return import('./analytics');
}

beforeEach(() => {
    script = new EventTarget();
    win = {};
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', { querySelector: () => script });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('trackEvent', () => {
    it('queues an event sent before the Umami script loads, and sends it once on load', async () => {
        const { trackEvent } = await loadAnalytics();
        trackEvent(event);
        const track = vi.fn();
        win.umami = { track };
        expect(track).not.toHaveBeenCalled();
        script?.dispatchEvent(new Event('load'));
        expect(track).toHaveBeenCalledExactlyOnceWith('session_started', { activity: 'vocab' });
        script?.dispatchEvent(new Event('load'));
        expect(track).toHaveBeenCalledOnce();
    });

    it('sends at once when the tracker is already there', async () => {
        const track = vi.fn();
        win.umami = { track };
        const { trackEvent } = await loadAnalytics();
        trackEvent(event);
        expect(track).toHaveBeenCalledExactlyOnceWith('session_started', { activity: 'vocab' });
    });

    it('sends at once after the script has loaded', async () => {
        const { trackEvent } = await loadAnalytics();
        const track = vi.fn();
        win.umami = { track };
        script?.dispatchEvent(new Event('load'));
        trackEvent(event);
        expect(track).toHaveBeenCalledOnce();
    });

    it('drops the queue when the script fails to load', async () => {
        const { trackEvent } = await loadAnalytics();
        trackEvent(event);
        script?.dispatchEvent(new Event('error'));
        const track = vi.fn();
        win.umami = { track };
        script?.dispatchEvent(new Event('load'));
        expect(track).not.toHaveBeenCalled();
    });

    it('queues nothing on a page without the tag', async () => {
        script = null;
        const { trackEvent } = await loadAnalytics();
        expect(() => {
            trackEvent(event);
        }).not.toThrow();
        const track = vi.fn();
        win.umami = { track };
        trackEvent(event);
        expect(track).toHaveBeenCalledExactlyOnceWith('session_started', { activity: 'vocab' });
    });
});

describe('answerEvents (the first-day path, issue #279)', () => {
    const vocabCard = { kind: 'reading', host: { kind: 'vocab', vocabId: 'v1', quizType: 'reading', quizMode: 'base' } } as const;
    const drillCard = { kind: 'conjugation', host: { kind: 'grammar', grammarId: 'n5-046' } } as const;

    it("reports a learner's first answer, and their first card of a kind with the help it took", async () => {
        const { answerEvents } = await loadAnalytics();
        const { events, counts } = answerEvents(vocabCard, [1], {});
        expect(events).toEqual([
            { name: 'first_answer', data: { activity: 'vocab' } },
            { name: 'exercise_answered', data: { kind: 'reading', card: 'first', help: 'hint' } },
        ]);
        expect(counts).toEqual({ vocab: 1, reading: 1 });
    });

    it('reports the next few cards of a kind to compare with, then stops', async () => {
        const { answerEvents, TRACKED_CARDS_PER_KIND } = await loadAnalytics();
        let counts = {};
        const sent: unknown[] = [];
        for (let i = 0; i < TRACKED_CARDS_PER_KIND + 3; i++) {
            const result = answerEvents(drillCard, [2], counts);
            sent.push(...result.events);
            counts = result.counts;
        }
        const answered = sent.filter(e => (e as { name: string }).name === 'exercise_answered');
        expect(answered).toHaveLength(TRACKED_CARDS_PER_KIND);
        expect(answered[1]).toEqual({ name: 'exercise_answered', data: { kind: 'conjugation', card: 'next', help: 'reveal' } });
    });

    it("never reads a seasoned learner's card, or a contrast drill's, as a first", async () => {
        const { answerEvents, seasonedCounts } = await loadAnalytics();
        expect(answerEvents(vocabCard, [], seasonedCounts()).events).toEqual([]);
        expect(answerEvents({ ...drillCard, mode: 'drill' }, [], {}).events).toEqual([]);
    });
});
