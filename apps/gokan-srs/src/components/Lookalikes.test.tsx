// @vitest-environment happy-dom
import type { KanjiLookalike, Vocabulary, VocabLookalike } from '@gokan/dataset-schema';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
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

/** The other words' files, as a client render loads them. */
let words: Vocabulary[] = [];
vi.mock('../services/vocabulary.service', () => ({
    VocabularyService: {
        loadVocabs: (ids: readonly string[]) => Promise.resolve(words.filter(word => ids.includes(word.id))),
        loadKanji: () => Promise.resolve(null),
    },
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
        expect(html).not.toContain('Not known');
    });

    it('holds a line for each meaning while the kanji files load', () => {
        progress = userProgress();
        const html = render(<KanjiLookalikes kanji={kanji({ character: '検', lookalikes: [kanjiEntry('権'), kanjiEntry('険')] })} />);
        expect(html.match(/data-skeleton/g)).toHaveLength(2);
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

    it('names each word in the list style: its spelling as a headword, its reading beside it before and after its file loads', async () => {
        progress = userProgress();
        const ishi = vocabulary({
            id: '1156610',
            writtenForm: { kanji: '意思', alternatives: [], containedKanji: ['意', '思'] },
            reading: { primary: 'いし', alternatives: [] },
            senses: [{ pos: ['n'], misc: { rawTags: [] }, glosses: ['intention', 'purpose'], related: { compounds: [] } }],
        });
        words = [ishi];
        const vocab = vocabulary({ id: '1156560', lookalikes: [wordEntry('1156610', '意思')] });
        const before = render(<WordLookalikes vocab={vocab} />);
        expect(before).toMatch(/<span lang="ja" class="jp-headword[^"]*">意思<\/span>/);
        expect(before).toMatch(/<span lang="ja" class="font-gothic[^"]*">いし<\/span>/);

        const container = document.createElement('div');
        const root = createRoot(container);
        await act(async () => {
            root.render(<MemoryRouter><WordLookalikes vocab={vocab} /></MemoryRouter>);
            await Promise.resolve();
        });
        expect(container.querySelector('[data-lookalikes] .jp-headword')?.textContent).toBe('意思');
        const second = container.querySelector('[data-lookalikes] .jp-headword + span');
        expect(second?.textContent).toBe('いし');
        expect(second?.className.split(' ')).toContain('font-gothic');
        expect(container.textContent).toContain('intention, purpose');
        act(() => root.unmount());
    });
});
