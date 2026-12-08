// Types for the two things scripts/readme-screenshots.ts uses that ship none: Bun's clock, which
// the README learner's simulated weeks run on (the root tsconfig types Node, not Bun), and gifenc,
// which encodes the README's GIFs. Each declares only what the scripts call, as the library does it.

declare module 'bun:test' {
    /** Sets the time every `new Date()` and `Date.now()` returns, until called again (no argument: the real time). */
    export function setSystemTime(now?: Date | number): void;
}

declare module 'gifenc' {
    /** A colour as [r, g, b]. */
    export type GifColor = [number, number, number];
    export interface GifEncoder {
        writeFrame(index: Uint8Array, width: number, height: number, options: { palette: GifColor[]; delay: number; repeat?: number }): void;
        finish(): void;
        bytes(): Uint8Array;
    }
    export function GIFEncoder(): GifEncoder;
    /** A palette of at most `maxColors` for RGBA pixels. */
    export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number): GifColor[];
    /** Each RGBA pixel's index in `palette`. */
    export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: GifColor[]): Uint8Array;
}
