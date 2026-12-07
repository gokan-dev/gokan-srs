/**
 * A release's members are its tracker's task list (`- [ ] #n`), never every `#number` in its body:
 * 1.77.0's PR was opened with `Closes` for #247 and #296, named in the tracker's prose as out of the
 * release, and merging it would have closed both. A workflow or action reads issue numbers right after
 * the full task-list prefix, anchored at a line's start (`^- \[[ xX]\] #`, or `^- \\[$1\\] #` in a
 * helper that takes the box as an argument); any other `#<digits>` pattern on a command that extracts
 * (grep, sed, jq's scan, match, test, capture) reads them from anywhere, whatever its spelling, flag
 * order or line breaks. A bare `] #`, or a box without the `^- ` before it, is not the prefix: it
 * matches a `] #n` or an inline `[x] #n` anywhere in the prose.
 */
const EXTRACTS = /\b(?:grep|rg|sed|awk|scan|match|test|capture)\b/;
const TASK_PREFIX = String.raw`\^-(?: |\\s)\\{1,2}\[(?:\[ xX\]|\$1)\\{1,2}\]\s`;
const LOOSE_ISSUE_PATTERN = new RegExp(
    String.raw`(?<!${TASK_PREFIX})(?:#|\[#\])\(?(?:\[[01]-9\]|\[\[:digit:\]\]|\\+d)`,
);

/** `text`'s commands, `\`-continued lines joined, each with the 1-based line it starts on. */
function commands(text: string): { line: number; command: string }[] {
    const result: { line: number; command: string }[] = [];
    let pending: { line: number; command: string } | undefined;
    text.split('\n').forEach((line, i) => {
        const continued = /\\\s*$/.test(line);
        const part = continued ? line.replace(/\\\s*$/, ' ') : line;
        pending = pending ? { line: pending.line, command: pending.command + part } : { line: i + 1, command: part };
        if (continued) return;
        result.push(pending);
        pending = undefined;
    });
    if (pending) result.push(pending);
    return result;
}

/** The 1-based lines of `text` that read issue numbers from anywhere rather than from a task list. */
export function looseIssueReadLines(text: string): number[] {
    return commands(text).flatMap(({ line, command }) =>
        EXTRACTS.test(command) && LOOSE_ISSUE_PATTERN.test(command) ? [line] : [],
    );
}
