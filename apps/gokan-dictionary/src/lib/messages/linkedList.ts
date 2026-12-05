// Joining links into a list in a sentence, for every catalog (./en.ts, ./zh-hans.ts). Apart from
// ./index.ts, which imports the catalogs: a catalog importing a value back from it would load it
// half-built.

import type { LinkedText } from './index';

/** Links in a sentence, joined as a list in the catalog's language: `between` the first ones, `last` before the final one ("A", "A and B", "A, B and C"). */
export function linkedList(links: readonly { label: string; href: string }[], { between, last }: { between: string; last: string }): LinkedText {
    return links.flatMap(({ label, href }, index) => [
        ...(index === 0 ? [] : [index === links.length - 1 ? last : between]),
        { text: label, href },
    ]);
}
