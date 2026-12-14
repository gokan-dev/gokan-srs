import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_SHOT_NAMES, APP_SHOT_SIZES, APP_SHOTS_DIR, APP_SHOTS_SOURCE, appShotFile, appShotFiles } from './appShots';
import { isDictionaryFilePath } from './servedPaths';

const repositoryRoot = new URL('../../../../', import.meta.url);

/** A PNG's size from its header: the IHDR chunk, first after the 8-byte signature. */
function pngSize(bytes: Buffer): { width: number; height: number } {
    expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(bytes.subarray(12, 16).toString('latin1')).toBe('IHDR');
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('app shots', () => {
    it('names the dark still <name>.png and the light one <name>-light.png', () => {
        expect(appShotFile('gokan-home-hub', 'dark')).toBe('gokan-home-hub.png');
        expect(appShotFile('gokan-home-hub', 'light')).toBe('gokan-home-hub-light.png');
        expect(appShotFiles()).toHaveLength(APP_SHOT_NAMES.length * 2);
    });

    it('gives each still the size its files have, light and dark', () => {
        for (const name of APP_SHOT_NAMES) {
            for (const theme of ['light', 'dark'] as const) {
                const bytes = readFileSync(new URL(`${APP_SHOTS_SOURCE}/${appShotFile(name, theme)}`, repositoryRoot));
                expect(pngSize(bytes), appShotFile(name, theme)).toEqual(APP_SHOT_SIZES[name]);
            }
        }
    });

    it('serves them as files, from the bucket', () => {
        for (const file of appShotFiles()) expect(isDictionaryFilePath(`${APP_SHOTS_DIR}/${file}`)).toBe(true);
    });
});
