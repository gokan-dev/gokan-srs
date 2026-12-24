// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { DEFAULT_TITLE, PUBLIC_PATHS, isAboutPath, isWhatsNewPath, publicPageHeading, publicPageHtml, removeStaticRouteSeo, routeSeo } from './seo.utils';
import { APP_HEADER_SPACE, BACK_ROW, WELCOME_HEADER_HEIGHT } from '../commons/layout';
import { STATIC_FRAME_ATTRIBUTE } from './prePaint.utils';
import html from '../../index.html?raw';
import appSource from '../App.tsx?raw';
import alsoInGokanSource from '../pages/setup/welcome/AlsoInGokan.tsx?raw';

const home = routeSeo('/');
const PUBLIC_HOME = home.kind === 'canonical' ? home.page : undefined;

/** Every route path App declares, read from its source so a new route cannot be missed here. */
const APP_ROUTES = [...appSource.matchAll(/<Route path="([^"]+)"/g)].map(match => match[1]);

describe('routeSeo', () => {
    it('indexes the homepage and About under their own URL', () => {
        expect(routeSeo('/')).toMatchObject({ kind: 'canonical', path: '/' });
        expect(routeSeo('/about')).toMatchObject({ kind: 'canonical', path: '/about' });
        expect(routeSeo('/about/')).toMatchObject({ kind: 'canonical', path: '/about' });
    });

    it('gives the homepage and About their own title and description', () => {
        expect(routeSeo('/')).toMatchObject({
            page: {
                title: 'Gokan: Japanese vocabulary for the kanji you know (free SRS)',
                description: 'Free spaced repetition for Japanese vocabulary that follows your kanji book: KKLC, RTK, Kanji in Context and more. Learn the words you can now read. No account.',
            },
        });
        expect(routeSeo('/about/')).toMatchObject({
            page: {
                title: 'About Gokan: why I built it',
                description: 'Why I built Gokan, what it does, and where its data comes from.',
            },
        });
    });

    it('never repeats a title or a description between public routes', () => {
        const pages = ['/', '/about'].map(path => {
            const seo = routeSeo(path);
            return seo.kind === 'canonical' ? seo.page : undefined;
        });
        expect(new Set(pages.map(page => page?.title)).size).toBe(2);
        expect(new Set(pages.map(page => page?.description)).size).toBe(2);
    });

    it('leaves a dictionary page to describe itself', () => {
        expect(routeSeo('/vocab/1589350')).not.toHaveProperty('page');
    });

    it('points each detail route at the dictionary page it duplicates', () => {
        expect(routeSeo('/vocab/1589350')).toEqual({ kind: 'canonical', path: '/dictionary/vocab/1589350/' });
        expect(routeSeo('/grammar/n5-001')).toEqual({ kind: 'canonical', path: '/dictionary/grammar/n5-001/' });
        expect(routeSeo('/grammar/family/conditional')).toEqual({ kind: 'canonical', path: '/dictionary/grammar/family/conditional/' });
    });

    it('spells a kanji URL the way the dictionary links it, encoded or not', () => {
        const expected = { kind: 'canonical', path: '/dictionary/kanji/%E5%AD%A6/' };
        expect(routeSeo('/kanji/%E5%AD%A6')).toEqual(expected);
        expect(routeSeo('/kanji/学')).toEqual(expected);
    });

    it('keeps personal and session routes out of the index', () => {
        for (const route of [
            '/quiz', '/grammar', '/grammar/', '/grammar/browse', '/grammar/chapters', '/grammar/bases', '/grammar/family',
            '/stats', '/settings', '/kanji', '/vocab', '/vocab/mixups', '/listening', '/listening/123', '/profile',
        ]) {
            expect(routeSeo(route), route).toEqual({ kind: 'noindex' });
        }
    });

    // routeSeo keeps its own list of app screens under the detail prefixes (APP_SCREENS);
    // a screen added to App and not there would be canonical to a dictionary page that is not.
    it('keeps every fixed app route under a detail prefix out of the index', () => {
        const fixed = APP_ROUTES.filter(path => /^\/(grammar|vocab|kanji)\/[^:]/.test(path) && !path.includes(':'));
        expect(fixed).toContain('/grammar/chapters');
        for (const path of fixed) expect(routeSeo(path), path).toEqual({ kind: 'noindex' });
    });

    it('points every parameterised detail route at a dictionary page', () => {
        // A contrast drill is practice over a set of points, no entry of the dictionary (tested below).
        const detail = APP_ROUTES.filter(path => /^\/(grammar|vocab|kanji)\//.test(path) && path.includes(':') && !path.startsWith('/grammar/drill/'));
        expect(detail.length).toBeGreaterThan(0);
        for (const path of detail) {
            const seo = routeSeo(path.replace(/:[a-zA-Z]+/g, 'x'));
            expect(seo.kind === 'canonical' && seo.path.startsWith('/dictionary/'), path).toBe(true);
        }
    });

    it('keeps every contrast drill out of the index: it is practice, not an entry', () => {
        const drills = APP_ROUTES.filter(path => path.startsWith('/grammar/drill/'));
        expect(drills).toHaveLength(6);
        for (const path of drills) expect(routeSeo(path.replace(/:[a-zA-Z]+/g, 'x')), path).toEqual({ kind: 'noindex' });
    });

    it('never guesses a dictionary page for a path that is not one entry', () => {
        expect(routeSeo('/vocab/1/extra')).toEqual({ kind: 'noindex' });
        expect(routeSeo('/kanji/%E5%AD')).toEqual({ kind: 'noindex' });
    });
});

describe('isAboutPath', () => {
    it('recognises About with or without a trailing slash, and nothing else', () => {
        expect(isAboutPath('/about')).toBe(true);
        expect(isAboutPath('/about/')).toBe(true);
        expect(isAboutPath('/')).toBe(false);
        expect(isAboutPath('/about/x')).toBe(false);
    });
});

describe('index.html', () => {
    // A static canonical would claim every route is the homepage, and a second one beside the
    // route's own leaves Google to pick. The route sets all of these (RouteSeo).
    it('declares no canonical, page URL or robots directive of its own', () => {
        expect(html).not.toMatch(/rel="canonical"/);
        expect(html).not.toMatch(/property="og:url"/);
        expect(html).not.toMatch(/name="twitter:url"/);
        expect(html).not.toMatch(/name="robots"/);
    });

    // React places a route's <title> before the first one in <head>, so one default is
    // overridden. The description stays out: Google reads it, and it would sit beside a route's.
    it('declares one default title, and no description of its own', () => {
        expect(PUBLIC_HOME).toBeDefined();
        expect([...html.matchAll(/<title>/g)]).toHaveLength(1);
        expect(html).toContain(`<title>${PUBLIC_HOME?.title}</title>`);
        expect(html).not.toContain('name="title"');
        expect(html).not.toContain('name="description"');
    });

    // Link-preview scrapers (Facebook, X, Slack, Discord) run no JavaScript, so they see only
    // these: the homepage's pair, once each. / and /about are served from their own files, with
    // their own pair (publicPageHtml); a JavaScript client gets the route's own from RouteSeo.
    it('declares the homepage title and description for link previews, once each', () => {
        expect(PUBLIC_HOME).toBeDefined();
        const tags: [string, string | undefined][] = [
            ['property="og:title"', PUBLIC_HOME?.title],
            ['property="og:description"', PUBLIC_HOME?.description],
            ['name="twitter:title"', PUBLIC_HOME?.title],
            ['name="twitter:description"', PUBLIC_HOME?.description],
        ];
        for (const [attribute, content] of tags) {
            expect(html.split(attribute), attribute).toHaveLength(2);
            expect(html, attribute).toContain(`<meta ${attribute} content="${content}" />`);
        }
    });

    it('names the dictionary as nearly 36,000 words, everywhere it counts them', () => {
        const counts = [...html.matchAll(/(\d+,\d{3}) words/g)].map(match => match[1]);
        expect(counts.length).toBeGreaterThan(1);
        expect(new Set(counts)).toEqual(new Set(['36,000']));
        expect(html).not.toContain('38,000');
        // The welcome page says it too, in "Also in Gokan".
        const welcomeCounts = [...alsoInGokanSource.matchAll(/(\d+,\d{3}) words/g)].map(match => match[1]);
        expect(welcomeCounts).toEqual(['36,000']);
    });
});

/** Parsed without loading what it links (a template's content is inert). */
function inert(file: string): DocumentFragment {
    const template = document.createElement('template');
    template.innerHTML = file;
    return template.content;
}

/** A public page's built file, read as a crawler that runs no JavaScript and skips <noscript> does. */
function crawled(path: string, origin = 'https://gokan-srs.com') {
    const file = publicPageHtml(html, path, origin);
    const page = inert(file);
    const content = (selector: string) => [...page.querySelectorAll(selector)].map(element => element.getAttribute('content') ?? element.getAttribute('href'));
    const outside = inert(file);
    for (const noscript of outside.querySelectorAll('noscript')) noscript.remove();
    return {
        page,
        titles: [...page.querySelectorAll('title')].map(title => title.textContent),
        description: content('meta[name="description"]'),
        canonical: content('link[rel="canonical"]'),
        ogUrl: content('meta[property="og:url"]'),
        previews: ['meta[property="og:title"]', 'meta[property="og:description"]', 'meta[name="twitter:title"]', 'meta[name="twitter:description"]'].map(content),
        headings: [...page.querySelectorAll('h1')].map(h1 => h1.textContent),
        headingsOutsideNoscript: [...outside.querySelectorAll('h1')].map(h1 => h1.textContent),
    };
}

// Bing flagged / and /about for a missing description and <h1> (issue #351): the build writes each
// its own file from the shell (vite.config.ts), with what RouteSeo would add once JavaScript runs.
describe('publicPageHtml', () => {
    it('writes a file for the homepage and About, and refuses any other route', () => {
        expect(PUBLIC_PATHS).toEqual(['/', '/about']);
        expect(() => publicPageHtml(html, '/settings', 'https://gokan-srs.com')).toThrow(/not a public page/);
    });

    it('gives each public page its own title, description, canonical and og:url, once each', () => {
        for (const path of PUBLIC_PATHS) {
            const seo = routeSeo(path);
            if (seo.kind !== 'canonical' || seo.page === undefined) throw new Error(`${path} has no page of its own`);
            const { title, description } = seo.page;
            const url = `https://gokan-srs.com${path}`;
            expect(crawled(path), path).toMatchObject({
                titles: [title],
                description: [description],
                canonical: [url],
                ogUrl: [url],
                previews: [[title], [description], [title], [description]],
            });
        }
    });

    it('names the origin it is built for', () => {
        expect(crawled('/about', 'https://staging.gokan-srs.com').canonical).toEqual(['https://staging.gokan-srs.com/about']);
    });

    it('gives each public page one <h1>, outside <noscript>, the one its page renders', () => {
        expect(crawled('/').headings).toEqual(['Japanese vocabulary for the kanji you know']);
        expect(crawled('/').headingsOutsideNoscript).toEqual(['Japanese vocabulary for the kanji you know']);
        expect(crawled('/about').headings).toEqual(['About Gokan SRS']);
        expect(crawled('/about').headingsOutsideNoscript).toEqual(['About Gokan SRS']);
        // The heading shown before the app runs is the one it then renders (WelcomeHero and
        // AboutScreen render publicPageHeading's text).
        expect(publicPageHeading('/').text).toBe('Japanese vocabulary for the kanji you know');
        expect(publicPageHeading('/about').text).toBe('About Gokan SRS');
    });

    // Before the app renders, the heading is drawn with the app's stylesheet as its page draws it,
    // not as bare body text in the corner.
    it('draws each public page\'s <h1> with its page\'s type class, inside its page\'s frame', () => {
        for (const [path, typeClass] of [['/', 'type-hero'], ['/about', 'type-page-title']] as const) {
            const h1 = crawled(path).page.querySelector('#root > div > h1');
            expect(h1?.classList.contains(typeClass), path).toBe(true);
            expect(h1?.className, path).toBe(publicPageHeading(path).className);
            expect(h1?.parentElement?.className, path).toBe(publicPageHeading(path).frame);
        }
        expect(publicPageHeading('/').frame).toContain('max-w-[1120px]');
        expect(publicPageHeading('/about').frame).toContain('max-w-3xl');
    });

    // Without the space its page's header takes above it, the static heading dropped 73 to 94px
    // when the app rendered (staging review of rc.6): it starts under empty boxes of that height.
    it('reserves the height of what its page draws above the <h1>, with nothing in it', () => {
        for (const [path, spaces] of [['/', [WELCOME_HEADER_HEIGHT]], ['/about', [APP_HEADER_SPACE, BACK_ROW]]] as const) {
            const frame = crawled(path).page.querySelector('#root > div');
            const children = [...(frame?.children ?? [])];
            expect(children.map(child => child.tagName), path).toEqual([...spaces.map(() => 'DIV'), 'H1']);
            for (const [index, classes] of spaces.entries()) {
                const spacer = children[index];
                expect(spacer.className, path).toBe(classes);
                expect(spacer.getAttribute('aria-hidden'), path).toBe('true');
                expect(spacer.textContent, path).toBe('');
            }
            expect(publicPageHeading(path).above, path).toEqual(spaces);
        }
    });

    // A set-up learner gets the dashboard at `/`, not the welcome hero: its frame is marked so the
    // shell's pre-paint rule hides it from them (review of rc.16). About is the same page for all.
    it('marks only the homepage\'s frame as one a set-up learner never sees rendered', () => {
        expect(crawled('/').page.querySelector('#root > div')?.hasAttribute(STATIC_FRAME_ATTRIBUTE)).toBe(true);
        expect(crawled('/about').page.querySelector('#root > div')?.hasAttribute(STATIC_FRAME_ATTRIBUTE)).toBe(false);
    });

    it('drops About\'s no-JavaScript link to itself, and keeps the homepage\'s', () => {
        const selfLinks = (path: string) => [...crawled(path).page.querySelectorAll('noscript a[href="/about"]')].map(a => a.textContent);
        expect(selfLinks('/about')).not.toContain('Learn more about Gokan SRS →');
        expect(selfLinks('/')).toContain('Learn more about Gokan SRS →');
    });

    it('keeps the rest of the shell: its bundle and its <noscript> content', () => {
        const { page } = crawled('/about');
        expect(page.querySelector('script[type="module"]')?.getAttribute('src')).toBe('/src/main');
        expect(page.querySelector('#root noscript')?.textContent).toContain('Key Features');
        expect(page.querySelector('#root > div > h1')?.textContent).toBe('About Gokan SRS');
    });

    it('fails rather than write a file the shell no longer matches', () => {
        expect(() => publicPageHtml(html.replace(/<title>[^<]*<\/title>/, '<title>Other</title>'), '/about', 'https://gokan-srs.com')).toThrow(/default title/);
        expect(() => publicPageHtml(html.replace('<div id="root">', '<div id="app">'), '/about', 'https://gokan-srs.com')).toThrow(/#root/);
    });
});

describe('removeStaticRouteSeo', () => {
    it('leaves the page to RouteSeo: no static description, canonical or og:url, the default title', () => {
        const page = document.implementation.createHTMLDocument();
        // Its <noscript> font stylesheet left out: a live document would try to load it.
        const file = publicPageHtml(html, '/about', 'https://gokan-srs.com').replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
        page.documentElement.innerHTML = /<html[^>]*>([\s\S]*)<\/html>/.exec(file)?.[1] ?? '';
        removeStaticRouteSeo(page);
        expect(page.querySelector('meta[name="description"]')).toBeNull();
        expect(page.querySelector('link[rel="canonical"]')).toBeNull();
        expect(page.querySelector('meta[property="og:url"]')).toBeNull();
        expect([...page.querySelectorAll('title')].map(title => title.textContent)).toEqual([DEFAULT_TITLE]);
        // The link-preview pair is the shell's again (the homepage's): RouteSeo writes the route's
        // own beside it, as it does on the shell.
        const content = (selector: string) => page.querySelector(selector)?.getAttribute('content');
        expect(content('meta[property="og:title"]')).toBe(DEFAULT_TITLE);
        expect(content('meta[name="twitter:title"]')).toBe(DEFAULT_TITLE);
        expect(content('meta[property="og:description"]')).toBe(PUBLIC_HOME?.description);
        expect(content('meta[name="twitter:description"]')).toBe(PUBLIC_HOME?.description);
    });
});

describe('isWhatsNewPath', () => {
    it('recognises What\'s new with or without a trailing slash, and nothing else', () => {
        expect(isWhatsNewPath('/whats-new')).toBe(true);
        expect(isWhatsNewPath('/whats-new/')).toBe(true);
        expect(isWhatsNewPath('/about')).toBe(false);
        expect(isWhatsNewPath('/whats-new/x')).toBe(false);
    });

    it('stays out of the index, like every route whose page is not the same for a crawler', () => {
        expect(routeSeo('/whats-new')).toEqual({ kind: 'noindex' });
    });
});
