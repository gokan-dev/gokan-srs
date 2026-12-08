import { describe, expect, it } from 'vitest';
import { agentCiWaitProblems, missedEvents, strandedListenerKeys, workflowEvents } from './workflowYaml';

describe('agentCiWaitProblems', () => {
    const call = (args: string) => `after pushing, the CI wait (\`bun \${{ runner.temp }}/pipeline/scripts/ci-wait.ts${args}\`) waits.`;
    const again = ' When it exits 3 ("still running"), run the same command\n   again.';

    it('passes a wait under the cap that is run again', () => {
        expect(agentCiWaitProblems(call(' --timeout 9') + again)).toEqual([]);
    });

    it('refuses the wait #279 ran: the default hour, cut off at 10 minutes', () => {
        expect(agentCiWaitProblems(call('') + again).map(p => p.why)).toEqual([expect.stringContaining('no `--timeout`')]);
    });

    it('refuses a timeout over the cap', () => {
        expect(agentCiWaitProblems(call(' --timeout 45') + again).map(p => p.why)).toEqual([expect.stringContaining('outlasts')]);
    });

    it('refuses a prompt that never says to wait again', () => {
        expect(agentCiWaitProblems(call(' --timeout 9')).map(p => p.why)).toEqual([expect.stringContaining('exits 3')]);
    });

    it('leaves a workflow step alone: it has no cap', () => {
        expect(agentCiWaitProblems('bun "$RUNNER_TEMP/pipeline/scripts/ci-wait.ts" --sha "$SHA" --timeout 50')).toEqual([]);
    });
});

const events = (text: string) => [...workflowEvents(text)];

describe('workflowEvents', () => {
    it('reads one event written inline', () => {
        expect(events('name: "A"\non: push\njobs:\n')).toEqual(['push']);
    });

    it('reads an inline list', () => {
        expect(events('name: "A"\non: [push, workflow_dispatch]\njobs:\n')).toEqual(['push', 'workflow_dispatch']);
    });

    it('reads a block, past comments, blank lines and nested keys', () => {
        const text = [
            'name: "A"',
            '',
            'on:',
            '  push:',
            '    # tags are left out',
            "    branches: ['**']",
            '    paths:',
            "      - 'apps/**'",
            '',
            '  # no pull_request: see ci.yml',
            '  workflow_dispatch: # by hand',
            '',
            'concurrency:',
            '  group: x',
        ].join('\n');
        expect(events(text)).toEqual(['push', 'workflow_dispatch']);
    });

    it('reads a block ending the file', () => {
        expect(events('on:\n  workflow_run:\n    workflows: ["A"]')).toEqual(['workflow_run']);
    });

    it('reads nothing when there is no `on:`', () => {
        expect(events('name: "A"\nruns:\n  using: composite\n')).toEqual([]);
    });
});

describe('missedEvents', () => {
    it('passes a workflow that runs on one of several accepted events', () => {
        expect(missedEvents(new Set(['push', 'pull_request']), new Set(['push', 'workflow_dispatch']))).toBeNull();
    });

    it('names the accepted events a workflow runs on none of', () => {
        expect(missedEvents(new Set(['push', 'pull_request']), new Set(['workflow_dispatch'])))
            .toBe('runs on none of push, pull_request (its `on:` has workflow_dispatch)');
    });

    it('passes when the listener accepts any event', () => {
        expect(missedEvents(new Set(), new Set(['schedule']))).toBeNull();
    });
});

describe('strandedListenerKeys', () => {
    it('passes keys that name a workflow file', () => {
        expect(strandedListenerKeys(['claude-fix-ci.yml'], ['ci.yml', 'claude-fix-ci.yml'])).toEqual([]);
    });

    it('names a key whose listener file is gone', () => {
        expect(strandedListenerKeys(['agent-fix-ci.yml'], ['ci.yml', 'claude-fix-ci.yml'])).toEqual(['agent-fix-ci.yml']);
    });
});
