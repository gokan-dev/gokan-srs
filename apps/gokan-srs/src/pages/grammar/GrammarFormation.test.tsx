import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { grammarPoint } from '../../test/fixtures';
import { GrammarFormation } from './GrammarFormation';

const frame = (content: ReactNode) => <section data-frame>{content}</section>;
const render = (point: Parameters<typeof GrammarFormation>[0]['point']) =>
    renderToStaticMarkup(<MemoryRouter><GrammarFormation point={point} frame={frame} /></MemoryRouter>);

const potential = grammarPoint({
    id: 'n4-906',
    kind: 'inflection',
    name: 'Potential form',
    title: 'Potential form: Verb える／られる',
    formation: 'Godan verbs: the template the dataset parses',
    builtOn: { base: 'dictionary' },
    steps: [
        { kind: 'godan', rule: 'Change the last sound from う to え, then add る.', pairs: [{ from: '書く', fromReading: 'かく', to: '書ける', toReading: 'かける' }] },
        { kind: 'ichidan', rule: 'Drop る, then add られる.', pairs: [{ from: '食べる', fromReading: 'たべる', to: '食べられる', toReading: 'たべられる' }] },
    ],
    stepNote: 'Why not 書けられる?',
});

describe('GrammarFormation (issue 361)', () => {
    it('shows a conjugation point\'s steps, each with its label, its rule and its words, then its note', () => {
        const html = render(potential);
        expect(html).toContain('Godan verbs');
        expect(html).toContain('Ichidan verbs');
        expect(html).toContain('then add');
        expect(html).toContain('Why not');
        // Each word with its reading over its kanji, the changed ending underlined.
        expect(html).toMatch(/<ruby[^>]*>書<rt[^>]*>か<\/rt><\/ruby>/);
        expect(html).toMatch(/data-ending[^>]*><span[^>]*>ける<\/span>/);
    });

    it('sets the kana of a step\'s label in a Japanese face', () => {
        const html = render(grammarPoint({
            kind: 'inflection',
            steps: [{ kind: 'i-adjective', rule: 'Drop い, then add くない.', pairs: [] }],
        }));
        expect(html).toMatch(/data-step-label[^>]*><span class="font-gothic" lang="ja">い<\/span>-adjectives<\/p>/);
    });

    it('never shows the formation template', () => {
        expect(render(potential)).not.toContain('template the dataset parses');
        expect(render(grammarPoint({ formation: 'Noun + が + いちばん (template)', plainFormation: 'Noun + が + いちばん' }))).not.toContain('(template)');
    });

    it('shows a construction\'s plain formation one line per way to form it', () => {
        const html = render(grammarPoint({ plainFormation: 'Verb (casual form) + かどうか, Noun + かどうか' }));
        expect(html.match(/<li/g)?.length).toBe(2);
        expect(html).toContain('<span class="font-gothic" lang="ja">かどうか</span>');
    });

    it('draws no frame for a point with nothing to show, so no heading stands over nothing', () => {
        expect(render(grammarPoint())).toBe('');
    });
});
