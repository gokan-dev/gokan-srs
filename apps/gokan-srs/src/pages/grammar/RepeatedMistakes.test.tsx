import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { grammarMistakeRecord } from '../../test/fixtures';
import { RepeatedMistakes } from './RepeatedMistakes';

describe('RepeatedMistakes (issue 359)', () => {
    it('lists a cause named twice, with what was typed for what, and nothing once', () => {
        const records = [
            grammarMistakeRecord({ date: Date.UTC(2026, 11, 12) }),
            grammarMistakeRecord({ date: Date.UTC(2026, 11, 19), answer: '読めない', expected: '読まない' }),
            grammarMistakeRecord({ date: Date.UTC(2026, 11, 20), cause: 'sound:つ:た:ない', answer: 'まったない', expected: '待たない' }),
        ];
        const html = renderToStaticMarkup(<RepeatedMistakes grammarId="n5-906" records={records} />);
        expect(html).toContain('Mistakes that repeat');
        expect(html).toContain('The potential form where the <span class="whitespace-nowrap"><span class="font-gothic" lang="ja">ない</span>-form</span> was asked');
        expect(html).toContain('>読めない</span> for <span lang="ja" class="font-gothic text-base text-primary">読まない</span>');
        expect(html).toContain('2 times');
        // Named once: a slip, not shown.
        expect(html).not.toContain('まったない');
    });

    it('draws nothing until a cause repeats, nor a cause this build cannot read', () => {
        expect(renderToStaticMarkup(<RepeatedMistakes grammarId="n5-906" records={[grammarMistakeRecord()]} />)).toBe('');
        const unknown = [grammarMistakeRecord({ cause: 'later:x', date: 1 }), grammarMistakeRecord({ cause: 'later:x', date: 2 })];
        expect(renderToStaticMarkup(<RepeatedMistakes grammarId="n5-906" records={unknown} />)).toBe('');
    });
});
