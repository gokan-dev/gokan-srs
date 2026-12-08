// What the conventions check reads of a GitHub Actions workflow, without a YAML parser: the
// workflows here use a handful of forms, and each is pinned by workflowYaml.test.ts.

const ON_INLINE = /^on:[ \t]*([^\s#].*?)\s*$/m;
const ON_BLOCK = /^on:[ \t]*(?:#.*)?\n((?:(?:[ \t]+.*|[ \t]*#.*)?\n)*)/m;

/** The events in a workflow's top-level `on:`: one event (`on: push`), a list (`on: [a, b]`) or a block of keys. */
export function workflowEvents(text: string): Set<string> {
    const inline = ON_INLINE.exec(text);
    if (inline) return new Set(inline[1].replace(/^\[|\]$/g, '').split(',').map(e => e.trim()).filter(Boolean));
    const block = ON_BLOCK.exec(`${text}\n`);
    return new Set(block ? [...block[1].matchAll(/^ {2}([\w-]+):/gm)].map(m => m[1]) : []);
}

/**
 * Why a listener never fires for a watched workflow that runs on none of the events it accepts, or
 * null when it runs on at least one. Accepting several (`push` or `pull_request`) needs only one.
 */
export function missedEvents(accepted: ReadonlySet<string>, runsOn: ReadonlySet<string>): string | null {
    if (accepted.size === 0 || [...accepted].some(event => runsOn.has(event))) return null;
    return `runs on none of ${[...accepted].join(', ')} (its \`on:\` has ${[...runsOn].join(', ') || 'nothing'})`;
}

/**
 * The listener file names an event list is declared for that no workflow file has: a list keyed by
 * a renamed listener checks its events against nothing, and the rule would pass everything.
 */
export function strandedListenerKeys(declared: Iterable<string>, workflowFiles: Iterable<string>): string[] {
    const files = new Set(workflowFiles);
    return [...declared].filter(key => !files.has(key));
}

/**
 * The longest CI wait one agent command may ask for. An agent's command is cut off at 10 minutes at
 * most (and at 2 by default), and a wait killed partway left #279's runs ending with CI pending and
 * no PR. A minute under the cap, since a red CI near the deadline still settles and fetches its logs.
 */
export const AGENT_CI_WAIT_MINUTES = 8;
/** What an agent step sets so a command run with no timeout of its own gets the whole 10 minutes. */
export const AGENT_COMMAND_TIMEOUT_MS = 600_000;
/**
 * The CI wait in an agent's prompt: `${{ runner.temp }}` (an expression only YAML text has, never a
 * step's shell) anywhere, or `$RUNNER_TEMP` inside a backticked `bun ...` command, the prompts' way
 * of writing one. A workflow step's own wait (`bun "$RUNNER_TEMP/..."`) has no cap and is left alone.
 * The arguments are the rest of the backticked command.
 */
const AGENT_CI_WAIT = /(`bun\s+"?)?(\$\{\{\s*runner\.temp\s*\}\}|\$\{?RUNNER_TEMP\}?)\/pipeline\/scripts\/ci-wait\.ts([^`\n]*)/g;
const TIMEOUT_ARGUMENT = /--timeout\s+(\d+)/;
const WAITS_AGAIN = /exits 3\b[^.]*\bagain\b/;
/** In the action's `settings` JSON (`"env": {"BASH_DEFAULT_TIMEOUT_MS": "600000"}`) or a YAML map. */
const COMMAND_TIMEOUT = /["']?BASH_DEFAULT_TIMEOUT_MS["']?\s*:\s*["']?(\d+)/;
const STEP_START = /^\s*- (?:name|uses|id|run):/gm;

/** The step a position in a workflow is in: from its `- name:` (or other first key) line on. */
function stepAt(text: string, index: number): string {
    let start = 0;
    for (const m of text.matchAll(STEP_START)) {
        if (m.index > index) break;
        start = m.index;
    }
    const next = [...text.slice(index).matchAll(STEP_START)][0];
    return text.slice(start, next ? index + next.index : text.length);
}

/**
 * Where an agent prompt runs the CI wait so that it outlasts the agent's command cap: no
 * `--timeout`, one above AGENT_CI_WAIT_MINUTES, no word after the call on running it again when it
 * exits 3 (still running), or an agent step that leaves a command's default timeout at 2 minutes. Each
 * as the index of the call and why.
 */
export function agentCiWaitProblems(text: string): { index: number; why: string }[] {
    const problems: { index: number; why: string }[] = [];
    const calls = [...text.matchAll(AGENT_CI_WAIT)].filter(call => call[2].startsWith('${{') || call[1] !== undefined);
    for (const [n, call] of calls.entries()) {
        const timeout = TIMEOUT_ARGUMENT.exec(call[3]);
        const minutes = timeout ? Number(timeout[1]) : undefined;
        if (minutes === undefined) problems.push({ index: call.index, why: `no \`--timeout\`: the default hour is cut off at 10 minutes. Pass \`--timeout ${AGENT_CI_WAIT_MINUTES}\`.` });
        else if (minutes > AGENT_CI_WAIT_MINUTES) problems.push({ index: call.index, why: `\`--timeout ${minutes}\` leaves no room under the agent's 10-minute command cap. Pass at most ${AGENT_CI_WAIT_MINUTES}.` });
        // What the prompt says after this call, up to the next one: each call is told to wait again.
        const after = text.slice(call.index, calls[n + 1]?.index ?? text.length).replace(/\s+/g, ' ');
        if (!WAITS_AGAIN.test(after)) {
            problems.push({ index: call.index, why: 'nothing after it says to run the wait again when it exits 3 ("still running"), so the agent ends its run with CI pending.' });
        }
        // The setting belongs to the step whose prompt holds the call, not to any step of the file.
        const commandTimeout = COMMAND_TIMEOUT.exec(stepAt(text, call.index));
        if (!commandTimeout || Number(commandTimeout[1]) < AGENT_COMMAND_TIMEOUT_MS) {
            problems.push({ index: call.index, why: `its agent step does not set \`BASH_DEFAULT_TIMEOUT_MS\` to ${AGENT_COMMAND_TIMEOUT_MS} (\`settings: '{"env": {"BASH_DEFAULT_TIMEOUT_MS": "${AGENT_COMMAND_TIMEOUT_MS}"}}'\`): a command run without a timeout of its own is cut off at 2 minutes, before the wait can exit 3.` });
        }
    }
    return problems;
}
