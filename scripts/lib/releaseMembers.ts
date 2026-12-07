/**
 * A release's members are its tracker's task list (`- [ ] #n`), never every `#number` in its body:
 * 1.77.0's PR was opened with `Closes` for #247 and #296, named in the tracker's prose as out of the
 * release, and merging it would have closed both. A workflow or action reads issue numbers right after
 * the task-list prefix (`] #`); any other `#<digits>` pattern on a line that extracts (grep, sed, jq's
 * scan, match, test, capture) reads them from anywhere, whatever its spelling or flag order.
 */
const EXTRACTS = /\b(?:grep|rg|sed|awk|scan|match|test|capture)\b/;
const LOOSE_ISSUE_PATTERN = /(?<!\]\s)#\(?(?:\[0-9\]|\[\[:digit:\]\]|\\+d)/;

/** The 1-based lines of `text` that read issue numbers from anywhere rather than from a task list. */
export function looseIssueReadLines(text: string): number[] {
    return text.split('\n').flatMap((line, i) => (EXTRACTS.test(line) && LOOSE_ISSUE_PATTERN.test(line) ? [i + 1] : []));
}
