import { entriesOf } from '#lib/server/dictionary.ts';
import { serveListDownload } from '#lib/server/route.ts';
import type { EntryGenerator, RequestHandler } from './$types';

// An endpoint does not inherit the layout's page options.
export const prerender = true;

export const entries: EntryGenerator = () => entriesOf(localePages => localePages.pageEntries.grammarJlptDownload());

/** One JLPT level's grammar points, as a file for Anki or a spreadsheet (#295), beside the list's page. */
export const GET: RequestHandler = ({ params }) => serveListDownload(params, () => ({ type: 'grammarJlpt', level: Number(params.level) }));
