import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import KanjiReadingList from './KanjiReadingList.svelte';

/** The list's markup, without Svelte's hydration comments. */
const html = (readings: string[]) => render(KanjiReadingList, { props: { readings } }).body.replace(/<!--.*?-->/g, '');

describe('KanjiReadingList', () => {
    // Unicode forbids a break before a hyphen (UAX #14 LB21), so a 、 followed by -ゆ(き) gives the
    // line no place to break: the <wbr> after each 、 is the list's only break, and does not depend on
    // the font a reader has (check:layout runs with no CJK font, where 行's Kun list fits).
    it('breaks after every 、 with a <wbr>, even before a reading that starts with "-"', () => {
        expect(html(['ゆ(く)', '-ゆ(き)', '-い(き)'])).toBe(
            '<span class="kanji-reading" data-kanji-reading="">ゆ(く)、</span><wbr/>'
            + '<span class="kanji-reading" data-kanji-reading="">-ゆ(き)、</span><wbr/>'
            + '<span class="kanji-reading" data-kanji-reading="">-い(き)</span>',
        );
    });

    it('writes a single reading with no 、 and no break', () => {
        expect(html(['ガク'])).toBe('<span class="kanji-reading" data-kanji-reading="">ガク</span>');
    });
});
