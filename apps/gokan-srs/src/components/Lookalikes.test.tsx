import type { KanjiLookalike, VocabLookalike } from '@gokan/dataset-schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { ProgressWithMetadata } from '../services/sync/types';
import { kanji, userProgress, vocabProgress, vocabulary } from '../test/fixtures';
import { KanjiLookalikes, WordLookalikes } from './Lookalikes';

let progress: ProgressWithMetadata | null = null;

vi.mock('../context/useQuiz', () => ({
    useQuiz: () => ({ state: { progress, settings: null, session: null, grammarSession: null }, actions: {} }),
}));

function kanjiEntry(character: string, overrides: Partial<KanjiLookalike> = {}): KanjiLookalike {
    return { character, look: 0.7, mixup: 0.5, route: 'visual', ...overrides };
}

function wordEntry(id: string, w: string, overrides: Partial<VocabLookalike> = {}): VocabLookalike {
    return { id, w, r: 'いし', look: 0.7, mixup: 0.5, route: 'reading', kanji: ['志', w.charAt(1)], homophone: true, f: 100, ...overrides };
}

const render = (node: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>);

/** The look-alikes' order as rendered: the glyphs of the section's kanji tiles. */
const tileGlyphs = (html: string) => [...html.matchAll(/<a [^>]*href="\/kanji\/([^"]+)"/g)].map(match => decodeURIComponent(match[1]));

describe('KanjiLookalikes', () => {
    it('renders nothing, not even its heading, for a kanji with no look-alikes', () => {
        progress = userProgress();
        expect(render(<KanjiLookalikes kanji={kanji({ character: '辞' })} />)).toBe('');
    });

    it('shows the first three in the data\'s order, linked to their pages, and the rest behind Show N more', () => {
        progress = userProgress();
        const lookalikes = ['権', '険', '験', '栓', '倹', '梗', '鹸', '剣'].map(c => kanjiEntry(c));
        const html = render(<KanjiLookalikes kanji={kanji({ character: '検', lookalikes })} />);
        expect(html).toContain('Do not confuse with');
        expect(tileGlyphs(html)).toEqual(['権', '険', '験']);
        expect(html).toContain('>8</span>');
        expect(html).toContain('Show 5 more');
    });

    it('shows a short list whole, with no count and no Show more', () => {
        progress = userProgress();
        const html = render(<KanjiLookalikes kanji={kanji({ character: '検', lookalikes: [kanjiEntry('権'), kanjiEntry('険')] })} />);
        expect(tileGlyphs(html)).toEqual(['権', '険']);
        expect(html).not.toContain('more</button>');
        expect(html).not.toContain('tabular-nums');
    });

    it('captions a look-alike the learner knows as Known', () => {
        progress = userProgress({ kanjiKnowledge: { method: 'kklc', step: 1, kanjiSet: new Set(['権']) } });
        const html = render(<KanjiLookalikes kanji={kanji({ character: '検', lookalikes: [kanjiEntry('権'), kanjiEntry('険')] })} />);
        expect(html.match(/>Known</g)).toHaveLength(1);
        expect(html).toContain('Similar shape');
    });
});

describe('WordLookalikes', () => {
    it('renders nothing for a word with no look-alikes', () => {
        progress = userProgress();
        expect(render(<WordLookalikes vocab={vocabulary()} />)).toBe('');
    });

    it('links each row to its word, says why, and marks only a word the learner studies', () => {
        progress = userProgress({ learningQueue: [vocabProgress({ vocabId: '1156610', introductionAt: new Date(0) })] });
        const vocab = vocabulary({ id: '1156560', lookalikes: [wordEntry('1156610', '意思'), wordEntry('1156620', '遺志', { kanji: ['意', '遺'] })] });
        const html = render(<WordLookalikes vocab={vocab} />);
        expect([...html.matchAll(/href="\/vocab\/(\d+)"/g)].map(match => match[1])).toEqual(['1156610', '1156620']);
        const text = html.replace(/<[^>]+>/g, '');
        expect(text).toContain('思 instead of 志 · same sound いし');
        expect(text).toContain('遺 instead of 意');
        expect(html.match(/Learning|Mastered/g)).toHaveLength(1);
        expect(html).not.toContain('Learn<');
    });
});
