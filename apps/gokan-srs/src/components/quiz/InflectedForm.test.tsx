import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InflectedForm } from './InflectedForm';

/** The runs of a rendered form's underlined ending, each with its class. */
function endingRunsOf(written: string, ending: string): { cls: string; text: string }[] {
    const html = renderToStaticMarkup(<InflectedForm written={written} ending={ending} />);
    const inner = /<span data-ending="[^"]*" class="[^"]*">(.*?)<\/span><\/span>$/.exec(html)?.[1] ?? '';
    return Array.from(`${inner}</span>`.matchAll(/<span class="([^"]*)">([^<]*)<\/span>/g), (m) => ({ cls: m[1] ?? '', text: m[2] ?? '' }));
}

describe('InflectedForm', () => {
    it('keeps a five-kana ending on one line, as one run', () => {
        expect(endingRunsOf('来させられる', 'させられる')).toEqual([{ cls: 'whitespace-nowrap', text: 'させられる' }]);
    });

    it('renders a seven-kana ending as two unbreakable halves inside one underlined span', () => {
        expect(endingRunsOf('思いませんでした', 'いませんでした')).toEqual([
            { cls: 'whitespace-nowrap', text: 'いませ' },
            { cls: 'whitespace-nowrap', text: 'んでした' },
        ]);
        expect(endingRunsOf('しませんでした', 'しませんでした')).toEqual([
            { cls: 'whitespace-nowrap', text: 'しませ' },
            { cls: 'whitespace-nowrap', text: 'んでした' },
        ]);
        const html = renderToStaticMarkup(<InflectedForm written="思いませんでした" ending="いませんでした" />);
        expect(html.match(/data-ending/g)).toHaveLength(1);
    });
});
