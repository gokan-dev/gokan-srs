import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEADER_DESTINATIONS } from '../../apps/gokan-srs/src/utils/navigation.utils';
import { NOT_SHOWN, SHOTS, navCoverageProblems, readmeImageProblems, shotFiles } from './readmeShots';

describe('the README and the app', () => {
    it('show the images the screenshot script takes, and no other', () => {
        expect(readmeImageProblems(readFileSync('README.md', 'utf8'), SHOTS)).toEqual([]);
    });

    it('cover every header destination, or say why not', () => {
        expect(navCoverageProblems(HEADER_DESTINATIONS, SHOTS, NOT_SHOWN)).toEqual([]);
    });
});

describe('the dictionary home page\'s stills', () => {
    const home = SHOTS.filter(shot => shot.shownIn === 'dictionary-home');
    const readme = readFileSync('README.md', 'utf8');

    it('are the app\'s hub, grammar library and statistics, each taken in both schemes', () => {
        expect(home.map(shot => [shot.site, shot.shows])).toEqual([['srs', '/'], ['srs', '/grammar/browse'], ['srs', '/stats']]);
        expect(home.flatMap(shotFiles)).toEqual([
            'gokan-home-hub.png', 'gokan-home-hub-light.png',
            'gokan-home-grammar-library.png', 'gokan-home-grammar-library-light.png',
            'gokan-home-statistics.png', 'gokan-home-statistics-light.png',
        ]);
    });

    it('are named apart from the README\'s, and none is in the README', () => {
        const readmeFiles = new Set(SHOTS.filter(shot => shot.shownIn === 'readme').flatMap(shotFiles));
        for (const file of home.flatMap(shotFiles)) {
            expect(readmeFiles.has(file)).toBe(false);
            expect(readme).not.toContain(`ressources/${file}`);
        }
    });
});

describe('readmeImageProblems', () => {
    const shots = [{ name: 'hub', kind: 'still', shownIn: 'readme' }, { name: 'quiz', kind: 'gif', shownIn: 'readme' }] as const;
    const readme = '<source srcset="ressources/hub-light.png">\n<img src="ressources/hub.png">\n<img src="ressources/quiz.gif">';

    it('accepts a still in both schemes and a GIF', () => {
        expect(readmeImageProblems(readme, shots)).toEqual([]);
    });

    it('names a shot the README does not show', () => {
        expect(readmeImageProblems(readme.replace('ressources/quiz.gif', ''), shots)).toEqual(['quiz.gif is taken by readme-screenshots.ts but the README does not show it']);
    });

    it('names an image no shot takes again, a still missing its light scheme included', () => {
        expect(readmeImageProblems(`${readme}\n![](ressources/old.png)`, shots)).toEqual(['the README shows old.png, which no shot in readmeShots.ts takes again']);
        expect(readmeImageProblems(readme.replace('ressources/hub-light.png', ''), shots)).toEqual(['hub-light.png is taken by readme-screenshots.ts but the README does not show it']);
    });

    it('does not ask the README for a shot shown elsewhere, and names it if the README shows it', () => {
        const withHome = [...shots, { name: 'home-hub', kind: 'still', shownIn: 'dictionary-home' }] as const;
        expect(readmeImageProblems(readme, withHome)).toEqual([]);
        expect(readmeImageProblems(`${readme}\n![](ressources/home-hub.png)`, withHome)).toEqual(['the README shows home-hub.png, a shot for dictionary-home, not the README']);
    });
});

describe('navCoverageProblems', () => {
    const destinations = [
        { label: 'Study', to: '/', sections: [] },
        { label: 'Grammar', to: '/grammar/chapters', sections: ['/grammar/'] },
        { label: 'Kanji', to: '/kanji', sections: ['/kanji'] },
    ];
    const shots = [{ site: 'srs', shows: '/', shownIn: 'readme' }, { site: 'srs', shows: '/grammar/browse', shownIn: 'readme' }] as const;

    it('counts a page inside a destination\'s sections, and a destination named with a reason', () => {
        expect(navCoverageProblems(destinations, shots, { Kanji: 'not yet' })).toEqual([]);
    });

    it('names a new destination with no shot and no reason', () => {
        expect(navCoverageProblems(destinations, shots, {})).toEqual(['Kanji (/kanji) has no README shot: add one to readmeShots.ts and a README section, or say why in NOT_SHOWN']);
    });

    it('counts a page as the app\'s header does: /kanjiX is not inside Kanji', () => {
        expect(navCoverageProblems(destinations, [...shots, { site: 'srs', shows: '/kanjiX', shownIn: 'readme' }], {}))
            .toEqual(['Kanji (/kanji) has no README shot: add one to readmeShots.ts and a README section, or say why in NOT_SHOWN']);
    });

    it('does not count a dictionary page as the app\'s', () => {
        expect(navCoverageProblems(destinations, [{ site: 'srs', shows: '/', shownIn: 'readme' }, { site: 'dictionary', shows: '/grammar/x', shownIn: 'readme' }], { Kanji: 'not yet' }))
            .toEqual(['Grammar (/grammar/chapters) has no README shot: add one to readmeShots.ts and a README section, or say why in NOT_SHOWN']);
    });

    it('does not count a shot shown outside the README', () => {
        expect(navCoverageProblems(destinations, [...shots, { site: 'srs', shows: '/kanji', shownIn: 'dictionary-home' }], {}))
            .toEqual(['Kanji (/kanji) has no README shot: add one to readmeShots.ts and a README section, or say why in NOT_SHOWN']);
    });

    it('names a reason left behind once a shot shows the destination, or once it is gone', () => {
        expect(navCoverageProblems(destinations, [...shots, { site: 'srs', shows: '/kanji', shownIn: 'readme' }], { Kanji: 'not yet' })).toEqual(['Kanji is shown by a README shot: take it out of NOT_SHOWN']);
        expect(navCoverageProblems(destinations, shots, { Kanji: 'not yet', Shop: 'gone' })).toEqual(['NOT_SHOWN names Shop, which is no longer a header destination']);
    });
});
