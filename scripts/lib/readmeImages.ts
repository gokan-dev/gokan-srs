/**
 * Images for the README (scripts/readme-screenshots.ts): Chrome's PNGs decoded to RGBA, GIFs
 * encoded from frames, and the fingerprint that decides whether a new capture is a change.
 *
 * A fingerprint is each frame shrunk to a small grid of average greys. Two captures of an
 * unchanged page differ only by antialiasing, which the averaging erases, so an image is rewritten
 * only when the product it shows changed, and a run on an unchanged site commits nothing.
 */
import { decode } from 'fast-png';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';

export interface Frame {
    width: number;
    height: number;
    /** RGBA, 4 bytes a pixel. */
    rgba: Uint8Array;
}

/** A GIF frame and how long it shows, in milliseconds. */
export interface TimedFrame extends Frame {
    delay: number;
}

/** A PNG (as Chrome's screenshots give it, RGB or RGBA, 8 bits a channel) as RGBA pixels. */
export function decodePng(png: Uint8Array): Frame {
    const image = decode(png);
    if (image.depth !== 8 || (image.channels !== 3 && image.channels !== 4)) {
        throw new Error(`unexpected PNG: ${image.channels} channels at ${image.depth} bits`);
    }
    const source = image.data;
    if (image.channels === 4) return { width: image.width, height: image.height, rgba: Uint8Array.from(source) };
    const rgba = new Uint8Array(image.width * image.height * 4);
    for (let pixel = 0, from = 0; from < source.length; pixel += 4, from += 3) {
        rgba[pixel] = source[from];
        rgba[pixel + 1] = source[from + 1];
        rgba[pixel + 2] = source[from + 2];
        rgba[pixel + 3] = 255;
    }
    return { width: image.width, height: image.height, rgba };
}

/** A looping GIF, each frame with its own palette (text stays crisp where a shared one would band). */
export function encodeGif(frames: readonly TimedFrame[]): Uint8Array {
    const gif = GIFEncoder();
    for (const frame of frames) {
        const palette = quantize(frame.rgba, 256);
        gif.writeFrame(applyPalette(frame.rgba, palette), frame.width, frame.height, { palette, delay: frame.delay, repeat: 0 });
    }
    gif.finish();
    return gif.bytes();
}

const GRID_COLUMNS = 64;
const GRID_ROWS = 32;
/**
 * How far a cell's grey may move (of 255) before the image counts as changed. A blinking caret,
 * caught in one run's frame and not the next, moves its cell by up to about 10; a changed word
 * moves its cells by several times that.
 */
const CELL_TOLERANCE = 12;

/** A frame as GRID_COLUMNS x GRID_ROWS average greys, row by row. */
export function fingerprint(frame: Frame): number[] {
    const sums = new Array<number>(GRID_COLUMNS * GRID_ROWS).fill(0);
    const counts = new Array<number>(GRID_COLUMNS * GRID_ROWS).fill(0);
    for (let y = 0; y < frame.height; y++) {
        const row = Math.min(GRID_ROWS - 1, Math.floor(y * GRID_ROWS / frame.height));
        for (let x = 0; x < frame.width; x++) {
            const cell = row * GRID_COLUMNS + Math.min(GRID_COLUMNS - 1, Math.floor(x * GRID_COLUMNS / frame.width));
            const at = (y * frame.width + x) * 4;
            sums[cell] += 0.299 * frame.rgba[at] + 0.587 * frame.rgba[at + 1] + 0.114 * frame.rgba[at + 2];
            counts[cell]++;
        }
    }
    return sums.map((sum, cell) => Math.round(sum / Math.max(1, counts[cell])));
}

/** How two fingerprints differ, for the log: their frame counts, or the largest grey step and where. */
export function describeDifference(before: readonly (readonly number[])[], after: readonly (readonly number[])[]): string {
    if (before.length !== after.length) return `${before.length} frames before, ${after.length} now`;
    let worst = { step: 0, frame: 0, cell: 0 };
    before.forEach((frame, index) => frame.forEach((grey, cell) => {
        const step = Math.abs(grey - (after[index][cell] ?? grey));
        if (step > worst.step) worst = { step, frame: index, cell };
    }));
    return `frame ${worst.frame}, cell (${worst.cell % GRID_COLUMNS}, ${Math.floor(worst.cell / GRID_COLUMNS)}) of ${GRID_COLUMNS}x${GRID_ROWS} moved ${worst.step}`;
}

/** Whether two images' fingerprints (a list of frames each) show the same thing. */
export function sameImage(before: readonly (readonly number[])[], after: readonly (readonly number[])[]): boolean {
    return before.length === after.length
        && before.every((frame, index) => frame.length === after[index].length
            && frame.every((grey, cell) => Math.abs(grey - after[index][cell]) <= CELL_TOLERANCE));
}
