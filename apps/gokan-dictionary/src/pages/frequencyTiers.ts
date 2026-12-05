// How a most common words list is named and linked wherever a page points to one: the list page's
// earlier and other lists, and the tiles on the vocabulary index and the lists' hub. One place, so
// no two pages label a tier differently.

import type { FrequencyTier } from '../lib/frequencyLists';
import type { FrequencyTierCount } from '../lib/pageProps';
import type { PageLocale } from './pageLocale';

/** A link to a list, by its name (Top 1,000). */
export function tierLink({ urls, messages }: Pick<PageLocale, 'urls' | 'messages'>, tier: FrequencyTier): { label: string; href: string } {
    return { label: messages.frequencyLists.tierLabel(tier.top), href: urls.vocabFrequencyPath(tier.top) };
}

/** A list's tile: its name, and how many words it holds at which ranks. The hub adds a blurb. */
export function tierTile({ urls, messages }: Pick<PageLocale, 'urls' | 'messages'>, tier: FrequencyTierCount): { href: string; title: string; meta: string } {
    return { href: urls.vocabFrequencyPath(tier.top), title: messages.frequencyLists.tierLabel(tier.top), meta: messages.frequencyLists.tierMeta(tier.first, tier.top, tier.count) };
}
