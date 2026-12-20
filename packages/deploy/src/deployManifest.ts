// Pure logic behind the content-addressed deploy (see scripts/deploy-s3.ts), used for every site
// in the bucket: gokan-srs at the root, gokan-dictionary under dictionary/, and the published
// dataset under dataset/ (issue #203).
//
// Why this exists: `aws s3 sync`'s default comparison uploads a file when the local mtime is
// newer than the S3 object's, and CI rebuilds from a fresh checkout every run, so every one of
// the dictionary's ~38k generated pages looked new on every deploy (~20 minutes each time).
//
// `--size-only` is NOT the fix, and this is the trap worth remembering. It skips any file whose
// byte length did not change, and both sites are full of edits that keep the length:
//  - asset filenames are content-hashed to a fixed length, so a CSS-only change produces page
//    HTML of identical length, and every page would keep pointing at a deleted stylesheet;
//  - a dataset edit often swaps one character for another. gokan-srs's data files were deployed
//    with `--size-only`, and a vocab entry whose `"jlptLevel":1` became `5` stayed N1 in
//    production. Comparing content hashes catches both by construction.

import crypto from 'node:crypto';

import { isPublishedDatasetFile } from './publishedDataset';

export type Site = 'srs' | 'dictionary' | 'data';

export interface SiteConfig {
    /** Built output, relative to the repository root. */
    dist: string;
    /** Key prefix in the bucket, without slashes; '' for the bucket root. */
    prefix: string;
    /**
     * The file served for a URL with no file of its own (the SPA shell), or null when every URL
     * is its own file. Decides which file's date a sitemap URL carries (`datedSitemap`).
     */
    fallback: string | null;
    /**
     * Routes that have a file of their own instead of the fallback, by pathname: the app's public
     * pages, written by its build with their own description and <h1> (issue #351). The CloudFront
     * function on the app's default behavior (terraform/modules/spa-fallback) sends each of these
     * paths to its file, and every other path with no extension to the fallback.
     */
    pages?: Readonly<Record<string, string>>;
    /** Which files under `dist` are deployed, when not all of them are. */
    include?: (file: string) => boolean;
}

export const SITES: Record<Site, SiteConfig> = {
    srs: { dist: 'apps/gokan-srs/dist', prefix: '', fallback: 'index.html', pages: { '/': 'home.html', '/about': 'about.html' } },
    dictionary: { dist: 'apps/gokan-dictionary/dist', prefix: 'dictionary', fallback: null },
    // The compiled dataset as it is, straight from the submodule checkout (no copy, no build):
    // core files plus the text of the languages the apps read (publishedDataset.ts). Its own
    // prefix, so no key is ever owned by two sites' manifests.
    data: { dist: 'apps/gokan-srs/dataset/compiled', prefix: 'dataset', fallback: null, include: isPublishedDatasetFile },
};

export function isSite(value: string): value is Site {
    return Object.hasOwn(SITES, value);
}

/** The S3 key of a dist-relative file under a site's prefix. */
export function objectKey(prefix: string, file: string): string {
    return prefix ? `${prefix}/${file}` : file;
}

/** Map of dist-relative path (POSIX separators, no leading slash) to a content hash. */
export type BuildManifest = Record<string, string>;

/**
 * MD5, because it is what S3 reports as the ETag of an object uploaded in one part: a deploy
 * with no stored manifest can then compare against the bucket listing (`manifestFromListing`).
 */
export function contentHash(content: Uint8Array): string {
    return crypto.createHash('md5').update(content).digest('hex');
}

/** A quoted value naming a file under assets/: Vite's output, content-hashed in its name. */
const HASHED_ASSET_REFERENCE = /"[^"\s]*\/assets\/[^"\s]*"/g;

/**
 * What a file says, as opposed to its bytes (`contentHash`): for a page, its HTML with every
 * reference to a hashed asset blanked out. Every dictionary page links the hashed stylesheet
 * and scripts, so by bytes a one-line style edit is a change to all ~40k pages; by this hash a
 * page changes when its text or markup does. The sitemap's `<lastmod>` is dated from it
 * (`changeDates`); uploads still compare bytes, since the new asset names must reach the bucket.
 */
export function pageContentHash(file: string, content: Uint8Array): string {
    if (!file.endsWith('.html')) return contentHash(content);
    const html = new TextDecoder().decode(content).replaceAll(HASHED_ASSET_REFERENCE, '""');
    return contentHash(new TextEncoder().encode(html));
}

/**
 * Map of dist-relative path to the UTC day (YYYY-MM-DD) its page content (`pageContentHash`)
 * last changed: the sitemap's `<lastmod>`. Kept in the stored manifest, never in the build, which must stay
 * byte-reproducible.
 */
export type ChangeDates = Record<string, string>;

/**
 * What a deploy stores beside the site: every file's hash (what is uploaded), its page content
 * hash (what is dated), the day that content last changed, and the byte hash of each page its
 * server renders instead (`server`: the dictionary's pages on request, never uploaded), which is
 * what tells the next deploy which cached pages to clear (`invalidationFor`).
 */
export interface StoredManifest {
    hashes: BuildManifest;
    content: BuildManifest;
    changed: ChangeDates;
    server: BuildManifest;
}

/**
 * Every file a visitor of the site can get, by its byte hash. When the server renders the pages
 * (`server` has any), they are its pages only: a page the bucket keeps for a rollback is not what
 * a visitor gets, and counting it would hide a page removed from the build (still in the bucket,
 * so it would look unchanged and its cached 200 would never be cleared). Otherwise the bucket's.
 */
export function servedFiles(hashes: BuildManifest, server: BuildManifest): BuildManifest {
    if (Object.keys(server).length === 0) return { ...hashes };
    const files = Object.fromEntries(Object.entries(hashes).filter(([file]) => !file.endsWith('.html')));
    return { ...files, ...server };
}

/** The pages the server renders, by byte hash: none unless they are its (`pagesOnServer`). */
export function serverPages(built: BuildManifest, { pagesOnServer = false }: DeployedOptions): BuildManifest {
    return pagesOnServer ? Object.fromEntries(Object.entries(built).filter(([file]) => file.endsWith('.html'))) : {};
}

/** Two manifests with the same files under the same hashes. */
export function sameFiles(a: BuildManifest, b: BuildManifest): boolean {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(file => b[file] === a[file]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringRecord(value: unknown): Record<string, string> | null {
    if (!isRecord(value)) return null;
    const out: Record<string, string> = {};
    for (const [key, entry] of Object.entries(value)) {
        if (typeof entry !== 'string') return null;
        out[key] = entry;
    }
    return out;
}

/**
 * Narrows a manifest read back from S3; anything malformed counts as no manifest. A manifest
 * from before change dates were kept is a bare map of hashes, and one from before content
 * hashes were kept has no `content`: either reads with nothing to date by, so its files are
 * dated by the deploy reading it. One from before `server` was kept reads with no server pages:
 * every page the server renders then counts as changed, which clears them (the safe direction).
 */
export function parseManifest(raw: unknown): StoredManifest | null {
    if (isRecord(raw) && 'hashes' in raw) {
        const hashes = stringRecord(raw.hashes);
        const changed = stringRecord(raw.changed);
        const server = 'server' in raw ? stringRecord(raw.server) : {};
        if (!hashes || !changed || !server) return null;
        if (!('content' in raw)) return { hashes, content: {}, changed: {}, server };
        const content = stringRecord(raw.content);
        return content ? { hashes, content, changed, server } : null;
    }
    const hashes = stringRecord(raw);
    return hashes ? { hashes, content: {}, changed: {}, server: {} } : null;
}

export function serializeManifest(manifest: StoredManifest): string {
    return JSON.stringify(manifest);
}

/**
 * Rebuilds what is deployed from a `list-objects-v2 --query "Contents[].[Key,ETag]"` listing,
 * for a deploy that has no stored manifest (the first one for a site, or after the manifest was
 * lost). A multipart upload's ETag is not an MD5 (it contains a '-'), so those files are left
 * out and get re-uploaded, which is the safe direction.
 */
export function manifestFromListing(listing: unknown, prefix: string): BuildManifest {
    const manifest: BuildManifest = {};
    if (!Array.isArray(listing)) return manifest;
    const keyPrefix = prefix ? `${prefix}/` : '';
    for (const entry of listing) {
        if (!Array.isArray(entry)) continue;
        const pair: unknown[] = entry;
        const [key, etag] = pair;
        if (typeof key !== 'string' || typeof etag !== 'string' || !key.startsWith(keyPrefix)) continue;
        const hash = etag.replaceAll('"', '');
        if (!/^[0-9a-f]{32}$/.test(hash)) continue;
        manifest[key.slice(keyPrefix.length)] = hash;
    }
    return manifest;
}

/**
 * What is currently deployed. Only a stored manifest may drive deletions: it lists exactly the
 * files this site uploaded. A bucket listing of the root also contains every other site's keys
 * (gokan-srs's root listing includes all of dictionary/), so pruning from it would delete them.
 */
export type PreviousDeploy =
    | { source: 'manifest'; manifest: BuildManifest; content: BuildManifest; changed: ChangeDates; server: BuildManifest }
    | { source: 'listing'; manifest: BuildManifest }
    | { source: 'none' };

export interface ManifestDiff {
    /** Files to upload: new, or whose content changed. */
    changed: string[];
    /** Keys present in the previous deploy but no longer built, to delete. */
    removed: string[];
    unchanged: number;
}

export interface DeployedOptions {
    /**
     * The site's pages (`*.html`) are served by its server, not from the bucket (the dictionary
     * rendering on request, #209): they are built and dated (the sitemap's `<lastmod>` comes from
     * their content hashes) but never uploaded.
     */
    pagesOnServer?: boolean;
    /**
     * Keys the previous manifest listed and this build no longer has stay in the bucket, and in
     * the manifest, so a later deploy prunes them: what a rollback is served from, kept while it
     * may be needed (#209, the week after the dictionary's cutover).
     */
    keepRemoved?: boolean;
    /**
     * With `pagesOnServer`, the pages the previous deploy uploaded may be deleted: given only once
     * CloudFront routes the dictionary's pages to its server and the rollback week is over.
     * Without it (or `keepRemoved`), `deployRefusal` refuses the deploy (#209).
     */
    prunePages?: boolean;
}

/**
 * Why this deploy must not run, or null. Leaving the pages out of the bucket (`pagesOnServer`)
 * deletes every page the previous manifest lists, and the deploy cannot see where CloudFront
 * sends a page: while it still asks the bucket, that is every dictionary page answering 404. So
 * the deletion is never implied: it needs `prunePages`, or `keepRemoved` keeps them (#209).
 */
export function deployRefusal(previous: PreviousDeploy, { pagesOnServer = false, keepRemoved = false, prunePages = false }: DeployedOptions): string | null {
    if (prunePages && !pagesOnServer) return '--prune-pages only applies with --pages-on-server.';
    if (prunePages && keepRemoved) return '--prune-pages and --keep-removed contradict each other: prune the pages, or keep them.';
    if (!pagesOnServer || keepRemoved || prunePages || previous.source !== 'manifest') return null;
    const pages = Object.keys(previous.manifest).filter(file => file.endsWith('.html')).length;
    if (pages === 0) return null;
    return `the bucket still holds ${pages} page(s) the previous deploy uploaded, and --pages-on-server would delete them. `
        + 'Give --keep-removed while CloudFront may still serve them (before the cutover, the rollback week), '
        + 'or --prune-pages once it routes every page to the server.';
}

/**
 * What the bucket holds after this deploy, by key and hash: the built files it uploads (all of
 * them, or only the files that are not pages), plus, with `keepRemoved`, whatever the previous
 * manifest listed that is no longer built, under its previous hash (unchanged, so not uploaded).
 */
export function deployedManifest(previous: PreviousDeploy, next: BuildManifest, { pagesOnServer = false, keepRemoved = false }: DeployedOptions = {}): BuildManifest {
    const deployed: BuildManifest = pagesOnServer
        ? Object.fromEntries(Object.entries(next).filter(([file]) => !file.endsWith('.html')))
        : { ...next };
    if (keepRemoved && previous.source === 'manifest') {
        for (const [file, hash] of Object.entries(previous.manifest)) deployed[file] ??= hash;
    }
    return deployed;
}

export function diffManifests(previous: PreviousDeploy, next: BuildManifest): ManifestDiff {
    // Nothing known about what is deployed: upload everything rather than risk a partial deploy.
    if (previous.source === 'none') {
        return { changed: Object.keys(next), removed: [], unchanged: 0 };
    }

    const changed: string[] = [];
    let unchanged = 0;
    for (const [file, hash] of Object.entries(next)) {
        if (previous.manifest[file] === hash) unchanged++;
        else changed.push(file);
    }

    const removed = previous.source === 'manifest'
        ? Object.keys(previous.manifest).filter(file => !(file in next))
        : [];

    return { changed, removed, unchanged };
}

/**
 * The day each file last changed, from `content`, its page content hashes (`pageContentHash`):
 * carried forward from the previous deploy while that hash is the same, `today` when it differs
 * or was never dated (a first deploy, a deploy from a bucket listing, a manifest from before
 * dates were kept). Google trusts `<lastmod>` only while it stays accurate, so it is the day the
 * content changed: never the build's, and not the day an asset it links was renamed.
 */
export function changeDates(previous: PreviousDeploy, content: BuildManifest, today: string): ChangeDates {
    const dates: ChangeDates = {};
    for (const [file, hash] of Object.entries(content)) {
        const carried = previous.source === 'manifest' && previous.content[file] === hash
            ? previous.changed[file]
            : undefined;
        dates[file] = carried ?? today;
    }
    return dates;
}

/**
 * Where each site's sitemap is built, dist-relative: a sitemap, or an index of the sitemaps beside
 * it (the dictionary's, one per locale: sitemap-en.xml). Built with no `<lastmod>`: the deploy dates
 * every one (`sitemapFilesOf`).
 */
export const SITEMAP_FILE = 'sitemap.xml';

/**
 * The built sitemaps to date, in the order to date them: every sitemap*.xml at the build's root,
 * SITEMAP_FILE last, since an index's `<lastmod>` for a sitemap it lists is the day that dated
 * sitemap last changed.
 */
export function sitemapFilesOf(files: readonly string[]): string[] {
    const sitemaps = files.filter(file => /^sitemap(-[a-z0-9-]+)?\.xml$/.test(file));
    return [...sitemaps.filter(file => file !== SITEMAP_FILE).sort(), ...sitemaps.filter(file => file === SITEMAP_FILE)];
}

/**
 * The file a site serves a route from when it has one of its own (`SiteConfig.pages`), from the
 * request's decoded pathname, with or without the trailing slash a visitor may type; null for
 * every other path.
 */
export function ownPageFile(site: Site, pathname: string): string | null {
    const { pages } = SITES[site];
    if (pages === undefined) return null;
    const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    return Object.hasOwn(pages, path) ? pages[path] : null;
}

/**
 * The dist file a sitemap URL is served from: a page the site maps to its own file is that file
 * (gokan-srs's /about is about.html), a directory URL is its index.html, and a URL with no file of
 * its own is the site's fallback (the SPA shell). A URL that
 * resolves to nothing throws: a sitemap listing a page the build does not have is a build bug.
 */
export function sitemapUrlFile(site: Site, loc: string, files: ReadonlySet<string>): string {
    const { prefix, fallback } = SITES[site];
    const base = prefix ? `/${prefix}/` : '/';
    const pathname = decodeURIComponent(new URL(loc).pathname);
    if (pathname !== base.slice(0, -1) && !pathname.startsWith(base)) {
        throw new Error(`[deploy] sitemap URL ${loc} is outside ${base}`);
    }
    const relative = pathname.slice(base.length);
    const page = ownPageFile(site, pathname);
    if (page !== null) {
        if (files.has(page)) return page;
        throw new Error(`[deploy] sitemap URL ${loc} is served from ${page}, which the build does not have`);
    }
    const file = relative === '' || relative.endsWith('/') ? `${relative}index.html` : relative;
    if (files.has(file)) return file;
    if (fallback !== null && files.has(fallback)) return fallback;
    throw new Error(`[deploy] sitemap URL ${loc} has no file in the build (${file})`);
}

/**
 * The built sitemap with each URL's `<lastmod>`: the day the file it is served from last changed.
 * A deploy with no content change therefore writes the same bytes, and the sitemap is not
 * re-uploaded. A built sitemap that already carries a `<lastmod>` throws: a date written by
 * hand or by the build is exactly the untrustworthy one this replaces.
 */
export function datedSitemap(site: Site, xml: string, changed: ChangeDates): string {
    if (xml.includes('<lastmod>')) throw new Error('[deploy] the built sitemap already carries <lastmod>');
    const files = new Set(Object.keys(changed));
    return xml.replaceAll(/<loc>([^<]*)<\/loc>/g, (match, loc: string) => {
        const date = changed[sitemapUrlFile(site, loc, files)];
        return `${match}<lastmod>${date}</lastmod>`;
    });
}

const REVALIDATE = 'public, max-age=0, must-revalidate';
const ONE_HOUR = 'public, max-age=3600';
const IMMUTABLE = 'public, max-age=31536000, immutable';

/**
 * Cache-control for a dist-relative path. HTML always revalidates: it is the only thing that
 * knows which hashed asset filenames are current. Only content-hashed files are immutable.
 */
export function cacheControlFor(site: Site, file: string): string {
    if (file.endsWith('.html')) return REVALIDATE;
    switch (site) {
        case 'srs':
            // assets/ is Vite's hashed bundle. data/compiled/ keeps its file names across dataset
            // releases: the app adds the dataset version to every request (datasetUrl in
            // services/http.ts), so a new dataset is a new URL for the browser. The hour covers
            // the one gap the version cannot: CloudFront's cache key ignores the query string, so
            // a request for the new version made before the invalidation lands gets the old file.
            return file.startsWith('assets/') ? IMMUTABLE : ONE_HOUR;
        case 'dictionary':
            // assets/ is Vite's hashed bundle (stylesheets, scripts, the web font). Everything else
            // keeps its name across releases (the search index under data/, the sitemap, the
            // favicon). Matched by what it is not, never by a list of names: a renamed or new
            // unhashed file would otherwise be immutable for a year, as the split search index was.
            return file.startsWith('assets/') ? IMMUTABLE : ONE_HOUR;
        case 'data':
            // Dataset files keep their names across dataset releases; readers add the dataset
            // version to every request, and the hour covers the same gap as data/compiled/ above
            // (CloudFront's cache key ignores the query string until the invalidation lands).
            return ONE_HOUR;
    }
}

/**
 * Cache-control for a dictionary page the server renders on request, by its status. The browser
 * revalidates it as it does a deployed page (REVALIDATE); CloudFront keeps it a year (`s-maxage`),
 * since a page changes only with a deploy, and a deploy that changes it clears it (`invalidationFor`). A 404 stays
 * five minutes at the edge, so a page published later is not hidden for long; an error is held at
 * most a second at the edge (the managed cache policy's minimum), then a failed dataset read is
 * retried.
 */
export function renderedPageCacheControl(status: number): string {
    if (status === 200) return `${REVALIDATE}, s-maxage=31536000`;
    if (status === 404) return `${REVALIDATE}, s-maxage=300`;
    return 'no-store';
}

export interface UploadBatch {
    cacheControl: string;
    files: string[];
}

/**
 * The changed files grouped into one upload per cache-control header, HTML last. A page names
 * the hashed assets (and, in gokan-srs, the dataset version) it needs, so uploading it before
 * them would serve a page whose assets are not there yet.
 */
export function planUploads(site: Site, files: string[]): UploadBatch[] {
    const groups = new Map<string, string[]>();
    for (const file of files) {
        const header = cacheControlFor(site, file);
        const group = groups.get(header);
        if (group) group.push(file);
        else groups.set(header, [file]);
    }
    return [...groups]
        .map(([cacheControl, group]) => ({ cacheControl, files: group }))
        .sort((a, b) => Number(a.cacheControl === REVALIDATE) - Number(b.cacheControl === REVALIDATE));
}
