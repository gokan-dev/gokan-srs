import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { localeUrls } from '../apps/gokan-dictionary/src/lib/urls';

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
    urls.kanjiIndexPath(),
    urls.kanjiOrdersPath(),
    urls.grammarIndexPath(),
    urls.grammarChaptersIndexPath(),
    urls.grammarFamiliesIndexPath(),
    urls.grammarConjugationsIndexPath(),
]);

describe("the app's crawler fallback links into the dictionary", () => {
    const hrefs = [...readFileSync(INDEX_HTML, 'utf8').matchAll(/href="(\/dictionary\/[^"]*)"/g)].map(match => match[1]);

    it('has dictionary links', () => {
        expect(hrefs.length).toBeGreaterThan(0);
    });

    it.each(hrefs)('%s is a list page the dictionary builds', href => {
        expect(LIST_PAGES).toContain(href);
    });
});
