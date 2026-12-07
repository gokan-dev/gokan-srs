import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { KanjiIndexPageProps } from '../lib/pageProps';
import { kanjiLevelAnchor, localeUrls } from '../lib/urls';
import { kanji } from '../test/fixtures';
import Localized from '../test/Localized.svelte';
import KanjiIndexPage from './KanjiIndexPage.svelte';

const urls = localeUrls('en');

const props: KanjiIndexPageProps = { groups: [{ level: 5, kanji: [kanji({ character: '日' })] }, { level: null, kanji: [kanji({ character: '鬱' })] }] };

/** The page's markup, without Svelte's hydration comments. */
const html = () => render(Localized<KanjiIndexPageProps>, { props: { locale: 'en', page: KanjiIndexPage, props } }).body.replace(/<!--.*?-->/g, '');

describe('KanjiIndexPage', () => {
    // Two rows of N5 to N1 one under the other: the tiles lead to each level's list, the jump row to
    // this page's glyphs, so the jump row says what it is (DESIGN_SYSTEM section 1, #294 review).
    it('leads the jump row to its own glyph sections, apart from the level tiles that link the lists', () => {
        const body = html();
        expect(body).toContain(`<a class="tile" href="${urls.kanjiJlptPath(5)}">`);
        const jump = /<nav class="level-nav level-nav--grid" aria-label="Levels">(.*?)<\/nav>/.exec(body)?.[1] ?? '';
        expect(jump).toMatch(/^<span class="meta">Jump to:<\/span>/);
        expect(Array.from(jump.matchAll(/href="([^"]*)"/g), match => match[1])).toEqual([`#${kanjiLevelAnchor(5)}`, '#outside-jlpt']);
    });
});
