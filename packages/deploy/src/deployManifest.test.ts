import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it, expect } from 'vitest';
import { DICTIONARY_BASE_PATH } from '@gokan/dataset-schema';
import {
    cacheControlFor,
    renderedPageCacheControl,
    changeDates,
    contentHash,
    datedSitemap,
    deployRefusal,
    deployedManifest,
    diffManifests,
    isSite,
    manifestFromListing,
    objectKey,
    ownPageFile,
    pageContentHash,
    parseManifest,
    planUploads,
    sameFiles,
    serializeManifest,
    servedFiles,
    serverPages,
    SITES,
    sitemapFilesOf,
    sitemapUrlFile,
    type PreviousDeploy,
} from './deployManifest';
import { invalidationFor } from './invalidation';

/** A stored deploy; its content hashes default to its upload hashes (true of every non-page file). */
const stored = (manifest: Record<string, string>, changed: Record<string, string> = {}, content = manifest): PreviousDeploy =>
    ({ source: 'manifest', manifest, content, changed, server: {} });

describe('deployedManifest', () => {
    const built = { 'index.html': 'home', 'vocab/1/index.html': 'word', 'assets/a-1.css': 'css', 'data/search-core.json': 'index' };

    it('is the build, by default', () => {
        expect(deployedManifest(stored({}), built)).toEqual(built);
    });

    it('leaves the pages out when a server serves them, keeping every other file', () => {
        expect(deployedManifest(stored({}), built, { pagesOnServer: true })).toEqual({ 'assets/a-1.css': 'css', 'data/search-core.json': 'index' });
    });

    it('keeps what the previous deploy owned under its old hash, so nothing is deleted or re-uploaded', () => {
        const previous = stored({ 'index.html': 'old-home', 'vocab/2/index.html': 'old-word', 'assets/a-0.css': 'old-css' });
        const deployed = deployedManifest(previous, built, { pagesOnServer: true, keepRemoved: true });
        expect(deployed).toEqual({
            'assets/a-1.css': 'css',
            'data/search-core.json': 'index',
            'index.html': 'old-home',
            'vocab/2/index.html': 'old-word',
            'assets/a-0.css': 'old-css',
        });
        const diff = diffManifests(previous, deployed);
        expect(diff.removed).toEqual([]);
        expect(diff.changed.sort()).toEqual(['assets/a-1.css', 'data/search-core.json']);
    });

    it('lets the next deploy with prunePages prune what was kept', () => {
        const kept = deployedManifest(stored({ 'vocab/2/index.html': 'old-word' }), built, { pagesOnServer: true, keepRemoved: true });
        const options = { pagesOnServer: true, prunePages: true };
        expect(deployRefusal(stored(kept), options)).toBeNull();
        const next = deployedManifest(stored(kept), built, options);
        expect(diffManifests(stored(kept), next).removed).toEqual(['vocab/2/index.html']);
    });
});

describe('deployRefusal', () => {
    // What the bucket holds while CloudFront may still serve the dictionary's pages from it.
    const withPages = stored({ 'index.html': 'home', 'vocab/1/index.html': 'word', 'assets/a-1.css': 'css' });

    it('refuses to leave the pages out with neither flag while the bucket still holds pages', () => {
        expect(deployRefusal(withPages, { pagesOnServer: true })).toMatch(/still holds 2 page\(s\)/);
    });

    it('allows it with keepRemoved, deleting no page', () => {
        expect(deployRefusal(withPages, { pagesOnServer: true, keepRemoved: true })).toBeNull();
    });

    it('allows it with prunePages, pruning every page', () => {
        expect(deployRefusal(withPages, { pagesOnServer: true, prunePages: true })).toBeNull();
        const next = deployedManifest(withPages, { 'assets/a-1.css': 'css', 'index.html': 'home' }, { pagesOnServer: true, prunePages: true });
        expect(diffManifests(withPages, next).removed.sort()).toEqual(['index.html', 'vocab/1/index.html']);
    });

    it('allows it when the previous deploy holds no page, or is not a manifest (which deletes nothing)', () => {
        expect(deployRefusal(stored({ 'assets/a-1.css': 'css' }), { pagesOnServer: true })).toBeNull();
        expect(deployRefusal({ source: 'listing', manifest: { 'index.html': 'home' } }, { pagesOnServer: true })).toBeNull();
        expect(deployRefusal({ source: 'none' }, { pagesOnServer: true })).toBeNull();
    });

    it('never refuses a deploy that uploads its pages', () => {
        expect(deployRefusal(withPages, {})).toBeNull();
    });

    it('refuses prunePages without pagesOnServer, and with keepRemoved', () => {
        expect(deployRefusal(withPages, { prunePages: true })).toMatch(/only applies/);
        expect(deployRefusal(withPages, { pagesOnServer: true, prunePages: true, keepRemoved: true })).toMatch(/contradict/);
    });
});

describe('diffManifests', () => {
    it('uploads only the files whose content hash changed', () => {
        const diff = diffManifests(
            stored({ 'index.html': 'a', 'vocab/1/index.html': 'b', 'vocab/2/index.html': 'c' }),
            { 'index.html': 'a', 'vocab/1/index.html': 'CHANGED', 'vocab/2/index.html': 'c' },
        );
        expect(diff.changed).toEqual(['vocab/1/index.html']);
        expect(diff.removed).toEqual([]);
        expect(diff.unchanged).toBe(2);
    });

    it('uploads files that are new since the last deploy', () => {
        const diff = diffManifests(stored({ 'index.html': 'a' }), { 'index.html': 'a', 'kanji/index.html': 'n' });
        expect(diff.changed).toEqual(['kanji/index.html']);
    });

    it('reports keys that no longer exist so they can be pruned', () => {
        const diff = diffManifests(stored({ 'index.html': 'a', 'vocab/9/index.html': 'x' }), { 'index.html': 'a' });
        expect(diff.removed).toEqual(['vocab/9/index.html']);
        expect(diff.changed).toEqual([]);
    });

    it('uploads everything when nothing is known about the deployed files', () => {
        const diff = diffManifests({ source: 'none' }, { 'index.html': 'a', 'kanji/index.html': 'b' });
        expect(diff.changed).toEqual(['index.html', 'kanji/index.html']);
        expect(diff.removed).toEqual([]);
        expect(diff.unchanged).toBe(0);
    });

    it('never prunes from a bucket listing', () => {
        // gokan-srs deploys to the bucket root, whose listing also holds every dictionary page.
        const listing = { source: 'listing' as const, manifest: { 'index.html': 'a', 'dictionary/index.html': 'd' } };
        const diff = diffManifests(listing, { 'index.html': 'a', 'data/compiled/kanji.json': 'k' });
        expect(diff.changed).toEqual(['data/compiled/kanji.json']);
        expect(diff.removed).toEqual([]);
        expect(diff.unchanged).toBe(1);
    });

    it('uploads nothing when the build is byte-identical', () => {
        const manifest = { 'index.html': 'a', 'vocab/1/index.html': 'b' };
        const diff = diffManifests(stored(manifest), { ...manifest });
        expect(diff.changed).toEqual([]);
        expect(diff.removed).toEqual([]);
        expect(diff.unchanged).toBe(2);
    });

    it('re-uploads every page when the stylesheet hash changes', () => {
        // The regression --size-only would have caused: hashed asset filenames are a fixed
        // length, so a page embedding a new stylesheet name has the same byte length as before.
        const previous = stored({ 'assets/styles-AAAAAAAA.css': 'v1', 'vocab/1/index.html': 'page-v1' });
        const next = { 'assets/styles-BBBBBBBB.css': 'v2', 'vocab/1/index.html': 'page-v2' };
        const diff = diffManifests(previous, next);
        expect(diff.changed).toContain('vocab/1/index.html');
        expect(diff.changed).toContain('assets/styles-BBBBBBBB.css');
        expect(diff.removed).toEqual(['assets/styles-AAAAAAAA.css']);
    });

    it('uploads a dataset file whose edit kept its byte length', () => {
        // The production incident: gokan-srs synced its data with --size-only, so this entry
        // moving from N1 to N5 was never uploaded.
        const before = new TextEncoder().encode('{"id":"1002120","jlptLevel":1}');
        const after = new TextEncoder().encode('{"id":"1002120","jlptLevel":5}');
        expect(after.length).toBe(before.length);
        const file = 'data/compiled/vocab/1002120.json';
        const diff = diffManifests(stored({ [file]: contentHash(before) }), { [file]: contentHash(after) });
        expect(diff.changed).toEqual([file]);
    });
});

describe('contentHash', () => {
    it('is the MD5 hex digest S3 reports as a single-part ETag', () => {
        expect(contentHash(new TextEncoder().encode('hello'))).toBe('5d41402abc4b2a76b9719d911017c592');
    });
});

describe('pageContentHash', () => {
    const page = (stylesheet: string, text: string) => new TextEncoder().encode(
        `<link rel="stylesheet" href="/dictionary/assets/${stylesheet}.css"><script type="module" src="/assets/${stylesheet}.js"></script><p>${text}</p>`,
    );

    it('ignores which hashed assets a page links', () => {
        expect(pageContentHash('vocab/1/index.html', page('app-AAAA', 'word')))
            .toBe(pageContentHash('vocab/1/index.html', page('app-BBBB', 'word')));
    });

    it('changes with what the page says', () => {
        expect(pageContentHash('vocab/1/index.html', page('app-AAAA', 'word')))
            .not.toBe(pageContentHash('vocab/1/index.html', page('app-AAAA', 'other')));
    });

    it('is the plain content hash for any file that is not a page', () => {
        const bytes = new TextEncoder().encode('"/assets/x.css"');
        expect(pageContentHash('data/search.json', bytes)).toBe(contentHash(bytes));
    });
});

describe('parseManifest', () => {
    it('reads back what a deploy stores', () => {
        const manifest = { hashes: { 'index.html': 'a' }, content: { 'index.html': 'c' }, changed: { 'index.html': '2026-10-12' }, server: { 'vocab/1/index.html': 'p' } };
        expect(parseManifest(JSON.parse(serializeManifest(manifest)))).toEqual(manifest);
    });

    it('reads a manifest from before server pages were kept with none, so every server page counts as changed', () => {
        expect(parseManifest({ hashes: { 'index.html': 'a' }, content: {}, changed: {} }))
            .toEqual({ hashes: { 'index.html': 'a' }, content: {}, changed: {}, server: {} });
    });

    it('reads a manifest from before change dates as hashes with nothing to date by', () => {
        expect(parseManifest({ 'index.html': 'a' })).toEqual({ hashes: { 'index.html': 'a' }, content: {}, changed: {}, server: {} });
    });

    it('reads a manifest from before content hashes with nothing to date by', () => {
        expect(parseManifest({ hashes: { 'index.html': 'a' }, changed: { 'index.html': '2026-10-12' } }))
            .toEqual({ hashes: { 'index.html': 'a' }, content: {}, changed: {}, server: {} });
    });

    it('rejects anything else', () => {
        expect(parseManifest(null)).toBeNull();
        expect(parseManifest(['index.html'])).toBeNull();
        expect(parseManifest({ 'index.html': 1 })).toBeNull();
        expect(parseManifest({ hashes: { 'index.html': 'a' } })).toBeNull();
        expect(parseManifest({ hashes: { 'index.html': 'a' }, changed: { 'index.html': 1 } })).toBeNull();
        expect(parseManifest({ hashes: { 'index.html': 'a' }, content: [], changed: {} })).toBeNull();
        expect(parseManifest({ hashes: { 'index.html': 'a' }, content: {}, changed: {}, server: { 'a/index.html': 1 } })).toBeNull();
    });
});

describe('serverPages and servedFiles', () => {
    const built = { 'vocab/1/index.html': 'p', 'assets/app-1.css': 'c', 'data/search-core.json': 's' };

    it('takes the pages only when the server renders them', () => {
        expect(serverPages(built, { pagesOnServer: true })).toEqual({ 'vocab/1/index.html': 'p' });
        expect(serverPages(built, {})).toEqual({});
    });

    it('puts the server\'s pages over a page the bucket still holds for a rollback', () => {
        expect(servedFiles({ 'vocab/1/index.html': 'old', 'assets/app-1.css': 'c' }, { 'vocab/1/index.html': 'new' }))
            .toEqual({ 'vocab/1/index.html': 'new', 'assets/app-1.css': 'c' });
    });

    it('leaves out a page only the bucket keeps once the server renders the pages, so its removal is cleared', () => {
        // Kept with the bytes the server renders: nothing changed on the page until it was removed.
        const bucket = { 'vocab/1/index.html': 'p1', 'vocab/2/index.html': 'p2', 'assets/app-1.css': 'c' };
        const before = servedFiles(bucket, { 'vocab/1/index.html': 'p1', 'vocab/2/index.html': 'p2' });
        const after = servedFiles(bucket, { 'vocab/1/index.html': 'p1' });
        expect(after).toEqual({ 'vocab/1/index.html': 'p1', 'assets/app-1.css': 'c' });
        expect(invalidationFor('dictionary', before, after).paths).toEqual(['/dictionary/vocab/2/']);
    });

    it('is the bucket\'s files when no page is the server\'s', () => {
        expect(servedFiles({ 'index.html': 'a' }, {})).toEqual({ 'index.html': 'a' });
    });

    it('compares two manifests by their files and hashes', () => {
        expect(sameFiles({ a: '1', b: '2' }, { b: '2', a: '1' })).toBe(true);
        expect(sameFiles({ a: '1' }, { a: '2' })).toBe(false);
        expect(sameFiles({ a: '1' }, { a: '1', b: '2' })).toBe(false);
    });
});

describe('changeDates', () => {
    const TODAY = '2026-10-17';

    it('carries the date forward while the hash is unchanged and dates today when it differs', () => {
        const previous = stored(
            { 'vocab/1/index.html': 'a', 'vocab/2/index.html': 'b' },
            { 'vocab/1/index.html': '2026-10-12', 'vocab/2/index.html': '2026-10-12' },
        );
        expect(changeDates(previous, { 'vocab/1/index.html': 'a', 'vocab/2/index.html': 'CHANGED', 'vocab/3/index.html': 'n' }, TODAY))
            .toEqual({ 'vocab/1/index.html': '2026-10-12', 'vocab/2/index.html': TODAY, 'vocab/3/index.html': TODAY });
    });

    it('keeps a page\'s date when only the hashed assets it links changed', () => {
        const before = new TextEncoder().encode('<link rel="stylesheet" href="/dictionary/assets/app-AAAA.css"><p>word</p>');
        const after = new TextEncoder().encode('<link rel="stylesheet" href="/dictionary/assets/app-BBBB.css"><p>word</p>');
        const file = 'vocab/1/index.html';
        const previous = stored({ [file]: contentHash(before) }, { [file]: '2026-10-12' }, { [file]: pageContentHash(file, before) });
        expect(contentHash(after)).not.toBe(contentHash(before));
        expect(changeDates(previous, { [file]: pageContentHash(file, after) }, TODAY)).toEqual({ [file]: '2026-10-12' });
    });

    it('dates everything today when nothing was dated before', () => {
        const next = { 'index.html': 'a' };
        expect(changeDates(stored({ 'index.html': 'a' }), next, TODAY)).toEqual({ 'index.html': TODAY });
        expect(changeDates({ source: 'listing', manifest: { 'index.html': 'a' } }, next, TODAY)).toEqual({ 'index.html': TODAY });
        expect(changeDates({ source: 'none' }, next, TODAY)).toEqual({ 'index.html': TODAY });
    });
});

describe('sitemapUrlFile', () => {
    const files = new Set(['index.html', 'vocab/1/index.html', 'kanji/学/index.html', 'robots.txt']);

    it('serves a dictionary directory URL from its index.html, decoded', () => {
        expect(sitemapUrlFile('dictionary', 'https://gokan-srs.com/dictionary/', files)).toBe('index.html');
        expect(sitemapUrlFile('dictionary', 'https://gokan-srs.com/dictionary/vocab/1/', files)).toBe('vocab/1/index.html');
        expect(sitemapUrlFile('dictionary', 'https://staging.gokan-srs.com/dictionary/kanji/%E5%AD%A6/', files)).toBe('kanji/学/index.html');
    });

    it('serves an app route with no file of its own from the SPA shell', () => {
        expect(sitemapUrlFile('srs', 'https://gokan-srs.com/settings', files)).toBe('index.html');
    });

    it('dates the app\'s public pages by their own files, and fails loudly without them', () => {
        const withPages = new Set([...files, 'home.html', 'about.html']);
        expect(sitemapUrlFile('srs', 'https://gokan-srs.com/', withPages)).toBe('home.html');
        expect(sitemapUrlFile('srs', 'https://gokan-srs.com/about', withPages)).toBe('about.html');
        expect(() => sitemapUrlFile('srs', 'https://gokan-srs.com/about', files)).toThrow(/about\.html/);
    });

    it('fails loudly on a dictionary URL the build has no page for', () => {
        expect(() => sitemapUrlFile('dictionary', 'https://gokan-srs.com/dictionary/vocab/9/', files)).toThrow(/no file/);
        expect(() => sitemapUrlFile('dictionary', 'https://gokan-srs.com/about', files)).toThrow(/outside/);
    });
});

describe('datedSitemap', () => {
    const built = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://gokan-srs.com/dictionary/</loc></url>
  <url><loc>https://gokan-srs.com/dictionary/vocab/1/</loc></url>
</urlset>
`;
    const hashes = { 'index.html': 'h', 'vocab/1/index.html': 'v', 'sitemap.xml': 's' };
    const deployedDates = { 'index.html': '2026-10-12', 'vocab/1/index.html': '2026-10-12', 'sitemap.xml': '2026-10-12' };
    const previous = stored(hashes, deployedDates);

    it('dates each URL by the day its page last changed', () => {
        const next = { ...hashes, 'vocab/1/index.html': 'CHANGED' };
        expect(datedSitemap('dictionary', built, changeDates(previous, next, '2026-10-17'))).toContain(
            '<url><loc>https://gokan-srs.com/dictionary/</loc><lastmod>2026-10-12</lastmod></url>\n'
            + '  <url><loc>https://gokan-srs.com/dictionary/vocab/1/</loc><lastmod>2026-10-17</lastmod></url>',
        );
    });

    it('writes the same sitemap when no content changed', () => {
        const before = datedSitemap('dictionary', built, deployedDates);
        const after = datedSitemap('dictionary', built, changeDates(previous, { ...hashes }, '2026-10-17'));
        expect(after).toBe(before);
        expect(after).not.toContain('2026-10-17');
    });

    it("dates gokan-srs's own sitemap, which is static and carries no dates", () => {
        const xml = fs.readFileSync(path.join(import.meta.dirname, '../../../apps/gokan-srs/public/sitemap.xml'), 'utf-8');
        const dated = datedSitemap('srs', xml, { 'index.html': '2026-10-12', 'home.html': '2026-10-17', 'about.html': '2026-10-17' });
        expect(dated.match(/<lastmod>2026-10-17<\/lastmod>/g)).toHaveLength(xml.match(/<loc>/g)?.length ?? -1);
    });

    it('refuses a built sitemap that already carries dates', () => {
        expect(() => datedSitemap('srs', '<url><loc>https://gokan-srs.com/</loc><lastmod>2026-03-10</lastmod></url>', { 'index.html': 'x' }))
            .toThrow(/lastmod/);
    });

    it('dates an index entry by the day the sitemap it lists last changed', () => {
        const index = `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>https://gokan-srs.com/dictionary/sitemap-en.xml</loc></sitemap>
  <sitemap><loc>https://gokan-srs.com/dictionary/sitemap-zh-hans.xml</loc></sitemap>
</sitemapindex>`;
        expect(datedSitemap('dictionary', index, { 'sitemap-en.xml': '2026-10-12', 'sitemap-zh-hans.xml': '2026-11-11' })).toContain(
            '<sitemap><loc>https://gokan-srs.com/dictionary/sitemap-en.xml</loc><lastmod>2026-10-12</lastmod></sitemap>\n'
            + '  <sitemap><loc>https://gokan-srs.com/dictionary/sitemap-zh-hans.xml</loc><lastmod>2026-11-11</lastmod></sitemap>',
        );
    });
});

describe('sitemapFilesOf', () => {
    it('is every sitemap at the build root, the index last, as it is dated from the others', () => {
        const files = ['sitemap.xml', 'sitemap-zh-hans.xml', 'index.html', 'sitemap-en.xml', 'vocab/sitemap.xml', 'data/search-core.json'];
        expect(sitemapFilesOf(files)).toEqual(['sitemap-en.xml', 'sitemap-zh-hans.xml', 'sitemap.xml']);
        expect(sitemapFilesOf(['index.html', 'sitemap.xml'])).toEqual(['sitemap.xml']);
        expect(sitemapFilesOf(['index.html'])).toEqual([]);
    });
});

describe('manifestFromListing', () => {
    it('maps keys under the prefix to their unquoted ETags', () => {
        const listing = [
            ['dictionary/index.html', '"5d41402abc4b2a76b9719d911017c592"'],
            ['index.html', '"7d793037a0760186574b0282f2f435e7"'],
        ];
        expect(manifestFromListing(listing, 'dictionary')).toEqual({ 'index.html': '5d41402abc4b2a76b9719d911017c592' });
    });

    it('keeps every key for the bucket root', () => {
        const listing = [['dictionary/index.html', '"5d41402abc4b2a76b9719d911017c592"']];
        expect(manifestFromListing(listing, '')).toEqual({ 'dictionary/index.html': '5d41402abc4b2a76b9719d911017c592' });
    });

    it('leaves out multipart ETags, which are not content hashes', () => {
        expect(manifestFromListing([['big.json', '"5d41402abc4b2a76b9719d911017c592-3"']], '')).toEqual({});
    });

    it('treats an empty bucket (the CLI prints null) as nothing deployed', () => {
        expect(manifestFromListing(null, '')).toEqual({});
    });
});

describe('cacheControlFor', () => {
    it('lets page HTML always revalidate', () => {
        expect(cacheControlFor('dictionary', 'vocab/1/index.html')).toBe('public, max-age=0, must-revalidate');
        expect(cacheControlFor('srs', 'index.html')).toBe('public, max-age=0, must-revalidate');
    });

    it('marks content-hashed assets immutable', () => {
        expect(cacheControlFor('dictionary', 'assets/styles-CPjhgttk.css')).toBe('public, max-age=31536000, immutable');
        expect(cacheControlFor('srs', 'assets/index-B2x9kQ1a.js')).toBe('public, max-age=31536000, immutable');
    });

    it('never marks a file that keeps its name across releases immutable', () => {
        expect(cacheControlFor('dictionary', 'data/search-core.json')).toBe('public, max-age=3600');
        expect(cacheControlFor('dictionary', 'data/search-full.json')).toBe('public, max-age=3600');
        expect(cacheControlFor('dictionary', 'sitemap.xml')).toBe('public, max-age=3600');
        expect(cacheControlFor('dictionary', 'favicon.svg')).toBe('public, max-age=3600');
        expect(cacheControlFor('srs', 'data/compiled/vocab/1002120.json')).toBe('public, max-age=3600');
        expect(cacheControlFor('srs', 'manifest.json')).toBe('public, max-age=3600');
        // The published dataset: names kept across releases, never immutable, not even an
        // "assets/"-looking path.
        expect(cacheControlFor('data', 'vocab/1002120.json')).toBe('public, max-age=3600');
        expect(cacheControlFor('data', 'text/en/vocab/1002120.json')).toBe('public, max-age=3600');
        expect(cacheControlFor('data', 'assets/x.json')).toBe('public, max-age=3600');
    });
});

describe('planUploads', () => {
    it('makes one batch per header and uploads HTML last', () => {
        const batches = planUploads('dictionary', ['index.html', 'vocab/1/index.html', 'assets/app.css', 'sitemap.xml']);
        expect(batches).toEqual([
            { cacheControl: 'public, max-age=31536000, immutable', files: ['assets/app.css'] },
            { cacheControl: 'public, max-age=3600', files: ['sitemap.xml'] },
            { cacheControl: 'public, max-age=0, must-revalidate', files: ['index.html', 'vocab/1/index.html'] },
        ]);
    });
});

describe('sites', () => {
    it('recognises only the configured sites', () => {
        expect(isSite('srs')).toBe(true);
        expect(isSite('dictionary')).toBe(true);
        expect(isSite('toString')).toBe(false);
    });

    it("uploads the dictionary under the path gokan-srs links it at", () => {
        expect(`/${SITES.dictionary.prefix}`).toBe(DICTIONARY_BASE_PATH);
    });

    it('builds keys with and without a prefix', () => {
        expect(objectKey('dictionary', 'index.html')).toBe('dictionary/index.html');
        expect(objectKey('', 'index.html')).toBe('index.html');
    });
});

describe('renderedPageCacheControl', () => {
    it('revalidates in the browser, as a deployed page does, and keeps a page a year at the edge', () => {
        expect(renderedPageCacheControl(200)).toBe('public, max-age=0, must-revalidate, s-maxage=31536000');
        expect(renderedPageCacheControl(200).startsWith(cacheControlFor('dictionary', 'vocab/1/index.html'))).toBe(true);
    });

    it('keeps a 404 five minutes at the edge and never caches an error', () => {
        expect(renderedPageCacheControl(404)).toBe('public, max-age=0, must-revalidate, s-maxage=300');
        expect(renderedPageCacheControl(500)).toBe('no-store');
        expect(renderedPageCacheControl(503)).toBe('no-store');
    });
});

describe('ownPageFile', () => {
    it('names the app\'s public pages\' own files, with or without a trailing slash', () => {
        expect(ownPageFile('srs', '/')).toBe('home.html');
        expect(ownPageFile('srs', '/about')).toBe('about.html');
        expect(ownPageFile('srs', '/about/')).toBe('about.html');
    });

    it('leaves every other route to the fallback, and a site with no pages alone', () => {
        expect(ownPageFile('srs', '/settings')).toBeNull();
        expect(ownPageFile('srs', '/about/x')).toBeNull();
        expect(ownPageFile('dictionary', '/')).toBeNull();
    });
});

// The routing function is CloudFront's copy of SITES.srs.pages: run here as CloudFront runs it,
// so a page added to one and not the other (a file never served, or served and never dated) fails.
describe('the app\'s routing function (terraform/modules/spa-fallback)', () => {
    const terraform = fs.readFileSync(path.resolve(import.meta.dirname, '../../../apps/gokan-srs/terraform/modules/spa-fallback/main.tf'), 'utf8');
    const code = /code = <<-EOT\n([\s\S]*?)\n\s*EOT/.exec(terraform)?.[1] ?? '';
    const routed = (uri: string): unknown => vm.runInNewContext(`${code}\nhandler({ request: { uri: ${JSON.stringify(uri)} } }).uri`);

    it('sends each public page to its own file, with or without a trailing slash', () => {
        const pages = Object.entries(SITES.srs.pages ?? {});
        expect(pages.length).toBeGreaterThan(0);
        for (const [pathname, file] of pages) {
            expect(routed(pathname), pathname).toBe(`/${file}`);
            if (pathname !== '/') expect(routed(`${pathname}/`), `${pathname}/`).toBe(`/${file}`);
        }
    });

    it('sends every other route to the shell, and a file to itself', () => {
        expect(routed('/settings')).toBe(`/${SITES.srs.fallback}`);
        expect(routed('/vocab/1589350')).toBe(`/${SITES.srs.fallback}`);
        expect(routed('/about/x')).toBe(`/${SITES.srs.fallback}`);
        expect(routed('/assets/app-1.js')).toBe('/assets/app-1.js');
        expect(routed('/home.html')).toBe('/home.html');
    });
});
