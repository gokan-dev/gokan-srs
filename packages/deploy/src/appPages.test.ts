import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it, expect } from 'vitest';
import { APP_PAGES } from './appPages';
import { SITES } from './deployManifest';

it('serves the app\'s public pages from its own site, beside its shell', () => {
    expect(SITES.srs.pages).toBe(APP_PAGES);
    expect(SITES.srs.fallback).toBe('index.html');
    expect(Object.values(APP_PAGES)).not.toContain('index.html');
});

// The routing function is CloudFront's copy of APP_PAGES: run here as CloudFront runs it,
// so a page added to one and not the other (a file never served, or served and never dated) fails.
describe('the app\'s routing function (terraform/modules/spa-fallback)', () => {
    const terraform = fs.readFileSync(path.resolve(import.meta.dirname, '../../../apps/gokan-srs/terraform/modules/spa-fallback/main.tf'), 'utf8');
    const code = /code = <<-EOT\n([\s\S]*?)\n\s*EOT/.exec(terraform)?.[1] ?? '';
    const handled = (uri: string): unknown => vm.runInNewContext(`${code}\nhandler({ request: { uri: ${JSON.stringify(uri)} } })`);
    const routed = (uri: string): unknown => vm.runInNewContext(`${code}\nhandler({ request: { uri: ${JSON.stringify(uri)} } }).uri`);

    it('sends each public page to its own file, with or without a trailing slash', () => {
        const pages = Object.entries(APP_PAGES);
        expect(pages.length).toBeGreaterThan(0);
        for (const [pathname, file] of pages) {
            expect(routed(pathname), pathname).toBe(`/${file}`);
            if (pathname !== '/') expect(routed(`${pathname}/`), `${pathname}/`).toBe(`/${file}`);
        }
    });

    it('sends every other route to the shell, and a file to itself', () => {
        expect(routed('/settings')).toBe('/index.html');
        expect(routed('/vocab/1589350')).toBe('/index.html');
        expect(routed('/about/x')).toBe('/index.html');
        expect(routed('/assets/app-1.js')).toBe('/assets/app-1.js');
        expect(routed('/index.html')).toBe('/index.html');
    });

    // Reached by its own name, a public page's file would be a second URL for its page, with no
    // canonical once the app runs: it is sent to its route instead.
    it('redirects each public page\'s file to its route', () => {
        for (const [pathname, file] of Object.entries(APP_PAGES)) {
            expect(JSON.parse(JSON.stringify(handled(`/${file}`))), file).toEqual({
                statusCode: 301,
                statusDescription: 'Moved Permanently',
                headers: { location: { value: pathname } },
            });
        }
    });
});
