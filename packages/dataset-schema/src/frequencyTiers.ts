// The most common words lists' sizes, read by the dictionary (its /vocab/common/top-N/ lists) and the
// app (the welcome page's sentence about them), so the app cannot name a list the dictionary does
// not build. No import of its own: the dictionary's params.ts reaches it under Node, through
// lib/frequencyLists.ts and this package's `./frequency-tiers` export, which resolves no
// extensionless import.

/**
 * Each list's last rank, in order: round sizes of `frequencyTop`'s (the dictionary's
 * lib/frequencyLists.test.ts holds them so), as the approved mockups drew them. They stop at 10,000:
 * past it a list would hold words a learner meets rarely, and a learner who wants them is better
 * served by a book's order.
 */
export const FREQUENCY_TIERS = [1_000, 2_000, 5_000, 10_000] as const;
