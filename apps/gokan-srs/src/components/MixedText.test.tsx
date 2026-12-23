import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MixedText } from './MixedText';

describe('MixedText', () => {
    it('sets each Japanese run in a Japanese face', () => {
        expect(renderToStaticMarkup(<MixedText text="Before ない, it is" />)).toBe('Before <span class="font-gothic" lang="ja">ない</span>, it is');
    });

    it('keeps a form\'s name on one line when unbroken: its Japanese and the word a hyphen joins to it (issue 359)', () => {
        expect(renderToStaticMarkup(<MixedText text="This asks for the ない-form (" unbroken />))
            .toBe('This asks for the <span class="whitespace-nowrap"><span class="font-gothic" lang="ja">ない</span>-form</span> (');
        // A run with no hyphenated word after it stays on one line alone.
        expect(renderToStaticMarkup(<MixedText text="Before ない, つ" unbroken />))
            .toBe('Before <span class="font-gothic whitespace-nowrap" lang="ja">ない</span>, <span class="font-gothic whitespace-nowrap" lang="ja">つ</span>');
    });

    it('lets a form\'s name wrap when not unbroken', () => {
        expect(renderToStaticMarkup(<MixedText text="the ない-form" />)).toBe('the <span class="font-gothic" lang="ja">ない</span>-form');
        expect(renderToStaticMarkup(<MixedText text="where the causative-passive form was asked" />))
            .toBe('where the causative-passive form was asked');
    });

    it('keeps a form\'s name written in English on one line when unbroken (issue 359)', () => {
        expect(renderToStaticMarkup(<MixedText text="where the causative-passive form was asked" unbroken />))
            .toBe('where the <span class="whitespace-nowrap">causative-passive</span> form was asked');
        // Beside a Japanese run: the joined name stays as it was, a later hyphenated word is kept whole too.
        expect(renderToStaticMarkup(<MixedText text="the ない-form, not the causative-passive" unbroken />))
            .toBe('the <span class="whitespace-nowrap"><span class="font-gothic" lang="ja">ない</span>-form</span>, not the <span class="whitespace-nowrap">causative-passive</span>');
    });
});
