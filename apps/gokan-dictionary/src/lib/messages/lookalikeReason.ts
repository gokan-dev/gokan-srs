// A look-alike's reason line (#352) as a catalog's `LinkedText`. The line itself is built in
// @gokan/dataset-schema, for every language: English by `lookalikeEnglishRuns` (./en.ts, worded once for
// both apps), another catalog's by `lookalikeLine` over its own words for each part (./zh-hans.ts), so
// the joiner and the order are written once. Apart from ./index.ts, as ./linkedList.ts.

import type { LookalikeRun } from '@gokan/dataset-schema';
import type { LinkedText } from './index';

/** A Japanese run of a part's words, which are in the catalog's language. */
export const japanese = (text: string): LookalikeRun => ({ text, ja: true });

/** The line's runs as the page renders them, each Japanese run marked `lang="ja"`. */
export const lookalikeLinkedText = (runs: readonly LookalikeRun[]): LinkedText => runs.map(run => (run.ja ? { text: run.text, lang: 'ja' } : run.text));
