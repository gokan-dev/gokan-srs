import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FREQUENCY_TIERS, KANJI_ORDERS } from '@gokan/dataset-schema';
import { dictionaryPaths, kanjiOrderLinks, welcomeListLinks } from '../apps/gokan-srs/src/utils/dictionaryLinks.utils';
import { localeUrls } from '../apps/gokan-dictionary/src/lib/urls';

// Every link from the app into the dictionary is a path the dictionary builds: the app's own
// builder (utils/dictionaryLinks.utils.ts) cannot import the dictionary's, so this holds the two
// together, and a renamed or removed route fails here rather than as a dead link on the home page.
// The app's index.html carries a hand-written fallback for crawlers that run no JavaScript, with
// links into the dictionary's list pages (the pages that pass the home page's weight on to every
// entry). Static HTML cannot call the dictionary's URL builders, so a renamed route would leave a
// dead link there unnoticed: each one must be a path the dictionary builds today.
const INDEX_HTML = fileURLToPath(new URL('../apps/gokan-srs/index.html', import.meta.url));

const urls = localeUrls('en');
const LIST_PAGES = new Set([
    urls.homePath(),
    urls.vocabIndexPath(),
    ...[1, 2, 3, 4, 5].map(level => urls.vocabJlptPath(level)),
    urls.vocabCommonPath(),
    ...FREQUENCY_TIERS.map(top => urls.vocabFrequencyPath(top)),
    urls.kanjiIndexPath(),
    ...[1, 2, 3, 4, 5].map(level => urls.kanjiJlptPath(level)),
    urls.kanjiOrdersPath(),
    ...KANJI_ORDERS.map(order => urls.kanjiOrderPath(order.id)),
    urls.grammarIndexPath(),
    ...[1, 2, 3, 4, 5].map(level => urls.grammarJlptPath(level)),
    urls.grammarChaptersIndexPath(),
    urls.grammarFamiliesIndexPath(),
    urls.grammarConjugationsIndexPath(),
]);

describe("the app's links into the dictionary", () => {
    it('links the dictionary home', () => {
        expect(dictionaryPaths.home()).toBe(urls.homePath());
    });

    it.each(welcomeListLinks().map(link => link.href))('the welcome page links %s, a list page the dictionary builds', href => {
        expect(LIST_PAGES).toContain(href);
    });
});

const html = readFileSync(INDEX_HTML, 'utf8');

describe("the app's crawler fallback links into the dictionary", () => {
    const hrefs = [...html.matchAll(/href="(\/dictionary\/[^"]*)"/g)].map(match => match[1]);

    it('has dictionary links', () => {
        expect(hrefs.length).toBeGreaterThan(0);
    });

    it.each(welcomeListLinks().map(link => link.href))('links %s, as the welcome page does', href => {
        expect(hrefs).toContain(href);
    });

    it.each(hrefs)('%s is a list page the dictionary builds', href => {
        expect(LIST_PAGES).toContain(href);
    });

    // Each kanji book is named in the fallback as the welcome page names it (its `searchName`), so a
    // renamed order cannot leave the crawler-facing name behind.
    const anchorText = new Map(
        [...html.matchAll(/<a href="(\/dictionary\/[^"]*)">([^<]*)<\/a>/g)].map(match => [match[1], match[2].replaceAll('&amp;', '&')]),
    );

    it.each(kanjiOrderLinks().map(link => [link.href, link.label]))('names %s "%s", as the welcome page does', (href, label) => {
        expect(anchorText.get(href)).toBe(label);
    });

    // Each most common words list is named by its size, the size the dictionary builds it at, so a
    // changed tier cannot leave the fallback naming a list that is gone.
    it.each(FREQUENCY_TIERS.map(top => [urls.vocabFrequencyPath(top), top]))('names %s by its size, %d', (href, top) => {
        expect(anchorText.get(href)).toMatch(new RegExp(`(^|\\s)${top.toLocaleString('en-US')}$`));
    });
});

// The app's stylesheet loads with the fallback, and its preflight resets every link to the
// surrounding ink with no underline, so the fallback's own <style> has to make its links look
// like links: coloured, and underlined where they sit in running text (the list items).
describe("the app's crawler fallback styles its links", () => {
    const style = /<noscript>\s*<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
    const rules = new Map(
        [...style.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(match => [match[1].trim(), match[2]]),
    );

    it('colours every link', () => {
        expect(rules.get('a')).toMatch(/(^|[;\s])color:/);
    });

    it('underlines a link in a list item', () => {
        expect(rules.get('li a')).toMatch(/text-decoration:\s*underline/);
    });
});
