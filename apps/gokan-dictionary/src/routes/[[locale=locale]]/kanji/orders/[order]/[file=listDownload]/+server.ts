import { entriesOf } from '#lib/server/dictionary.ts';
import { serveListDownload } from '#lib/server/route.ts';
import type { EntryGenerator, RequestHandler } from './$types';

// An endpoint does not inherit the layout's page options.
export const prerender = true;

export const entries: EntryGenerator = () => entriesOf(localePages => localePages.pageEntries.kanjiOrderDownload());

/** One kanji order's files for Anki or a spreadsheet, beside its page: every word step by step (#295), and its recommended deck (#321). */
export const GET: RequestHandler = ({ params }) => serveListDownload(params, localePages => localePages.kanjiOrderList(params.order, params.file));
