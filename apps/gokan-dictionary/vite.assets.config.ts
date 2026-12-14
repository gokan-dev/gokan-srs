import { defineConfig, type Plugin } from 'vite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { APP_SHOTS_DIR, APP_SHOTS_SOURCE, appShotFiles } from './src/lib/appShots.ts'
import { deprecations, type Deprecations } from 'sass'

// Every deprecation Sass currently warns about. `Deprecations` has no index signature, so
// `Object.values` would type it as `any[]`; the keys are narrowed instead.
const activeDeprecations = Object.keys(deprecations)
  .filter((id): id is keyof Deprecations => id in deprecations)
  .map(id => deprecations[id])
  .filter(deprecation => deprecation.status === 'active')

// The browser-facing assets the pages link, built before SvelteKit renders a page: the
// stylesheets, and the plain TypeScript scripts (the site-wide search, the grammar index's filter,
// a detail page's tabs and the clip player). Each is an explicit input so Vite content-hashes and manifests it; SvelteKit's server
// reads that manifest (src/lib/server/assets.ts). Its own build, apart from SvelteKit's, so no
// page ever loads a Svelte runtime: with no Svelte plugin here, a .svelte import reaching a
// client script fails the build instead of shipping one to the browser.
const entry = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/**
 * The home page's screenshots of the app (#327, src/lib/appShots.ts): the phone-width stills the
 * README workflow takes (#336), copied byte for byte from the repository's ressources/ into
 * dist/app-shots/, under their own names, so the site shows the files the workflow wrote and an
 * unchanged still is not uploaded again.
 */
function appShots(): Plugin {
  return {
    name: 'gokan-app-shots',
    generateBundle() {
      for (const file of appShotFiles()) {
        this.emitFile({ type: 'asset', fileName: `${APP_SHOTS_DIR}/${file}`, source: readFileSync(entry(`../../${APP_SHOTS_SOURCE}/${file}`)) })
      }
    },
  }
}

export default defineConfig({
  plugins: [appShots()],
  // Relative asset URLs inside the CSS (the web font) and between scripts, so the build works
  // under any BASE_PATH (/dictionary on the shared host, '' on a subdomain).
  base: './',
  // `bun run dev` previews dist/ with this config. Clips are not in the dataset checkout (Git LFS
  // pointers only), so it plays staging's, as the app's dev server does (docs/ARCHITECTURE.md, Audio).
  preview: {
    proxy: {
      '/audio/': { target: 'https://staging.gokan-srs.com', changeOrigin: true },
    },
  },
  css: {
    preprocessorOptions: {
      // A deprecation fails the build instead of warning: a warning scrolls past in CI (slash
      // division did, #134) and becomes an error at Sass's next major release.
      scss: { fatalDeprecations: activeDeprecations },
    },
  },
  build: {
    outDir: 'dist',
    manifest: true,
    rollupOptions: {
      input: {
        // One entry per stylesheet: app.scss is loaded by every page, and each pages/*.scss by
        // exactly the pages that need it. Splitting them means a rule change on one page type
        // does not alter the content hash embedded in every other page's <link>, so it does not
        // re-upload the whole site.
        styles: entry('./src/styles/app.scss'),
        stylesHome: entry('./src/styles/pages/home.scss'),
        stylesVocab: entry('./src/styles/pages/vocab.scss'),
        stylesKanji: entry('./src/styles/pages/kanji.scss'),
        stylesKanjiIndex: entry('./src/styles/pages/kanji-index.scss'),
        stylesKanjiOrders: entry('./src/styles/pages/kanji-orders.scss'),
        stylesKanjiJlpt: entry('./src/styles/pages/kanji-jlpt.scss'),
        stylesGrammar: entry('./src/styles/pages/grammar.scss'),
        stylesGrammarIndex: entry('./src/styles/pages/grammar-index.scss'),
        stylesGrammarJlpt: entry('./src/styles/pages/grammar-jlpt.scss'),
        stylesGrammarChapters: entry('./src/styles/pages/grammar-chapters.scss'),
        stylesGrammarFamily: entry('./src/styles/pages/grammar-family.scss'),
        stylesGrammarConjugations: entry('./src/styles/pages/grammar-conjugations.scss'),
        // A locale's own rules, linked by its pages only (assets.ts, LOCALE_STYLES).
        stylesZhHans: entry('./src/styles/locales/zh-hans.scss'),
        search: entry('./src/client/search.ts'),
        grammarFilter: entry('./src/client/grammarFilter.ts'),
        detailTabs: entry('./src/client/detailTabs.ts'),
        player: entry('./src/client/player.ts'),
      },
    },
  },
})
