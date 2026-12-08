/**
 * The README's images (issue #248): which shots scripts/readme-screenshots.ts takes, and the two
 * checks that keep them in step with the README and with the app. The script holds how each shot
 * is reached; this list holds what it is, so a test can read it without starting Chrome.
 */
import { isDestinationActive, type NavDestination } from '../../apps/gokan-srs/src/utils/navigation.utils';

export interface ShotPlan {
    /** Its file in ressources/: a still is `<name>.png` (dark) and `<name>-light.png`, a GIF `<name>.gif`. */
    name: string;
    site: 'srs' | 'dictionary';
    kind: 'still' | 'gif';
    /** The page the shot ends on, as the site's path: what the coverage check reads. */
    shows: string;
}

export const README_SHOTS = [
    { name: 'gokan-srs-hub', site: 'srs', kind: 'still', shows: '/' },
    { name: 'gokan-srs-vocab-quiz', site: 'srs', kind: 'gif', shows: '/quiz' },
    { name: 'gokan-quiz-grammar-clauze', site: 'srs', kind: 'gif', shows: '/grammar' },
    { name: 'gokan-srs-search-and-learn', site: 'srs', kind: 'gif', shows: '/vocab/' },
    { name: 'gokan-srs-grammar-library', site: 'srs', kind: 'still', shows: '/grammar/browse' },
    { name: 'gokan-srs-statistics', site: 'srs', kind: 'still', shows: '/stats' },
    { name: 'gokan-dictionary-home', site: 'dictionary', kind: 'still', shows: '/dictionary/' },
    { name: 'gokan-dictionary-vocab-page', site: 'dictionary', kind: 'still', shows: '/dictionary/vocab/1358280/' },
] as const satisfies readonly ShotPlan[];

export type ShotName = (typeof README_SHOTS)[number]['name'];

/**
 * The app's header destinations the README shows no image of, each with why. A new destination
 * fails the coverage check until it has a shot (and its README section) or a line here: the
 * README falls behind the app only by a decision someone wrote down.
 */
export const NOT_SHOWN: Readonly<Record<string, string>> = {
    Listening: 'Shown in brief by the hub\'s Listening row. Its library is anime cover art, which is not ours to put in the README.',
    Kanji: 'The README has no section on the kanji pages yet.',
};

/** The files a shot writes. */
export function shotFiles(shot: Pick<ShotPlan, 'name' | 'kind'>): string[] {
    return shot.kind === 'still' ? [`${shot.name}.png`, `${shot.name}-light.png`] : [`${shot.name}.gif`];
}

/** The README's images and the shots' files, both ways: a shot nobody shows, or an image no shot takes again. */
export function readmeImageProblems(readme: string, shots: readonly Pick<ShotPlan, 'name' | 'kind'>[]): string[] {
    const shown = new Set([...readme.matchAll(/ressources\/([\w.-]+\.(?:png|gif))/g)].map(match => match[1]));
    const taken = new Set(shots.flatMap(shotFiles));
    return [
        ...[...taken].filter(file => !shown.has(file)).map(file => `${file} is taken by readme-screenshots.ts but the README does not show it`),
        ...[...shown].filter(file => !taken.has(file)).map(file => `the README shows ${file}, which no shot in readmeShots.ts takes again`),
    ];
}

/**
 * Every destination is shown by an app shot or named in `notShown`, and `notShown` names only
 * destinations no shot shows. A shot shows a destination when the app's header would mark it
 * active on the shot's page (isDestinationActive).
 */
export function navCoverageProblems(destinations: readonly NavDestination[], shots: readonly Pick<ShotPlan, 'site' | 'shows'>[], notShown: Readonly<Record<string, string>>): string[] {
    const appPages = shots.filter(shot => shot.site === 'srs').map(shot => shot.shows);
    const covered = (destination: NavDestination): boolean => appPages.some(page => isDestinationActive(page, destination));
    const labels = new Set(destinations.map(destination => destination.label));
    return [
        ...destinations.flatMap(destination => {
            if (covered(destination)) return destination.label in notShown ? [`${destination.label} is shown by a README shot: take it out of NOT_SHOWN`] : [];
            return destination.label in notShown ? [] : [`${destination.label} (${destination.to}) has no README shot: add one to readmeShots.ts and a README section, or say why in NOT_SHOWN`];
        }),
        ...Object.keys(notShown).filter(label => !labels.has(label)).map(label => `NOT_SHOWN names ${label}, which is no longer a header destination`),
    ];
}
