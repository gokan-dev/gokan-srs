import { defineConfig, runnerImport, type Connect, type Plugin } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import checker from 'vite-plugin-checker';
import { datasetVersion as pinnedDatasetVersion } from '@gokan/deploy/dataset-version';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyticsScriptTag } from '@gokan/analytics';
import { publishedDatasetFile } from '@gokan/deploy/published-dataset';
import { APP_PAGES } from '@gokan/deploy/app-pages';
import { CHANGELOG } from './release/changelog';
import { changelogProblems } from './src/utils/changelog.utils';
import type { LiveVersion } from './src/models/release.model';

const isCI = process.env.NODE_ENV === 'production';

// The dataset submodule's pinned commit, appended to every dataset request (datasetUrl in
// src/services/http.ts) so browsers never serve a file cached from an older dataset. Read from
// this repo's tree rather than the submodule, so it works before the submodule is checked out.
const datasetVersion = pinnedDatasetVersion(fileURLToPath(new URL('.', import.meta.url)));

// The dataset as it is published (core files plus text/en/), read by the app from /dataset/. In
// production the data deploy owns that prefix (docs/ARCHITECTURE.md, Dataset Consumption); the
// build never copies it into dist/. The dev and preview servers answer it from the submodule
// checkout, only the files the deploy publishes, so a missing one is a 404 here as it is absent
// there.
const compiledDir = fileURLToPath(new URL('./dataset/compiled/', import.meta.url));
if (!existsSync(compiledDir)) {
    throw new Error(`The gokan-dataset submodule is not checked out at ${compiledDir}. Run: git submodule update --init --recursive`);
}
// Before #211 the dataset was copied into public/data/compiled/ (about 1 GB, ignored by git). Vite
// copies public/ into dist/, so a copy left in a checkout would ship again: the browser checks
// would measure a build the deploy never makes, and a deploy from that tree would upload keys the
// data site owns. Refused rather than skipped, since nothing reads it any more.
const leftoverDatasetCopy = fileURLToPath(new URL('./public/data/compiled/', import.meta.url));
if (existsSync(leftoverDatasetCopy)) {
    throw new Error(`${leftoverDatasetCopy} is a copy of the dataset left from before the app read /dataset/ (#211); vite would ship it in dist/. Delete it: rm -rf apps/gokan-srs/public/data/compiled`);
}
const serveDataset: Connect.NextHandleFunction = (request, response, next) => {
    const file = publishedDatasetFile(decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname));
    if (file === null) return next();
    const full = join(compiledDir, file);
    if (!existsSync(full) || !statSync(full).isFile()) {
        response.statusCode = 404;
        response.end();
        return;
    }
    response.setHeader('Content-Type', 'application/json');
    createReadStream(full).pipe(response);
};
const datasetPlugin: Plugin = {
    name: 'gokan-dataset',
    configureServer: server => { server.middlewares.use(serveDataset); },
    configurePreviewServer: server => { server.middlewares.use(serveDataset); },
};

// The header search's index (src/services/search.service.ts): every word, kanji and grammar
// point, in the row format the dictionary's index uses (@gokan/dataset-schema's searchRows.ts),
// built by the same functions so both apps rank a query the same way. Written from the dataset
// checkout as a module of the build, so it ships content-hashed and loads only with the first
// search: about 1.1 MB gzipped, what index/search.json and its English glosses took before, with
// the kanji and grammar rows in. Read when the module is first imported, not at startup: most dev
// sessions and test runs never search. Its
// writer (scripts/searchEntries.ts) is loaded through Vite: Node alone does not resolve the
// workspace packages' TypeScript imports.
const SEARCH_ENTRIES_ID = 'virtual:gokan-search-entries';
const searchEntriesPlugin: Plugin = {
    name: 'gokan-search-entries',
    resolveId: id => (id === SEARCH_ENTRIES_ID ? `\0${SEARCH_ENTRIES_ID}` : null),
    async load(id) {
        if (id !== `\0${SEARCH_ENTRIES_ID}`) return null;
        const writer = fileURLToPath(new URL('./scripts/searchEntries.ts', import.meta.url));
        const { module } = await runnerImport<typeof import('./scripts/searchEntries')>(writer, { configFile: false, logLevel: 'error' });
        return module.searchEntriesModule(compiledDir);
    },
};

// index/audio.json names the voice clips are read in, and the dataset writes it only once a clip
// is attached (#164). Known here so the app asks for it only when it is there: a missing dataset
// file answers with the SPA shell, not a 404.
const audioIndexShipped = existsSync(fileURLToPath(new URL('./dataset/compiled/index/audio.json', import.meta.url)));

// The app's version is the newest changelog entry's (release/changelog.ts), so every build of a
// tree, a shallow tagless CI checkout included, carries the same one. A list out of order would
// ship the wrong version, so the build refuses it.
const changelogErrors = changelogProblems(CHANGELOG);
if (changelogErrors.length) throw new Error(`release/changelog.ts: ${changelogErrors.join('; ')}`);
const appVersion = CHANGELOG[0].version;

// Unhashed files at the site root, outside the bundle: an open tab polls version.json to learn a
// newer build is live (useUpdateAvailable), and What's new reads changelog.json. Served by the
// dev server too, so both work under `vite`.
const releaseFiles: Record<string, string> = {
    'version.json': JSON.stringify({ version: appVersion, dataset: datasetVersion } satisfies LiveVersion),
    'changelog.json': JSON.stringify(CHANGELOG),
};
const releasePlugin: Plugin = {
    name: 'gokan-release',
    configureServer(server) {
        server.middlewares.use((request, response, next) => {
            const file = request.url?.split('?')[0].slice(1) ?? '';
            if (!Object.hasOwn(releaseFiles, file)) return next();
            response.setHeader('Content-Type', 'application/json');
            response.end(releaseFiles[file]);
        });
    },
    generateBundle() {
        for (const [fileName, source] of Object.entries(releaseFiles)) this.emitFile({ type: 'asset', fileName, source });
    },
};

// The public pages' own files (issue #351): / and /about with their title, description, canonical
// and <h1> in the HTML, for crawlers and link previews that run no JavaScript, written from the
// built shell (so they load the same bundle) by the same table RouteSeo reads. Which file each
// one is, is the deploy's (APP_PAGES), which CloudFront's routing function mirrors; the
// build refuses a public route with no file, or a file for a route that is not public. Their
// canonical names the site's origin, VITE_SITE_ORIGIN as the dictionary's does, production's
// when unset: the app replaces them with its own page's once it runs (RouteSeo).
const siteOrigin = process.env.VITE_SITE_ORIGIN || 'https://gokan-srs.com';
const publicPagesPlugin: Plugin = {
    name: 'gokan-public-pages',
    enforce: 'post',
    async generateBundle(_options, bundle) {
        const shell = bundle['index.html'];
        if (shell?.type !== 'asset' || typeof shell.source !== 'string') throw new Error('gokan-public-pages: the build has no index.html to write the public pages from');
        // Loaded through Vite, as the search index's writer is: it imports a workspace package.
        const seo = fileURLToPath(new URL('./src/utils/seo.utils.ts', import.meta.url));
        const { module } = await runnerImport<typeof import('./src/utils/seo.utils')>(seo, { configFile: false, logLevel: 'error' });
        const unmapped = [
            ...module.PUBLIC_PATHS.filter(path => !Object.hasOwn(APP_PAGES, path)),
            ...Object.keys(APP_PAGES).filter(path => !module.PUBLIC_PATHS.includes(path)),
        ];
        if (unmapped.length) throw new Error(`gokan-public-pages: the public pages and their files (APP_PAGES) disagree on ${unmapped.join(', ')}`);
        for (const [path, fileName] of Object.entries(APP_PAGES)) {
            this.emitFile({ type: 'asset', fileName, source: module.publicPageHtml(shell.source, path, siteOrigin) });
        }
    },
};

// The shell's pre-paint tags (every route's, and so the public pages' files written from it): the
// script first in its <head>, so it runs without waiting on a pending stylesheet, setting the theme
// class and the returning-learner class before the first paint; the style last, after the app
// stylesheet in source order, with the rule that hides `/`'s static welcome frame from a learner
// past setup (utils/prePaint.utils.ts).
const prePaintPlugin: Plugin = {
    name: 'gokan-pre-paint',
    transformIndexHtml: {
        order: 'pre',
        async handler() {
            const prePaint = fileURLToPath(new URL('./src/utils/prePaint.utils.ts', import.meta.url));
            const { module } = await runnerImport<typeof import('./src/utils/prePaint.utils')>(prePaint, { configFile: false, logLevel: 'error' });
            return [
                { tag: 'script', children: module.prePaintScript(), injectTo: 'head-prepend' },
                { tag: 'style', children: module.PRE_PAINT_STYLE, injectTo: 'head' },
            ];
        },
    },
};

// Empty outside the production deploy, which is the only build that sets the website id.
const analyticsTag = analyticsScriptTag(process.env.VITE_UMAMI_WEBSITE_ID);

export default defineConfig({
    define: {
        __DATASET_VERSION__: JSON.stringify(datasetVersion),
        __APP_VERSION__: JSON.stringify(appVersion),
        __AUDIO_INDEX_SHIPPED__: JSON.stringify(audioIndexShipped),
    },
    plugins: [
        react(),
        tailwindcss(),
        releasePlugin,
        prePaintPlugin,
        publicPagesPlugin,
        datasetPlugin,
        searchEntriesPlugin,
        {
            name: 'gokan-analytics',
            transformIndexHtml: (html: string) => html.replace('</head>', `${analyticsTag}</head>`),
        },
        !isCI && checker({
            typescript: {
                buildMode: true,
                tsconfigPath: "./tsconfig.app.json",
            },
        }),
    ].filter(Boolean),
    server: {
        // Clips are not in the dataset checkout (Git LFS pointers only), so dev plays staging's,
        // the bucket staging and production share (docs/ARCHITECTURE.md, Audio).
        proxy: {
            '/audio/': { target: 'https://staging.gokan-srs.com', changeOrigin: true },
        },
        watch: {
            ignored: ['**/dataset/compiled/**'],
        }
    },
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: false,
        minify: 'terser',
    },
    test: {
        // The gokan-dataset submodule has its own test suite and CI - vitest's
        // default include glob would otherwise pick up dataset/scripts/*.test.ts too.
        exclude: [...configDefaults.exclude, 'dataset/**'],
    },
})