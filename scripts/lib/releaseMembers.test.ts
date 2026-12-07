import { describe, expect, it } from 'vitest';
import { looseIssueReadLines } from './releaseMembers';

describe('looseIssueReadLines', () => {
    it.each([
        ["  | grep -oE '#[0-9]+' | tr -d '#' | sort -u)\""],
        ["  | grep -Eo '#[0-9]+'"],
        ['  | grep -o -E "#[0-9]+"'],
        ["  | grep -oP '#\\d+'"],
        ["  | grep -oE '#[[:digit:]]+'"],
        ['  --jq \'.body | [scan("#[0-9]+")]\''],
        ['  --jq \'.body | [scan("#\\\\d+")]\''],
        ['  jq \'[.body | match("#[0-9]+"; "g").string]\''],
        ["  sed -nE 's/.*#([0-9]+).*/\\1/p'"],
        ['  --jq \'.body | [scan("#([0-9]+)")[0]]\''],
        ["  | grep -oE '#[1-9][0-9]*'"],
        ["  | grep -oE '[#][0-9]+'"],
        ["  | grep -oE '\\] #[0-9]+'"],
        ["  | grep -oE '\\[[ xX]\\] #[0-9]+'"],
    ])('refuses a read from anywhere: %s', line => {
        expect(looseIssueReadLines(`run: |\n${line}\n`)).toEqual([2]);
    });

    it('refuses a pattern on the line after a continuation, reported at the command\'s first line', () => {
        expect(looseIssueReadLines("run: |\n  | grep -oE \\\n    '#[0-9]+' | sort -u\n")).toEqual([2]);
    });

    it.each([
        ["  | grep -oE '^- \\[[ xX]\\] #[0-9]+' | grep -oE '[0-9]+' | sort -u)\""],
        ['  printf \'%s\\n\' "$body" | grep -qE "^- \\[[ xX]\\] #$ISSUE([^0-9]|$)" || continue'],
        ['  ids() { grep -oE "^- \\\\[$1\\\\] #[0-9]+" | grep -oE \'[0-9]+\' | tr \'\\n\' \' \' || true; }'],
        ['  description: \'"on-request" (rendered by its server, #209)\''],
        ['  closes="$(for m in $members; do echo "Closes #$m"; done)"'],
    ])('accepts a task-list read or a mere mention: %s', line => {
        expect(looseIssueReadLines(`run: |\n${line}\n`)).toEqual([]);
    });
});
