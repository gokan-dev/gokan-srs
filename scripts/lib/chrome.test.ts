import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Chrome, launchChrome } from './chrome';

// A real Chrome (the CI runner ships one): what is under test is where Chrome draws a fixed element
// in a whole-page capture, which only Chrome can say. The pixels are read back in the same page,
// through a canvas, so the test needs no image library.

const BAR = 'rgb(255, 0, 0)';
const PAGE = `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#fff">
<div style="height:3000px">ready</div>
<nav style="position:fixed;left:0;right:0;bottom:0;height:56px;background:${BAR}"></nav>
</body></html>`;

/** The colour of the PNG's pixel at (x, y), decoded by the page. */
function pixelAt(png: Uint8Array, x: number, y: number): string {
    const source = `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
    return `(async () => {
        const image = new Image();
        image.src = ${JSON.stringify(source)};
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        const [r, g, b] = context.getImageData(${x}, ${y < 0 ? `image.height + ${y}` : y}, 1, 1).data;
        return 'rgb(' + r + ', ' + g + ', ' + b + ')';
    })()`;
}

describe('a whole-page screenshot', () => {
    let chrome: Chrome;
    beforeAll(async () => { chrome = await launchChrome(); }, 90_000);
    afterAll(async () => { await chrome.kill(); });

    it('draws a fixed bottom bar at the page\'s bottom, not where the first screen ends', async () => {
        const tab = await chrome.openTab(375, 812, true, { mobile: true });
        try {
            await tab.goto(`data:text/html,${encodeURIComponent(PAGE)}`, 'ready');
            const png = await tab.screenshot();
            expect(await tab.evaluate<string>(pixelAt(png, 187, -10))).toBe(BAR);
            expect(await tab.evaluate<string>(pixelAt(png, 187, 790))).toBe('rgb(255, 255, 255)');
            // The viewport is put back: the page still reads one phone screen tall.
            expect(await tab.evaluate<number>('innerHeight')).toBe(812);
        } finally {
            await tab.close();
        }
    }, 60_000);
});
