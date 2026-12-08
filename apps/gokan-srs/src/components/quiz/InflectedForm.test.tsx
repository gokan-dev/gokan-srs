import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InflectedForm } from './InflectedForm';

/** The class of a rendered form's underlined ending. */
function endingClassOf(written: string, ending: string): string {
    const html = renderToStaticMarkup(<InflectedForm written={written} ending={ending} />);
    return /<span data-ending="[^"]*" class="([^"]*)"/.exec(html)?.[1] ?? '';
}

describe('InflectedForm', () => {
    it('keeps a five-kana ending on one line', () => {
        expect(endingClassOf('来させられる', 'させられる')).toContain('whitespace-nowrap');
    });

    it('lets a seven-kana ending wrap rather than run past a phone column', () => {
        expect(endingClassOf('思いませんでした', 'いませんでした')).not.toContain('whitespace-nowrap');
        expect(endingClassOf('しませんでした', 'しませんでした')).not.toContain('whitespace-nowrap');
    });
});
