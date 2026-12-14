/**
 * Captures the README's images from a deployed site (production by default), issue #248, and the
 * dictionary home page's app stills (issue #336).
 *
 *   bun scripts/readme-screenshots.ts [--site https://gokan-srs.com] [--only <file>] [--force]
 *
 * Every shot is taken in a desktop tab (the home page's stills at a phone's width) at twice the
 * pixel density, its clock pinned to UNTIL, in UTC, with analytics blocked (a run is not a
 * visit). The app's shots show one learner, built by simulating six weeks of study
 * (scripts/lib/readmeLearner.ts) and seeded before the app loads.
 *
 * An image is rewritten only when it shows something else than the committed one: each image's
 * fingerprint is kept in ressources/readme-shots.json and compared with a tolerance
 * (scripts/lib/readmeImages.ts), so a run against an unchanged site changes no file. The workflow
 * (.github/workflows/readme-screenshots.yml) opens a PR when one did.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { headwordOf, kanaToRomaji, type FrequencyIndex, type GrammarChapter, type GrammarExample, type GrammarPoint, type Vocabulary } from '@gokan/dataset-schema';
import { publishedDatasetReader } from '@gokan/dataset-schema/published-dataset';
import type { UserSettings } from '../apps/gokan-srs/src/models/user.model';
import { isRecord } from './lib/actions';
import { launchChrome, type Chrome, type Tab } from './lib/chrome';
import { afterMorningReadings, buildLearner, type LearnerInputs, type StoredLearner } from './lib/readmeLearner';
import { SHOTS as SHOT_PLANS, type ShotName, type ShotPlan } from './lib/readmeShots';
import { pickAnswer, typedGloss, type WordAnswer } from './lib/readmeAnswers';
import { alignCloze } from './lib/readmeCloze';
import { decodePng, describeDifference, encodeGif, fingerprint, sameImage, type TimedFrame } from './lib/readmeImages';

const OUT = 'ressources';
const MANIFEST = join(OUT, 'readme-shots.json');
/** The moment every shot is taken at: the learner's last study day was the evening before. */
const UNTIL = new Date('2026-12-01T09:00:00Z');
const VIEWPORT = { width: 1280, height: 720 };
/** A review card with its feedback under it: taller than a still, so the feedback is in the frame. */
const GIF_VIEWPORT = { width: 1280, height: 900 };
/**
 * The dictionary home page's stills: the app's phone layout (the width alone gives it), viewport
 * only, so a shot never reaches the footer and its version. 780 x 1688 at STILL_SCALE.
 */
const PHONE_VIEWPORT = { width: 390, height: 844 };
/** Retina stills, and GIF frames at the CSS size: a GIF at twice the pixels is four times the bytes. */
const STILL_SCALE = 2;
const GIF_SCALE = 1;
const ANALYTICS = ['*cloud.umami.is*'];

type Scheme = 'light' | 'dark';

/** What a shot's steps work with. */
interface Scene {
    tab: Tab;
    origin: string;
    /** Keeps what the viewport shows now as a GIF frame, shown for `delay` ms. */
    frame: (delay: number) => Promise<void>;
    answers: Answers;
}

/** What the learner would answer, from the published dataset. */
interface Answers {
    /**
     * A studied word, by the headword its card shows and what the card asks: the reading or the
     * meaning to type. Two words may share a headword (方, かた and ほう): the card's text then says
     * which one it is, or the answer is not known.
     */
    word(headword: string, asks: 'reading' | 'meaning', cardText: string): string | undefined;
    /** A grammar card's blanks, from its English cue and its fixed runs and blanks (null): each blank as the words typed into it. */
    cloze(cue: string, parts: readonly (string | null)[]): string[][] | undefined;
}

/** How a shot of scripts/lib/readmeShots.ts is taken. */
interface ShotSteps {
    /** Settings this shot's learner studies under, over the learner's own. */
    settings?: Partial<UserSettings>;
    /**
     * The learner answered every due reading this morning but this many (afterMorningReadings):
     * a session asks every reading before any meaning, so only then does it reach a meaning card.
     */
    readingsLeft?: number;
    /** The viewport, when not the desktop one of its kind (VIEWPORT, GIF_VIEWPORT). */
    viewport?: { width: number; height: number };
    /** The viewport's height, when the page's subject does not fit the default. */
    height?: number;
    /** Reaches what the shot shows; a GIF's steps keep their frames. */
    run: (scene: Scene) => Promise<void>;
}

type Shot = ShotPlan & ShotSteps;

/** The word the search GIF looks up and adds: common, and outside the learner's first 300 KKLC kanji. */
const SEARCHED_WORD = { romaji: 'neko', headword: '猫' };
/** Past the header search's debounce (SearchBar's 300ms), with room for the search itself to start. */
const SEARCH_SETTLE_MS = 500;
/** Cards the grammar GIF answers. */
const GIF_CARDS = 3;
/** Cards the vocabulary GIF answers: its one reading, then a meaning in a sentence. */
const VOCAB_GIF_CARDS = 2;

/** Scrolls a heading of the page to the top of the frame, under the header when the header stays on screen. */
async function scrollToHeading(tab: Tab, heading: string): Promise<void> {
    await tab.until(`[...document.querySelectorAll('h2')].some(h => h.textContent.trim() === ${JSON.stringify(heading)})`, `the ${heading} heading`);
    await tab.evaluate<void>(`(() => {
        const heading = [...document.querySelectorAll('h2')].find(h => h.textContent.trim() === ${JSON.stringify(heading)});
        const bar = document.querySelector('header');
        const header = bar && ['sticky', 'fixed'].includes(getComputedStyle(bar).position) ? bar.getBoundingClientRect().height : 0;
        window.scrollTo(0, heading.getBoundingClientRect().top + window.scrollY - header - 32);
    })()`);
    await sleep(400);
}

/** The hub, with its Listening covers checked hidden. */
async function openHub({ tab, origin }: Scene): Promise<void> {
    await tab.goto(`${origin}/`, 'Start review');
    // HIDDEN keeps the covers out only while its selector fits the hub's markup: once the
    // row has its best match (its covers are in), no image of it may show, or the shot stops.
    await tab.until(`document.body.innerText.includes('Best match')`, 'the Listening row');
    const shown = await tab.evaluate<number>(`[...document.querySelectorAll('main section')]
        .filter(section => section.querySelector('a[href="/listening"]'))
        .flatMap(section => [...section.querySelectorAll('img')])
        .filter(img => img.getClientRects().length > 0).length`);
    if (shown > 0) throw new Error(`the hub shows ${shown} Listening cover(s): HIDDEN no longer fits its markup`);
}

/** The grammar library grouped by family, as the README describes it: near-synonyms side by side. */
async function openGrammarFamilies({ tab, origin }: Scene): Promise<void> {
    await tab.goto(`${origin}/grammar/browse`, 'N5');
    await tab.click('Family');
    await tab.until(`document.body.innerText.includes('Compare when to use each')`, 'the families');
}

/** The statistics at the knowledge curve and JLPT coverage, the charts the README names first. */
async function openKnowledge({ tab, origin }: Scene): Promise<void> {
    await tab.goto(`${origin}/stats`, 'Vocabulary');
    await scrollToHeading(tab, 'Knowledge');
}

const STEPS: Record<ShotName, ShotSteps> = {
    // Down to the week's activity chart under the cards.
    'gokan-srs-hub': { height: 960, run: openHub },
    'gokan-srs-vocab-quiz': {
        // One reading card, then meaning cards asked in a sentence (the README's two schedules).
        // Production asks from English, which the GIF would have to reverse-look-up.
        settings: { enableProductionQuiz: false, meaningContextThresholdPoints: 0 },
        readingsLeft: 1,
        run: async scene => {
            const { tab, origin, frame } = scene;
            await tab.goto(`${origin}/`, 'Start review');
            await frame(1200);
            await tab.click('Start review');
            for (let card = 0; card < VOCAB_GIF_CARDS; card++) await answerVocabCard(scene);
        },
    },
    'gokan-quiz-grammar-clauze': {
        run: async scene => {
            const { tab, origin, frame } = scene;
            await tab.goto(`${origin}/`, 'Start review');
            await frame(1200);
            await tab.evaluate<void>(`[...document.querySelectorAll('button')].filter(b => b.textContent.trim().startsWith('Start review'))[1].click()`);
            for (let card = 0; card < GIF_CARDS; card++) await answerGrammarCard(scene);
        },
    },
    'gokan-srs-search-and-learn': {
        run: async ({ tab, origin, frame }) => {
            await tab.goto(`${origin}/`, 'Start review');
            await frame(1000);
            await tab.evaluate<void>(`document.querySelector('header input').focus()`);
            // Each character's results once they settle: the panel searches only when typing pauses
            // (SearchBar's 300ms), so a frame taken sooner shows whichever state a slow screenshot let
            // it reach, and the GIF differs on every run.
            for (const [index, character] of [...SEARCHED_WORD.romaji].entries()) {
                await tab.insertText(character);
                await sleep(SEARCH_SETTLE_MS);
                await tab.until(`document.querySelector('#header-search-results [role="status"]') === null`, 'the search to settle');
                await sleep(200);
                await frame(index === SEARCHED_WORD.romaji.length - 1 ? 1600 : 450);
            }
            await tab.until(`document.querySelector('#header-search-results [role="option"]') !== null`, 'search results');
            await tab.evaluate<void>(`document.querySelector('#header-search-results [role="option"]').click()`);
            await tab.until(`location.pathname.startsWith('/vocab/') && document.body.innerText.includes('Learn')`, `${SEARCHED_WORD.headword}'s page`);
            await sleep(600);
            await frame(2000);
            await tab.click('Learn');
            await sleep(800);
            await frame(2500);
        },
    },
    'gokan-srs-grammar-library': { run: openGrammarFamilies },
    'gokan-srs-statistics': { height: 1000, run: openKnowledge },
    'gokan-dictionary-home': {
        run: async ({ tab, origin }) => { await tab.goto(`${origin}/dictionary/`, 'Vocabulary'); },
    },
    'gokan-dictionary-vocab-page': {
        run: async ({ tab, origin }) => { await tab.goto(`${origin}/dictionary/vocab/1358280/`, 'Meanings'); },
    },
    // The same pages at a phone's width, each where it says the most: the hub's top.
    'gokan-home-hub': { viewport: PHONE_VIEWPORT, run: openHub },
    'gokan-home-grammar-library': { viewport: PHONE_VIEWPORT, run: openGrammarFamilies },
    'gokan-home-statistics': { viewport: PHONE_VIEWPORT, run: openKnowledge },
};

const SHOTS: Shot[] = SHOT_PLANS.map(plan => ({ ...plan, ...STEPS[plan.name] }));

// ------------------------------------------------------------------ answering cards

/** Types `text` a character at a time, as a learner does, keeping a frame every character. */
async function typeOut(tab: Tab, frame: Scene['frame'], text: string, delay = 110): Promise<void> {
    for (const character of text) {
        await tab.insertText(character);
        await sleep(30);
        await frame(delay);
    }
}

/**
 * Submits the card's answer and shows the feedback; a correct answer moves on by itself, any other
 * on Continue. Returns once the card has gone (its fields are marked, and the next card's are new),
 * so no keystroke lands in a field about to be replaced.
 */
async function submitAndContinue(tab: Tab, frame: Scene['frame']): Promise<void> {
    await frame(500);
    await tab.evaluate<void>(`document.querySelectorAll('main [data-answer-input]').forEach(input => { input.dataset.readmeAnswered = ''; })`);
    await tab.press('Enter', 0);
    // The feedback is up once the fields lock (a correct answer may move on soon after).
    await tab.until(`[...document.querySelectorAll('main [data-answer-input][data-readme-answered]')].every(input => input.disabled)`, 'the feedback');
    await sleep(150);
    // The feedback grows the card past the frame's foot (a word's meanings, the verdict under them):
    // as a learner scrolls to read it.
    await tab.evaluate<void>(`(() => {
        const card = document.querySelector('main [data-answer-input]').closest('form') ?? document.querySelector('main');
        const overflow = card.getBoundingClientRect().bottom + 24 - window.innerHeight;
        if (overflow > 0) window.scrollBy(0, overflow);
    })()`);
    await sleep(150);
    await frame(2200);
    const waiting = await tab.evaluate<boolean>(`[...document.querySelectorAll('button')].some(b => b.textContent.trim().startsWith('Continue'))`);
    if (waiting) await tab.click('Continue');
    await tab.until(`!document.querySelector('main [data-answer-input][data-readme-answered]')`, 'the next card');
    await tab.evaluate<void>('window.scrollTo(0, 0)');
    await sleep(600);
}

/** The card's word: shown large, or, on a meaning card asked in a sentence, named in its question. */
const CARD_HEADWORD = `document.querySelector('[data-display-headword]') ?? document.querySelector('main h2 span[lang="ja"]')`;

async function answerVocabCard({ tab, frame, answers }: Scene): Promise<void> {
    await tab.until(`document.querySelector('main [data-answer-input]') !== null && (${CARD_HEADWORD}) !== null`, 'a vocabulary card');
    await sleep(400);
    const card = await tab.evaluate<{ headword: string; placeholder: string; text: string }>(`({
        headword: (${CARD_HEADWORD}).textContent.trim(),
        placeholder: document.querySelector('main [data-answer-input]').placeholder,
        text: document.querySelector('main').innerText,
    })`);
    // A reading card's field reads romaji ("Type in romaji or kana"); a meaning card's takes English.
    const asks = card.placeholder.includes('romaji') ? 'reading' : 'meaning';
    const typed = answers.word(card.headword, asks, card.text);
    if (typed === undefined) throw new Error(`no single ${asks} known for the card's word ${card.headword}`);
    await frame(1100);
    await tab.evaluate<void>(`document.querySelector('main [data-answer-input]').focus()`);
    await typeOut(tab, frame, asks === 'reading' ? kanaToRomaji(typed) : typed);
    await submitAndContinue(tab, frame);
}

/** The card's sentence as its fixed runs and its blanks (null), furigana and hint buttons left out. */
const CLOZE_PARTS = `(() => {
    const inputs = [...document.querySelectorAll('main [data-answer-input]')];
    let box = inputs[0].parentElement;
    while (!inputs.every(input => box.contains(input))) box = box.parentElement;
    const parts = [];
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeType === Node.ELEMENT_NODE) { if (node.matches('[data-answer-input]')) parts.push(null); continue; }
        if (node.parentElement.closest('rt, rp, button')) continue;
        const text = node.textContent.trim();
        if (!text) continue;
        if (typeof parts[parts.length - 1] === 'string') parts[parts.length - 1] += text; else parts.push(text);
    }
    return parts;
})()`;

async function answerGrammarCard({ tab, frame, answers }: Scene): Promise<void> {
    // A chapter the learner just finished opens with its review step: read on past it.
    await tab.until(`document.querySelector('main [data-answer-input]') !== null || document.body.innerText.includes('Chapter review')`, 'a grammar card');
    while (await tab.evaluate<boolean>(`document.querySelector('main [data-answer-input]') === null`)) {
        await tab.click('Continue');
        await tab.until(`document.querySelector('main [data-answer-input]') !== null || document.body.innerText.includes('Chapter review')`, 'a grammar card');
    }
    await sleep(400);
    const parts = await tab.evaluate<(string | null)[]>(CLOZE_PARTS);
    // The cue is the line under the card's instruction ("Translate into Japanese").
    const cue = await tab.evaluate<string>(`(() => {
        const lines = document.querySelector('main').innerText.split('\\n').map(line => line.trim()).filter(Boolean);
        return lines[lines.findIndex(line => line.startsWith('Translate into')) + 1] ?? '';
    })()`);
    const blanks = answers.cloze(cue, parts);
    if (!blanks) throw new Error(`no example matches the card "${cue}": ${parts.map(part => part ?? '＿').join('')}`);
    console.log(`    "${cue}": ${parts.map(part => part ?? '＿').join('')} -> ${blanks.map(blank => blank.join('+')).join(' | ')}`);
    await frame(1500);
    for (const [index, blank] of blanks.entries()) {
        await tab.evaluate<void>(`document.querySelectorAll('main [data-answer-input]')[${index}].focus()`);
        // Each word as an IME commits it.
        for (const run of blank) {
            await tab.insertText(run);
            await sleep(30);
            await frame(260);
        }
    }
    await submitAndContinue(tab, frame);
}

// ------------------------------------------------------------------ untrusted data, narrowed once

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(item => typeof item === 'string');
}

async function fetchJson(url: string): Promise<unknown> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response.json();
}

/** The published dataset's inputs to the learner. */
async function learnerInputs(origin: string): Promise<LearnerInputs> {
    const [frequency, kklc, order] = await Promise.all([
        fetchJson(`${origin}/dataset/index/frequency.json`),
        fetchJson(`${origin}/dataset/index/kklc-kanji.json`),
        fetchJson(`${origin}/dataset/grammar/index/teaching-order.json`),
    ]);
    if (!Array.isArray(frequency)) throw new Error('frequency.json is not a list');
    const words: FrequencyIndex = frequency.map(entry => {
        if (!isRecord(entry) || typeof entry.id !== 'string' || !isStringArray(entry.containedKanji)) throw new Error('frequency.json: a malformed entry');
        return { id: entry.id, containedKanji: entry.containedKanji, ...(entry.usuallyKana === true ? { usuallyKana: true as const } : {}) };
    });
    if (!isRecord(kklc)) throw new Error('kklc-kanji.json is not an object');
    const kklcKanji = Object.keys(kklc).sort((a, b) => Number(a) - Number(b)).flatMap(step => {
        const kanji = kklc[step];
        if (!isStringArray(kanji)) throw new Error(`kklc-kanji.json: step ${step} is malformed`);
        return kanji;
    });
    if (!isRecord(order) || !isStringArray(order.order) || !Array.isArray(order.chapters)) throw new Error('teaching-order.json has no order or chapters');
    const grammarChapters: GrammarChapter[] = order.chapters.map(chapter => {
        if (!isRecord(chapter) || typeof chapter.id !== 'string' || typeof chapter.jlptLevel !== 'number' || !isStringArray(chapter.points)) {
            throw new Error('teaching-order.json: a malformed chapter');
        }
        // A chapter's title and summary are in the text layer: the learner reads only its id and points.
        return { id: chapter.id, title: '', summary: '', jlptLevel: chapter.jlptLevel, points: chapter.points };
    });
    return { frequency: words, kklcKanji, grammarOrder: order.order, grammarChapters };
}

/**
 * Runs `task` over `items`, `width` at a time (the dataset is a CDN: a few hundred small files).
 * The results keep the items' order, whichever download ends first, so a run reads them the same way.
 */
async function inBatches<T, R>(items: readonly T[], width: number, task: (item: T) => Promise<R>): Promise<R[]> {
    const results: R[] = [];
    for (let start = 0; start < items.length; start += width) results.push(...await Promise.all(items.slice(start, start + width).map(task)));
    return results;
}

/**
 * What the learner would answer, read through the reader both apps share, so every file is in the
 * English shape the app itself sees (a word's glosses, an example's translation).
 */
async function buildAnswers(origin: string, learner: ReturnType<typeof buildLearner>): Promise<Answers> {
    const reader = publishedDatasetReader({ url: path => `${origin}/dataset/${path}` });
    const words = new Map<string, WordAnswer[]>();
    const studied = await inBatches(learner.progress.learningQueue.map(word => word.vocabId), 16, async id => {
        const vocab = await reader.file<Vocabulary>(`vocab/${id}.json`);
        const glosses = vocab.senses[0]?.glosses ?? [];
        if (glosses.length === 0) throw new Error(`vocab ${id} has no English gloss`);
        return { headword: headwordOf(vocab), answer: { reading: vocab.reading.primary, meaning: typedGloss(glosses) } };
    });
    for (const { headword, answer } of studied) words.set(headword, [...(words.get(headword) ?? []), answer]);

    // A card's sentence is one of a point's curated examples, or one mined from the corpus for it.
    // Not only the learner's points: a contrast turn asks a sibling's sentence, which may be outside
    // the teaching order. Every point at the learner's levels, from the browse index.
    const levels = new Set(learner.progress.grammarQueue.map(point => point.grammarId.split('-')[0]));
    const browse = await fetchJson(`${origin}/dataset/grammar/index/browse.json`);
    if (!isRecord(browse) || !Array.isArray(browse.points)) throw new Error('grammar/index/browse.json has no points');
    const reach = browse.points.flatMap(point => (isRecord(point) && typeof point.id === 'string' && levels.has(point.id.split('-')[0]) ? [point.id] : []));
    const examples: GrammarExample[] = (await inBatches(reach, 16, async id => {
        const [point, mined] = await Promise.all([
            reader.file<GrammarPoint>(`grammar/points/${id}.json`),
            reader.optionalFile<GrammarExample[]>(`grammar/mined/${id}.json`),
        ]);
        return [...point.examples, ...(mined ?? [])];
    })).flat();

    // The fixed runs alone fit several sentences (は … 。): the English cue says which one it is.
    const cloze = (cue: string, parts: readonly (string | null)[]): string[][] | undefined => {
        for (const example of examples) {
            if (example.en.trim() !== cue.trim()) continue;
            const blanks = alignCloze(example, parts);
            if (blanks) return blanks;
        }
        return undefined;
    };

    return { word: (headword, asks, cardText) => pickAnswer(words.get(headword) ?? [], asks, cardText), cloze };
}

// ------------------------------------------------------------------ the tab

/** Pins the page's clock to UNTIL as it opens; time then runs on from there, so animations still play. */
const PIN_CLOCK = `(() => {
    const RealDate = Date;
    const offset = ${UNTIL.getTime()} - RealDate.now();
    class PinnedDate extends RealDate {
        constructor(...args) { if (args.length === 0) super(RealDate.now() + offset); else super(...args); }
        static now() { return RealDate.now() + offset; }
    }
    globalThis.Date = PinnedDate;
})()`;

/**
 * What no shot shows. The text caret blinks on its own clock, so whether a frame caught it lit was a
 * change the tolerance had to absorb (and, in a larger field, did not). The hub's Listening row
 * shows anime covers, art that is not ours to put in the README: the row keeps its text.
 */
const HIDDEN = `document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = '* { caret-color: transparent !important; } main section:has(a[href="/listening"]) > [aria-hidden="true"] { display: none !important; }';
    document.head.append(style);
});`;

async function openShotTab(chrome: Chrome, shot: Shot, scheme: Scheme): Promise<Tab> {
    const { width, height } = shot.viewport ?? (shot.kind === 'still' ? VIEWPORT : GIF_VIEWPORT);
    const tab = await chrome.openTab(width, shot.height ?? height, true, { scale: shot.kind === 'still' ? STILL_SCALE : GIF_SCALE, mobile: false });
    await tab.timezone('UTC');
    await tab.blockUrls(ANALYTICS);
    await tab.beforeEachDocument(PIN_CLOCK);
    await tab.beforeEachDocument(HIDDEN);
    await tab.colorScheme(scheme);
    return tab;
}

/** Puts the learner in the app's storage, as a returning learner's browser holds it, with the theme following the system. */
async function seedLearner(tab: Tab, origin: string, learner: { progress: StoredLearner; settings: UserSettings }, settings: Partial<UserSettings> = {}): Promise<void> {
    await tab.goto(`${origin}/about`, 'Why I Built This');
    await tab.evaluate<void>(`(() => {
        localStorage.clear();
        localStorage.setItem('GOKAN_SRS_PROGRESS', ${JSON.stringify(JSON.stringify(learner.progress))});
        localStorage.setItem('GOKAN_SRS_SETTINGS', ${JSON.stringify(JSON.stringify({ ...learner.settings, ...settings }))});
        localStorage.setItem('gokan-theme', 'system');
        localStorage.setItem('GOKAN_LAST_ACCESS_DATE', new Date().toDateString());
    })()`);
}

// ------------------------------------------------------------------ fingerprints

type Manifest = Record<string, number[][]>;

function readManifest(): Manifest {
    if (!existsSync(MANIFEST)) return {};
    const parsed: unknown = JSON.parse(readFileSync(MANIFEST, 'utf8'));
    if (!isRecord(parsed)) throw new Error(`${MANIFEST} is not an object`);
    const manifest: Manifest = {};
    for (const [file, frames] of Object.entries(parsed)) {
        if (!Array.isArray(frames) || !frames.every(frame => Array.isArray(frame) && frame.every(cell => typeof cell === 'number'))) {
            throw new Error(`${MANIFEST}: ${file} is malformed`);
        }
        manifest[file] = frames;
    }
    return manifest;
}

// ------------------------------------------------------------------ the run

function argument(name: string): string | undefined {
    const at = process.argv.indexOf(`--${name}`);
    return at === -1 ? undefined : process.argv[at + 1];
}

async function main(): Promise<void> {
    const origin = (argument('site') ?? 'https://gokan-srs.com').replace(/\/$/, '');
    const only = argument('only');
    const force = process.argv.includes('--force');
    const shots = SHOTS.filter(shot => !only || only.startsWith(shot.name));
    if (shots.length === 0) throw new Error(`no shot named ${only}`);

    const inputs = await learnerInputs(origin);
    const learner = buildLearner(inputs, UNTIL);
    const answers = await buildAnswers(origin, learner);
    const manifest = readManifest();
    const changed: string[] = [];
    const record = (file: string, bytes: Uint8Array, prints: number[][]): void => {
        const path = join(OUT, file);
        if (!force && existsSync(path) && manifest[file] && sameImage(manifest[file], prints)) {
            console.log(`  ${file}: unchanged`);
            return;
        }
        writeFileSync(path, bytes);
        const why = manifest[file] && !force ? `, ${describeDifference(manifest[file], prints)}` : '';
        manifest[file] = prints;
        changed.push(file);
        console.log(`  ${file}: written (${Math.round(bytes.length / 1024)} KB${why})`);
    };

    const chrome = await launchChrome();
    try {
        for (const shot of shots) {
            const schemes: Scheme[] = shot.kind === 'still' ? ['dark', 'light'] : ['dark'];
            for (const scheme of schemes) {
                const tab = await openShotTab(chrome, shot, scheme);
                try {
                    if (shot.site === 'srs') {
                        const seeded = shot.readingsLeft === undefined ? learner : afterMorningReadings(learner, UNTIL, shot.readingsLeft);
                        await seedLearner(tab, origin, seeded, shot.settings);
                    }
                    const frames: TimedFrame[] = [];
                    const frame = async (delay: number): Promise<void> => {
                        // As a still does: a frame in a face still loading is a change on every run.
                        await tab.evaluate<void>('document.fonts.ready.then(() => undefined)');
                        frames.push({ ...decodePng(await tab.screenshot(true)), delay });
                    };
                    try {
                        await shot.run({ tab, origin, frame, answers });
                    } catch (error) {
                        // What the page showed when the shot stopped: the first thing to look at
                        // (the workflow keeps README_SHOT_FAILURES as the run's artifact).
                        const folder = process.env.README_SHOT_FAILURES ?? tmpdir();
                        mkdirSync(folder, { recursive: true });
                        const failed = join(folder, `${shot.name}-${scheme}.png`);
                        writeFileSync(failed, await tab.screenshot(true));
                        console.error(`  ${shot.name} stopped: the page as it was is ${failed}`);
                        throw error;
                    }
                    if (shot.kind === 'still') {
                        // Web fonts and lazy images settle after the ready text appears.
                        await tab.evaluate<void>('document.fonts.ready.then(() => undefined)');
                        await sleep(500);
                        const png = await tab.screenshot(true);
                        record(`${shot.name}${scheme === 'light' ? '-light' : ''}.png`, png, [fingerprint(decodePng(png))]);
                    } else {
                        if (frames.length === 0) throw new Error(`${shot.name} kept no frame`);
                        record(`${shot.name}.gif`, encodeGif(frames), frames.map(fingerprint));
                    }
                } finally {
                    await tab.close();
                }
            }
        }
    } finally {
        await chrome.kill();
    }

    if (changed.length > 0) writeFileSync(MANIFEST, `${JSON.stringify(manifest)}\n`);
    console.log(changed.length > 0 ? `Changed: ${changed.join(', ')}` : 'No image changed.');
}

await main();
