import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { APP_SHOT_NAMES, APP_SHOT_SIZES } from '../lib/appShots';
import type { ServedLocale } from '../lib/locale';
import { messagesFor } from '../lib/messages';
import type { HomePageProps } from '../lib/pageProps';
import { appShotPath, localeUrls } from '../lib/urls';
import { appLinkPlacements } from '../test/fixtures';
import Localized from '../test/Localized.svelte';
import HomePage from './HomePage.svelte';

const props: HomePageProps = { vocabCount: 23410, kanjiCount: 2136, grammarCount: 612, sentenceCount: 148902, featured: [{ id: '1', word: '学校', reading: 'がっこう', gloss: 'school' }] };

/** The page's markup, without Svelte's hydration comments. */
const html = (locale: ServedLocale) => render(Localized<HomePageProps>, { props: { locale, page: HomePage, props } }).body.replace(/<!--.*?-->/g, '');
const headings = (body: string) => Array.from(body.matchAll(/<h2[^>]*>(.*?)<\/h2>/g), match => match[1]);

describe('HomePage (#327)', () => {
    it('is on the wide measure, the search first, then what is here, the app, the counts and About', () => {
        const body = html('en');
        expect(body).toContain('class="container container--wide"');
        expect(headings(body)).toEqual(['Browse', 'Study lists', 'Common words', 'Study with Gokan SRS', 'About']);
        expect(body.indexOf('search--hero')).toBeLessThan(body.indexOf('<h2>Browse</h2>'));
        expect(body.indexOf('home-counts')).toBeGreaterThan(body.indexOf('home-app-heading'));
    });

    it('links the study lists: the JLPT words, kanji and grammar from N5, and the most common words', () => {
        const urls = localeUrls('en');
        const lists = html('en').split('<h2>Study lists</h2>')[1].split('</ul>')[0];
        expect(Array.from(lists.matchAll(/href="([^"]*)"/g), match => match[1])).toEqual([urls.vocabJlptPath(5), urls.kanjiJlptPath(5), urls.grammarJlptPath(5), urls.vocabCommonPath()]);
    });

    it('shows each screenshot of the app light and dark, lazy and sized from its file, the theme showing one', () => {
        const section = html('en').split('id="home-app-heading"')[1].split('</section>')[0];
        const images = Array.from(section.matchAll(/<img ([^>]*)>/g), match => match[1]);
        expect(images).toHaveLength(APP_SHOT_NAMES.length * 2);
        for (const name of APP_SHOT_NAMES) {
            const { width, height } = APP_SHOT_SIZES[name];
            const light = images.find(image => image.includes(`src="${appShotPath(`${name}-light.png`)}"`)) ?? '';
            const dark = images.find(image => image.includes(`src="${appShotPath(`${name}.png`)}"`)) ?? '';
            expect(light).toContain('class="theme-image-light"');
            expect(dark).toContain('class="theme-image-dark"');
            for (const image of [light, dark]) {
                expect(image).toContain(`width="${width}" height="${height}"`);
                expect(image).toContain('loading="lazy"');
                expect(image).toMatch(/alt="[^"]+"/);
            }
        }
    });

    it("says the app's three lines, the same as a kanji order's app card, and has one button into the app's root", () => {
        for (const locale of ['en', 'zh-hans'] as const) {
            const body = html(locale);
            const section = body.split('id="home-app-heading"')[1].split('</section>')[0];
            for (const point of messagesFor(locale).appPoints) expect(section).toContain(`<li>${point}</li>`);
            expect(section.match(/class="app-action"/g)).toHaveLength(1);
            expect(section).toMatch(/class="app-action" href="https:\/\/[^/"]+\/\?utm_source=dictionary&amp;utm_content=home"/);
            // The app section's button, About's link and the footer's: no panel.
            expect(appLinkPlacements(body)).toEqual(['home', 'about', 'footer']);
        }
    });
});
