import { entriesOf } from '#lib/server/dictionary.ts';
import { serveListDownload } from '#lib/server/route.ts';
import type { EntryGenerator, RequestHandler } from './$types';

// An endpoint does not inherit the layout's page options.
export const prerender = true;

export const entries: EntryGenerator = () => entriesOf(localePages => localePages.pageEntries.vocabFrequencyDownload());

/** One most common words list's words, as a file for Anki or a spreadsheet (#295), beside the list's page. */
export const GET: RequestHandler = ({ params }) => serveListDownload(params, () => ({ type: 'vocabFrequency', top: Number(params.top) }));
