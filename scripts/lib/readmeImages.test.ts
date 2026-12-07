import { describe, expect, it } from 'vitest';
import { describeDifference, fingerprint, sameImage, type Frame } from './readmeImages';

/** A width x height frame of one grey, with an optional darker square. */
function frame(width: number, height: number, grey: number, square?: { x: number; y: number; size: number; grey: number }): Frame {
    const rgba = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const inside = square && x >= square.x && x < square.x + square.size && y >= square.y && y < square.y + square.size;
            const value = inside ? square.grey : grey;
            rgba.set([value, value, value, 255], (y * width + x) * 4);
        }
    }
    return { width, height, rgba };
}

describe('readme image fingerprints', () => {
    it('are the same for the same image', () => {
        const print = fingerprint(frame(256, 128, 200));
        expect(sameImage([print], [fingerprint(frame(256, 128, 200))])).toBe(true);
    });

    it('ignore a caret-sized mark (antialiasing, a blinking caret)', () => {
        // One pixel of a 4x4 cell, 40 greys darker, moves the cell by under 3.
        const caret = frame(256, 128, 200, { x: 8, y: 8, size: 1, grey: 160 });
        expect(sameImage([fingerprint(frame(256, 128, 200))], [fingerprint(caret)])).toBe(true);
    });

    it('see a changed word (a cell turned over)', () => {
        const word = frame(256, 128, 200, { x: 8, y: 8, size: 4, grey: 40 });
        expect(sameImage([fingerprint(frame(256, 128, 200))], [fingerprint(word)])).toBe(false);
    });

    it('see a GIF that gained a frame', () => {
        const print = fingerprint(frame(64, 32, 100));
        expect(sameImage([print], [print, print])).toBe(false);
        expect(describeDifference([print], [print, print])).toBe('1 frames before, 2 now');
    });

    it('name the cell that moved most', () => {
        const word = frame(256, 128, 200, { x: 8, y: 8, size: 4, grey: 40 });
        expect(describeDifference([fingerprint(frame(256, 128, 200))], [fingerprint(word)])).toBe('frame 0, cell (2, 2) of 64x32 moved 160');
    });
});
