// The screenshots of the app on the home page (#327): the README's stills, which the README
// workflow takes from production (#248) into the repository's ressources/. The asset build copies
// them byte for byte into the site (vite.assets.config.ts), so the README and the home page never
// drift and the build stays reproducible: PNG as they are, no conversion and no image tooling.
// Loaded under Node by that config too, so this module imports nothing.

/** Where the stills live, from the repository's root. */
export const APP_SHOTS_SOURCE = 'ressources';

/** Where the site serves them, under its base path: a directory with no dot, so CloudFront asks the bucket by the file's own. */
export const APP_SHOTS_DIR = 'app-shots';

/** The stills the home page shows: the hub large, the grammar library and the statistics beside it. */
export const APP_SHOT_NAMES = ['gokan-srs-hub', 'gokan-srs-grammar-library', 'gokan-srs-statistics'] as const;

export type AppShotName = (typeof APP_SHOT_NAMES)[number];

export type AppShotTheme = 'light' | 'dark';

/**
 * Each still's size in pixels, its `width` and `height` in the markup so the page does not move as
 * it loads. A test reads them from the files, light and dark alike.
 */
export const APP_SHOT_SIZES: Record<AppShotName, { width: number; height: number }> = {
    'gokan-srs-hub': { width: 2560, height: 1920 },
    'gokan-srs-grammar-library': { width: 2560, height: 1440 },
    'gokan-srs-statistics': { width: 2560, height: 2000 },
};

/** A still's file: the dark one is `<name>.png`, the light one `<name>-light.png` (the README workflow's names). */
export function appShotFile(name: AppShotName, theme: AppShotTheme): string {
    return `${name}${theme === 'light' ? '-light' : ''}.png`;
}

/** Every file the build copies, light and dark. */
export function appShotFiles(): string[] {
    return APP_SHOT_NAMES.flatMap(name => [appShotFile(name, 'light'), appShotFile(name, 'dark')]);
}
