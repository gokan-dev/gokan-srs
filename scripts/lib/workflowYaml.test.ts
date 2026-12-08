import { describe, expect, it } from 'vitest';
import { agentCiWaitProblems, missedEvents, strandedListenerKeys, workflowEvents } from './workflowYaml';

describe('agentCiWaitProblems', () => {
    const env = '      - name: Run Claude\n        with:\n          settings: \'{"env": {"BASH_DEFAULT_TIMEOUT_MS": "600000"}}\'\n          prompt: |\n';
    const call = (args: string, path = '${{ runner.temp }}') => `after pushing, the CI wait (\`bun ${path}/pipeline/scripts/ci-wait.ts${args}\`) waits.`;
    const again = ' When it exits 3 ("still running"), run the same command\n   again.';
    const whys = (text: string) => agentCiWaitProblems(text).map(p => p.why);

    it('passes a wait under the cap that is run again, in a step whose commands get 10 minutes', () => {
        expect(agentCiWaitProblems(env + call(' --timeout 8') + again)).toEqual([]);
        expect(agentCiWaitProblems(env + call(' --sha "$SHA" --timeout 8') + again)).toEqual([]);
    });

    it('refuses the wait #279 ran: the default hour, cut off at 10 minutes', () => {
        expect(whys(env + call('') + again)).toEqual([expect.stringContaining('no `--timeout`')]);
    });

    it('refuses a timeout with no room under the cap', () => {
        expect(whys(env + call(' --timeout 9') + again)).toEqual([expect.stringContaining('no room')]);
    });

    it('refuses a call nothing after says to wait again, each call on its own', () => {
        expect(whys(env + call(' --timeout 8'))).toEqual([expect.stringContaining('exits 3')]);
        expect(whys(env + call(' --timeout 8') + again + call(' --timeout 8'))).toEqual([expect.stringContaining('exits 3')]);
    });

    it('refuses a step that leaves a command its 2-minute default', () => {
        expect(whys(call(' --timeout 8') + again)).toEqual([expect.stringContaining('BASH_DEFAULT_TIMEOUT_MS')]);
        expect(whys(env.replace('600000', '120000') + call(' --timeout 8') + again)).toEqual([expect.stringContaining('BASH_DEFAULT_TIMEOUT_MS')]);
    });

    it('reads the setting of the step that holds the call, not another step', () => {
        const elsewhere = `${env}            setup\n      - name: Run Claude\n        with:\n          prompt: |\n`;
        expect(whys(elsewhere + call(' --timeout 8') + again)).toEqual([expect.stringContaining('BASH_DEFAULT_TIMEOUT_MS')]);
    });

    it('reads a prompt that names the runner temp as its shell does, quoted or not', () => {
        expect(whys(env + call('', '$RUNNER_TEMP') + again)).toEqual([expect.stringContaining('no `--timeout`')]);
        expect(whys(`${env}the wait (\`bun "$RUNNER_TEMP/pipeline/scripts/ci-wait.ts"\`) waits.${again}`)).toEqual([expect.stringContaining('no `--timeout`')]);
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
