import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SolvedPairs } from './GrammarIntroCard';

describe('the intro card\'s solved pairs (issue 279)', () => {
    it('sets each form\'s reading over its kanji as furigana', () => {
        const html = renderToStaticMarkup(<SolvedPairs pairs={[{ lemma: '飲む', lemmaReading: 'のむ', target: '飲まない', targetReading: 'のまない' }]} />);
        expect(html.match(/<ruby/g)?.length).toBe(2);
        expect(html).toMatch(/<ruby[^>]*>飲<rt[^>]*>の<\/rt><\/ruby>/);
    });
});
