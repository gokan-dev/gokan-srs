import { DICTIONARY_BASE_PATH } from '@gokan/dataset-schema';
import { APP_HEADER_SPACE, BACK_ROW, HERO_HEADING, HERO_TOP, PAGE_TITLE, WELCOME_COLUMN, WELCOME_HEADER_HEIGHT, pageFrame } from '../commons/layout';
import { WHATS_NEW } from './navigation.utils';
import { STATIC_FRAME_ATTRIBUTE } from './prePaint.utils';

/**
 * What a route tells search engines: index it under its own URL, defer to the dictionary page
 * it duplicates, or stay out of the index.
 *
 * The app is one index.html for every route, so a canonical written there claimed every page
 * was the homepage, and Google dropped /about as a duplicate of /. Each route now declares its
 * own (`RouteSeo`, rendered once in App, hoisted into <head> by React).
 */
export type RouteSeo =
    | { kind: 'canonical'; path: string; page?: PageMeta }
    | { kind: 'noindex' };

/** What a search result and a shared link show for a page: also og:* and twitter:*. */
export interface PageMeta {
    title: string;
    description: string;
}

/**
 * A public page's <h1>, as its page renders it: its text and classes, the classes of the frame it
 * sits in, and the height of what the page draws above it in that frame (the welcome header; the
 * app header and Back). The build draws the static copy inside the same frame, under an empty box
 * of that height, so the heading starts where the rendered page draws it: the swap moves neither
 * its type nor its position.
 */
export interface PublicPageHeading {
    text: string;
    className: string;
    frame: string;
    /** The classes of each empty box the static copy reserves above the heading, top first. */
    above: readonly string[];
    /**
     * Whether only a visitor before setup sees this page rendered: a set-up learner gets the
     * dashboard at `/`, so the static frame is hidden for them before it paints (prePaint.utils.ts).
     */
    onlyBeforeSetup: boolean;
}

/** A public page: what it says in search results and previews, and the <h1> its page renders. */
interface PublicPage extends PageMeta {
    heading: PublicPageHeading;
}

type PublicPath = '/' | '/about';

/**
 * Routes whose content is the same for every visitor, indexed under their own URL, each with
 * its own title and description: one static pair in index.html made Google see / and /about
 * as duplicates. index.html keeps only a default <title> (the homepage's), which React places
 * the route's own before, so the route's wins, and the homepage's og:/twitter: pair for link
 * previews, which no scraper that runs JavaScript relies on. The build also writes each one its
 * own HTML file from these (`publicPageHtml`), for crawlers that run no JavaScript.
 */
const PUBLIC_PAGES: Record<PublicPath, PublicPage> = {
    '/': {
        title: 'Gokan: Japanese vocabulary for the kanji you know (free SRS)',
        description: 'Free spaced repetition for Japanese vocabulary that follows your kanji book: KKLC, RTK, Kanji in Context and more. Learn the words you can now read. No account.',
        heading: { text: 'Japanese vocabulary for the kanji you know', className: HERO_HEADING, frame: `${WELCOME_COLUMN} ${HERO_TOP}`, above: [WELCOME_HEADER_HEIGHT], onlyBeforeSetup: true },
    },
    '/about': {
        title: 'About Gokan: why I built it',
        description: 'Why I built Gokan, what it does, and where its data comes from.',
        heading: { text: 'About Gokan SRS', className: PAGE_TITLE, frame: pageFrame('narrow'), above: [APP_HEADER_SPACE, BACK_ROW], onlyBeforeSetup: false },
    },
};

/** The public routes, each with an HTML file of its own in the build. */
export const PUBLIC_PATHS: readonly string[] = Object.keys(PUBLIC_PAGES);

function isPublicPath(path: string): path is PublicPath {
    return Object.hasOwn(PUBLIC_PAGES, path);
}

/** The <h1> a public page renders, the one its built file shows before the app runs. */
export function publicPageHeading(path: PublicPath): PublicPageHeading {
    return PUBLIC_PAGES[path].heading;
}

/** The title index.html declares, every route's until React places the route's own before it. */
export const DEFAULT_TITLE = PUBLIC_PAGES['/'].title;

/**
 * Marks the tags a public page's file adds to the shell's <head> (its description, canonical and
 * og:url). The app removes them before it renders (`removeStaticRouteSeo`): RouteSeo writes the
 * same tags for the route it shows, and the static ones would stay beside them, or name the
 * wrong page once the visitor moves on.
 */
const STATIC_SEO_ATTRIBUTE = 'data-static-seo';

function escapeHtml(text: string): string {
    return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/** Replaces the one match of `pattern` in the shell, and fails the build when it is not exactly one. */
function replaceOnce(html: string, pattern: string | RegExp, replacement: string, what: string): string {
    const matches = typeof pattern === 'string' ? html.split(pattern).length - 1 : [...html.matchAll(new RegExp(pattern, 'g'))].length;
    if (matches !== 1) throw new Error(`publicPageHtml: index.html has ${matches} ${what}, not one`);
    return html.replace(pattern, () => replacement);
}

/**
 * A public route's own HTML file, from the built shell (index.html): its title (in <title>, og:
 * and twitter:), its description, canonical and og:url on `origin`, and its <h1> in #root, where
 * crawlers that run no JavaScript and ignore <noscript> find it (Bing flagged both missing,
 * issue #351), in its page's frame and under the space its page's header takes, so it shows
 * where and as the page then draws it. The <noscript> content's own <h1> goes, so the page has
 * one. React replaces #root's content when it renders, so the heading shows only until the app does. Throws for a path that
 * is not public, or a shell missing what it replaces.
 */
export function publicPageHtml(shell: string, path: string, origin: string): string {
    if (!isPublicPath(path)) throw new Error(`publicPageHtml: ${path} is not a public page`);
    const page = PUBLIC_PAGES[path];
    const url = new URL(path, origin).toString();
    const title = escapeHtml(page.title);
    const description = escapeHtml(page.description);
    const home = PUBLIC_PAGES['/'];
    let html = replaceOnce(shell, `<title>${escapeHtml(home.title)}</title>`, [
        `<title>${title}</title>`,
        `<meta name="description" content="${description}" ${STATIC_SEO_ATTRIBUTE} />`,
        `<link rel="canonical" href="${escapeHtml(url)}" ${STATIC_SEO_ATTRIBUTE} />`,
        `<meta property="og:url" content="${escapeHtml(url)}" ${STATIC_SEO_ATTRIBUTE} />`,
    ].join('\n  '), 'default title');
    for (const [attribute, content] of [
        ['property="og:title"', title],
        ['property="og:description"', description],
        ['name="twitter:title"', title],
        ['name="twitter:description"', description],
    ]) {
        html = replaceOnce(html, new RegExp(`<meta ${attribute} content="[^"]*"`), `<meta ${attribute} content="${content}"`, attribute);
    }
    html = replaceOnce(html, /<h1>[^<]*<\/h1>\s*/, '', '<noscript> h1');
    // A reader without JavaScript on About is not sent to the page it is on.
    if (path === '/about') html = replaceOnce(html, /\s*<p>\s*<a href="\/about">[^<]*<\/a>\s*<\/p>/, '', '<noscript> link to /about');
    const { text, className, frame, above, onlyBeforeSetup } = page.heading;
    // The boxes hold no text: the file still says one thing for a crawler, its <h1>.
    const spacers = above.map(classes => `<div aria-hidden="true" class="${escapeHtml(classes)}"></div>`).join('');
    const marker = onlyBeforeSetup ? ` ${STATIC_FRAME_ATTRIBUTE}` : '';
    return replaceOnce(html, '<div id="root">', `<div id="root">\n    <div class="${escapeHtml(frame)}"${marker}>${spacers}<h1 class="${escapeHtml(className)}">${escapeHtml(text)}</h1></div>`, '#root');
}

/**
 * The part of a Document `removeStaticRouteSeo` touches, spelled out: this module is also loaded
 * by vite.config.ts, typed without the DOM.
 */
interface PageHead {
    head: {
        querySelectorAll(selectors: string): Iterable<{ remove(): void }>;
        querySelector(selectors: string): { textContent: string | null; setAttribute(name: string, value: string): void } | null;
    };
}

/**
 * Removes the tags a public page's file added to <head>, and gives its <title> and link-preview
 * pair back the shell's (the homepage's), before the app renders, so the document is the shell's
 * again: from then on RouteSeo owns them, for whichever route is shown.
 */
export function removeStaticRouteSeo(page: PageHead): void {
    for (const element of page.head.querySelectorAll(`[${STATIC_SEO_ATTRIBUTE}]`)) element.remove();
    const title = page.head.querySelector('title');
    if (title !== null) title.textContent = DEFAULT_TITLE;
    const home = PUBLIC_PAGES['/'];
    for (const [selector, content] of [
        ['meta[property="og:title"]', home.title],
        ['meta[property="og:description"]', home.description],
        ['meta[name="twitter:title"]', home.title],
        ['meta[name="twitter:description"]', home.description],
    ]) {
        page.head.querySelector(selector)?.setAttribute('content', content);
    }
}

/**
 * App detail routes that show a dictionary entry, and that entry's dictionary page. Each app id
 * names exactly one dictionary page: the dictionary writes one per vocab file, per kanji, per
 * grammar point and per grammar family id, and the app's family route is keyed by a contrast
 * entry, whose keys are family ids. Anything else under these prefixes (a second segment) is
 * not a dictionary entry and falls through to noindex.
 */
const DICTIONARY_ROUTES: { prefix: string; page: (segment: string) => string }[] = [
    { prefix: '/vocab/', page: id => `/vocab/${id}/` },
    { prefix: '/kanji/', page: character => `/kanji/${character}/` },
    { prefix: '/grammar/family/', page: id => `/grammar/family/${id}/` },
    { prefix: '/grammar/', page: id => `/grammar/${id}/` },
];

/** A pathname as the router reports it, without the trailing slash a visitor may have typed. */
function normalizePath(pathname: string): string {
    return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

/** Whether a pathname is the About page, shown before setup (App). */
export function isAboutPath(pathname: string): boolean {
    return normalizePath(pathname) === '/about';
}

/** Whether a pathname is What's new, which About links to and so is shown before setup too. */
export function isWhatsNewPath(pathname: string): boolean {
    return normalizePath(pathname) === WHATS_NEW.to;
}

/**
 * Routes under a detail prefix that are app screens, not ids: grammar's lists, and the
 * removed Mix-ups page's path, which now redirects to Vocabulary (issue #162).
 */
const APP_SCREENS: Record<string, ReadonlySet<string>> = {
    '/grammar/': new Set(['browse', 'chapters', 'bases', 'family']),
    '/vocab/': new Set(['mixups']),
};

/**
 * The SEO of a route, from its pathname as the router reports it (percent-encoded). Personal
 * and session routes (the quiz, stats, settings, the lists and the listening library) show the
 * visitor's own state, so they are noindex.
 */
export function routeSeo(pathname: string): RouteSeo {
    const path = normalizePath(pathname);
    if (isPublicPath(path)) return { kind: 'canonical', path, page: PUBLIC_PAGES[path] };

    for (const { prefix, page } of DICTIONARY_ROUTES) {
        if (!path.startsWith(prefix)) continue;
        const segment = path.slice(prefix.length);
        if (segment === '' || segment.includes('/')) return { kind: 'noindex' };
        if (APP_SCREENS[prefix]?.has(segment)) return { kind: 'noindex' };
        let decoded: string;
        try {
            decoded = decodeURIComponent(segment);
        } catch {
            return { kind: 'noindex' };
        }
        // Encoded the way the dictionary's own links are (kanjiPath), so both spell one URL.
        return { kind: 'canonical', path: `${DICTIONARY_BASE_PATH}${page(encodeURIComponent(decoded))}` };
    }
    return { kind: 'noindex' };
}
