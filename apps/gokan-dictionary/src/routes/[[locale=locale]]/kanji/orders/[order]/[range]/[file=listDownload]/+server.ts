import { entriesOf } from '#lib/server/dictionary.ts';
import { serveListDownload } from '#lib/server/route.ts';
import type { EntryGenerator, RequestHandler } from './$types';

// An endpoint does not inherit the layout's page options.
export const prerender = true;

export const entries: EntryGenerator = () => entriesOf(localePages => localePages.pageEntries.kanjiRangeDownload());

/** One range of a kanji order's steps as files for Anki or a spreadsheet, beside its page: its words step by step (#295), and its steps of the recommended deck (#321). */
export const GET: RequestHandler = ({ params }) => serveListDownload(params, localePages => localePages.kanjiRangeList(params.order, params.range, params.file));
