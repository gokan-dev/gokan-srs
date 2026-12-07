import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { GrammarExampleRow } from '../lib/grammarLevels';
import type { GrammarJlptPageProps } from '../lib/pageProps';
import { localeUrls } from '../lib/urls';
import { grammarExample } from '../test/fixtures';
import Localized from '../test/Localized.svelte';
import GrammarJlptPage from './GrammarJlptPage.svelte';

const urls = localeUrls('en');
const row = (id: string, withExample = true): GrammarExampleRow => ({ id, title: `～${id}`, jlptLevel: 3, shortExplanation: `Meaning ${id}.`, ...(withExample ? { example: grammarExample({ en: `Example ${id}.` }) } : {}) });

function props(overrides: Partial<GrammarJlptPageProps> = {}): GrammarJlptPageProps {
    return {
        level: 3,
        groups: [
            { chapter: { id: 'n3-c09', title: 'Conditions', number: 9 }, continued: true, items: [row('a'), row('b')] },
            { chapter: { id: 'n3-c10', title: 'Reasons', number: 10 }, continued: false, items: [row('c', false)] },
            { chapter: null, continued: false, items: [row('d')] },
        ],
        panelAfter: 1,
        total: 109,
        page: 2,
        pageCount: 2,
        first: 61,
        last: 64,
        allLevels: [5, 4, 3, 2, 1],
        ...overrides,
    };
}

/** The page's markup, without Svelte's hydration comments. */
const html = (page: GrammarJlptPageProps) => render(Localized<GrammarJlptPageProps>, { props: { locale: 'en', page: GrammarJlptPage, props: page } }).body.replace(/<!--.*?-->/g, '');
const text = (markup: string) => markup.replace(/<[^>]+>/g, '');

describe('GrammarJlptPage', () => {
    it("heads each chapter with its title, a continued one saying so, and links the chapter's page", () => {
        const body = html(props());
        const headings = Array.from(body.matchAll(/<h2[^>]*>(.*?)<\/h2>/g), match => text(match[1]));
        expect(headings).toEqual(['Conditions continued', 'Reasons', 'Variant forms']);
        expect(body).toContain(`<a href="${urls.grammarChapterPath('n3-c09')}">Chapter 9</a>`);
    });

    it('marks a Japanese chapter title as Japanese, and not the English "continued" beside it', () => {
        const groups = [{ chapter: { id: 'n3-c09', title: '条件', number: 9 }, continued: true, items: [row('a')] }];
        const heading = /<h2[^>]*>.*?<\/h2>/.exec(html(props({ groups, panelAfter: -1 })))?.[0] ?? '';
        expect(heading).toMatch(/<span lang="ja">条件<\/span>/);
        expect(heading).not.toMatch(/<h2[^>]*lang=/);
        expect(heading).toMatch(/<\/span> <span class="meta">continued<\/span><\/h2>$/);
    });

    it("puts a row's example under its link, outside it, its translation after it, and a row without one bare", () => {
        // A point's row opens with its link (the download's import steps are list items too).
        const rows = html(props()).match(/<li><a .*?<\/li>/g) ?? [];
        expect(rows).toHaveLength(4);
        const first = rows[0] ?? '';
        const link = /^<li><a href="([^"]*)">(.*?)<\/a>/.exec(first);
        expect(link?.[1]).toBe(urls.grammarPath('a'));
        expect(link?.[2]).not.toContain('sentence-jp');
        expect(first).toMatch(/<\/a><p class="sentence-jp" lang="ja">.*<\/p><p class="sentence-en">Example a\.<\/p><\/li>$/);
        expect(rows[2]).not.toContain('sentence-jp');
    });

    it('says how to import the download, collapsed under its link', () => {
        const body = html(props());
        const help = /<details class="disclosure download-help">\s*<summary>(.*?)<\/summary>\s*<ol>([\s\S]*?)<\/ol>/.exec(body);
        expect(help?.[1]).toBe('How to import it into Anki');
        expect(help?.[2].match(/<li>/g)).toHaveLength(3);
        // The file names no note type (listDownload.ts), so the steps send the reader to check it.
        expect(help?.[2]).toContain('Check that the note type is Basic.');
        expect(body.indexOf('class="list-download"')).toBeLessThan(body.indexOf('download-help'));
    });

    it('places the app panel after the group it is told to follow, counted under the level placement', () => {
        const body = html(props());
        const panel = body.indexOf('class="app-panel"');
        expect(panel).toBeGreaterThan(body.indexOf('Reasons'));
        expect(panel).toBeLessThan(body.indexOf('Variant forms'));
        expect(body.match(/class="app-panel"/g)).toHaveLength(1);
        expect(body).toContain('data-umami-event-placement="level"');
    });

    it('says which points a later page holds, and links the other levels and the same level\'s vocabulary and kanji', () => {
        const body = html(props());
        expect(text(body)).toContain('Points 61 to 64, in the order they are taught.');
        const otherLevels = /<nav class="level-nav" aria-label="Other grammar levels">(.*?)<\/nav>/.exec(body)?.[1] ?? '';
        expect(Array.from(otherLevels.matchAll(/href="([^"]*)"/g), match => match[1])).toEqual([5, 4, 2, 1].map(level => urls.grammarJlptPath(level)));
        expect(body).toContain(`href="${urls.vocabJlptPath(3)}"`);
        expect(body).toContain(`href="${urls.kanjiJlptPath(3)}"`);
    });
});
