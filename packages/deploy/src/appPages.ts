/**
 * The app's routes that have a file of their own instead of its shell, by pathname: its public
 * pages, written by its build with their own description and <h1> (issue #351). The CloudFront
 * function on the app's default behavior (apps/gokan-srs/terraform/modules/spa-fallback) sends
 * each of these paths to its file, redirects each file's own name to its path, and sends every
 * other path with no extension to the shell (appPages.test.ts holds the two equal). A module of its own, with no imports, so the app's
 * Vite config can load it as it is.
 */
export const APP_PAGES: Readonly<Record<string, string>> = { '/': 'home.html', '/about': 'about.html' };
