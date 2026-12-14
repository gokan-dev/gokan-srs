/**
 * A headless Chrome driven over the DevTools protocol with Bun's own WebSocket: Playwright's
 * transports do not work under Bun on Windows, and this needs nothing installed. Shared by
 * scripts/check-layout.ts (a tab per viewport, in its own browser context) and
 * scripts/check-lighthouse.ts (one tab in the default context, so the localStorage it seeds is the
 * storage Lighthouse then audits over `--port`), and scripts/readme-screenshots.ts (a desktop tab,
 * or a phone-wide one for the dictionary home page's stills, at twice the pixel density, its clock
 * pinned and analytics blocked).
 *
 * Chrome is found at the usual paths, or at CHROME_PATH.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

/** The keys `press` knows, with their virtual key codes. */
const KEY_CODES = { Tab: 9, Enter: 13, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 } as const;
/** The text a key types: without it Chrome sends no keypress, and Enter does not activate a button. */
const KEY_TEXT: Partial<Record<KeyName, string>> = { Enter: '\r' };
export type KeyName = keyof typeof KEY_CODES;

interface Message { id?: number; result?: unknown; error?: { message: string } }

export interface Tab {
    evaluate<T>(expression: string): Promise<T>;
    until(condition: string, what: string, timeout?: number): Promise<void>;
    goto(url: string, readyText: string): Promise<void>;
    /** Reloads the page as the browser's reload does (its scroll restored), then waits for `readyText`. */
    reload(readyText: string): Promise<void>;
    /** Clicks the first button, summary or link whose text starts with `text`. */
    click(text: string): Promise<void>;
    /** Sets the viewport, keeping the page and its storage (a smaller phone's first screen). */
    resize(width: number, height: number): Promise<void>;
    /** Moves a real mouse pointer to a viewport point: `:hover` and pointer events as a learner's mouse gives them. */
    mouseMove(x: number, y: number): Promise<void>;
    /**
     * Presses and releases a key on the focused element, as a keyboard does (`ArrowRight`),
     * then waits `settleMs` (300 by default) for the page to react.
     */
    press(key: KeyName, settleMs?: number): Promise<void>;
    /** Types text into the focused element as an IME commits it: one input event, no key events. */
    insertText(text: string): Promise<void>;
    /**
     * The whole page as a PNG, past the viewport's bottom too (the mockup stage's screenshots), with
     * fixed and sticky-bottom elements at the page's bottom as a reader scrolled to the end sees them,
     * or with `viewportOnly` what the viewport shows (the README's shots and GIF frames). While a whole
     * page is taken, viewport units (`vh`, `dvh`) and fixed overlays measure the whole page.
     */
    screenshot(viewportOnly?: boolean): Promise<Uint8Array>;
    /** Emulates `prefers-color-scheme` (the dictionary's dark theme follows it). */
    colorScheme(scheme: 'light' | 'dark'): Promise<void>;
    /** Runs `source` in every document this tab opens from now on, before the page's own scripts. */
    beforeEachDocument(source: string): Promise<void>;
    /** Fails every request whose URL matches one of `patterns` (`*` wildcards), as an ad blocker would. */
    blockUrls(patterns: readonly string[]): Promise<void>;
    /** Runs the page in an IANA time zone (`UTC`), whatever the machine's. */
    timezone(id: string): Promise<void>;
    close(): Promise<void>;
}

export interface TabOptions {
    /** Device pixels per CSS pixel: 2 renders a retina screenshot. 1 by default. */
    scale?: number;
    /** Emulates a phone (touch, the mobile viewport rules). True by default, as check:layout measures. */
    mobile?: boolean;
}

export interface Chrome {
    /** The DevTools port Lighthouse connects to with `--port`. */
    debugPort: number;
    /** A tab in its own browser context by default; `isolated: false` shares the default context's storage. */
    openTab(width: number, height: number, isolated?: boolean, options?: TabOptions): Promise<Tab>;
    kill(): Promise<void>;
}

export async function launchChrome(): Promise<Chrome> {
    const chromePath = CHROME_CANDIDATES.find(candidate => candidate && existsSync(candidate));
    if (!chromePath) throw new Error('No Chrome or Chromium found. Install one, or set CHROME_PATH.');

    const profile = mkdtempSync(join(tmpdir(), 'gokan-chrome-'));
    const debugPort = 9300 + Math.floor(Math.random() * 500);
    const chrome = spawn(chromePath, [
        '--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--no-first-run',
        '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--no-sandbox', 'about:blank',
    ], { stdio: 'ignore' });
    const startup: { error: Error | null } = { error: null };
    chrome.once('error', error => { startup.error = error; });

    async function cleanUp(): Promise<void> {
        // Chrome holds its profile until it has exited (on Windows, a moment after the kill).
        if (chrome.exitCode === null && chrome.signalCode === null) {
            const exited = new Promise(resolve => chrome.once('exit', resolve));
            chrome.kill();
            await Promise.race([exited, sleep(5000)]);
        }
        try {
            rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
        } catch {
            console.warn(`[chrome] could not remove the temporary profile ${profile}`);
        }
    }

    // A cold CI runner can take well over 20 s to bring Chrome up: the old 20 s wait failed the
    // v1.25.0-rc.2 Lighthouse run with Chrome still starting, on a commit that passed twice (#134).
    // A Chrome that exits will never answer, so that fails at once instead of after the wait.
    const deadline = Date.now() + 60_000;
    let socketUrl: string | null = null;
    while (!socketUrl) {
        const failure = startup.error ? `could not start (${startup.error.message})`
            : chrome.exitCode !== null || chrome.signalCode !== null ? `exited (${chrome.exitCode ?? chrome.signalCode}) before opening its debugging port`
            : Date.now() > deadline ? 'did not open its debugging port within 60 s'
            : null;
        if (failure) {
            await cleanUp();
            throw new Error(`Chrome ${failure} (${chromePath}).`);
        }
        try {
            const version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json() as { webSocketDebuggerUrl: string };
            socketUrl = version.webSocketDebuggerUrl;
        } catch {
            await sleep(250);
        }
    }

    const socket = new WebSocket(socketUrl);
    await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
    let nextId = 0;
    const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
    socket.addEventListener('message', event => {
        const message = JSON.parse(String(event.data)) as Message;
        if (message.id === undefined) return;
        const waiter = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) waiter?.reject(new Error(message.error.message));
        else waiter?.resolve(message.result);
    });
    function send<T>(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<T> {
        const id = ++nextId;
        socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
        return new Promise((resolve, reject) => pending.set(id, { resolve: value => resolve(value as T), reject }));
    }

    async function openTab(width: number, height: number, isolated = true, options: TabOptions = {}): Promise<Tab> {
        const metrics = { deviceScaleFactor: options.scale ?? 1, mobile: options.mobile ?? true };
        const context = isolated ? (await send<{ browserContextId: string }>('Target.createBrowserContext')).browserContextId : undefined;
        const { targetId } = await send<{ targetId: string }>('Target.createTarget', { url: 'about:blank', ...(context ? { browserContextId: context } : {}) });
        const { sessionId } = await send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true });
        await send('Page.enable', {}, sessionId);
        await send('Emulation.setDeviceMetricsOverride', { width, height, ...metrics }, sessionId);

        const evaluate = async <T>(expression: string): Promise<T> => {
            const { result } = await send<{ result: { value: T } }>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
            return result.value;
        };
        const until = async (condition: string, what: string, timeout = 30000): Promise<void> => {
            const end = Date.now() + timeout;
            while (Date.now() < end) {
                if (await evaluate<boolean>(`(() => { try { return Boolean(${condition}); } catch { return false; } })()`)) return;
                await sleep(200);
            }
            throw new Error(`timed out waiting for ${what}`);
        };
        const goto = async (url: string, readyText: string): Promise<void> => {
            await send('Page.navigate', { url }, sessionId);
            await until(`document.readyState === 'complete' && document.body.innerText.includes(${JSON.stringify(readyText)})`, `"${readyText}" on ${url}`);
            await sleep(300);
        };
        const reload = async (readyText: string): Promise<void> => {
            // A mark on the old document, so the wait is for the new one, not the page being left.
            await evaluate<void>('void (window.__gokanReloading = true)');
            await send('Page.reload', {}, sessionId);
            await until(`window.__gokanReloading === undefined && document.readyState === 'complete' && document.body.innerText.includes(${JSON.stringify(readyText)})`, `"${readyText}" after a reload`);
            await sleep(300);
        };
        const click = async (text: string): Promise<void> => {
            const clicked = await evaluate<boolean>(`(() => {
                const el = [...document.querySelectorAll('button, summary, a')].find(e => e.textContent.trim().startsWith(${JSON.stringify(text)}));
                if (!el) return false;
                el.click();
                return true;
            })()`);
            if (!clicked) throw new Error(`nothing to click named "${text}"`);
            await sleep(400);
        };
        // The viewport `resize` last set, which a whole-page screenshot puts back once it is taken.
        const viewport = { width, height };
        const resize = async (w: number, h: number): Promise<void> => {
            await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, ...metrics }, sessionId);
            viewport.width = w;
            viewport.height = h;
            await sleep(300);
        };
        const mouseMove = async (x: number, y: number): Promise<void> => {
            await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sessionId);
        };
        const press = async (key: KeyName, settleMs = 300): Promise<void> => {
            const event = { key, code: key, windowsVirtualKeyCode: KEY_CODES[key], nativeVirtualKeyCode: KEY_CODES[key] };
            const text = KEY_TEXT[key];
            await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event, ...(text ? { text } : {}) }, sessionId);
            await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event }, sessionId);
            if (settleMs > 0) await sleep(settleMs);
        };
        const insertText = async (text: string): Promise<void> => {
            await send('Input.insertText', { text }, sessionId);
        };
        const capture = async (): Promise<Uint8Array> => {
            const { data } = await send<{ data: string }>('Page.captureScreenshot', { format: 'png' }, sessionId);
            return Uint8Array.from(Buffer.from(data, 'base64'));
        };
        const screenshot = async (viewportOnly = false): Promise<Uint8Array> => {
            const pageHeight = viewportOnly ? 0 : await evaluate<number>('document.documentElement.scrollHeight');
            if (pageHeight <= viewport.height) return capture();
            // The viewport is made as tall as the page, then put back. A capture past the viewport
            // (`captureBeyondViewport`) keeps it one screen tall, so a fixed or sticky-bottom element
            // (the app's phone tab bar) was drawn where the first screen ends, in the middle of a long
            // mockup, never at its bottom (#328).
            await send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: pageHeight, ...metrics }, sessionId);
            try {
                await evaluate<boolean>('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
                return await capture();
            } finally {
                await send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height, ...metrics }, sessionId);
            }
        };
        const colorScheme = async (scheme: 'light' | 'dark'): Promise<void> => {
            await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }, sessionId);
            await sleep(200);
        };
        const beforeEachDocument = async (source: string): Promise<void> => {
            await send('Page.addScriptToEvaluateOnNewDocument', { source }, sessionId);
        };
        const blockUrls = async (patterns: readonly string[]): Promise<void> => {
            await send('Network.enable', {}, sessionId);
            await send('Network.setBlockedURLs', { urls: patterns }, sessionId);
        };
        const timezone = async (id: string): Promise<void> => {
            await send('Emulation.setTimezoneOverride', { timezoneId: id }, sessionId);
        };
        const close = async (): Promise<void> => {
            if (context) await send('Target.disposeBrowserContext', { browserContextId: context });
            else await send('Target.closeTarget', { targetId });
        };
        return { evaluate, until, goto, reload, click, resize, mouseMove, press, insertText, screenshot, colorScheme, beforeEachDocument, blockUrls, timezone, close };
    }

    async function kill(): Promise<void> {
        socket.close();
        await cleanUp();
    }

    return { debugPort, openTab, kill };
}
