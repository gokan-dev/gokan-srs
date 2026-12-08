import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEADER_DESTINATIONS } from '../../apps/gokan-srs/src/utils/navigation.utils';
import { NOT_SHOWN, README_SHOTS, navCoverageProblems, readmeImageProblems } from './readmeShots';

describe('the README and the app', () => {
    it('show the images the screenshot script takes, and no other', () => {
        expect(readmeImageProblems(readFileSync('README.md', 'utf8'), README_SHOTS)).toEqual([]);
    });

    it('cover every header destination, or say why not', () => {
        expect(navCoverageProblems(HEADER_DESTINATIONS, README_SHOTS, NOT_SHOWN)).toEqual([]);
    });
});

describe('readmeImageProblems', () => {
    const shots = [{ name: 'hub', kind: 'still' }, { name: 'quiz', kind: 'gif' }] as const;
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
});

describe('navCoverageProblems', () => {
    const destinations = [
        { label: 'Study', to: '/', sections: [] },
        { label: 'Grammar', to: '/grammar/chapters', sections: ['/grammar/'] },
        { label: 'Kanji', to: '/kanji', sections: ['/kanji'] },
    ];
    const shots = [{ site: 'srs', shows: '/' }, { site: 'srs', shows: '/grammar/browse' }] as const;

    it('counts a page inside a destination\'s sections, and a destination named with a reason', () => {
        expect(navCoverageProblems(destinations, shots, { Kanji: 'not yet' })).toEqual([]);
    });

    it('names a new destination with no shot and no reason', () => {
        expect(navCoverageProblems(destinations, shots, {})).toEqual(['Kanji (/kanji) has no README shot: add one to readmeShots.ts and a README section, or say why in NOT_SHOWN']);
    });

    it('counts a page as the app\'s header does: /kanjiX is not inside Kanji', () => {
        expect(navCoverageProblems(destinations, [...shots, { site: 'srs', shows: '/kanjiX' }], {}))
            .toEqual(['Kanji (/kanji) has no README shot: add one to readmeShots.ts and a README section, or say why in NOT_SHOWN']);
    });

    it('does not count a dictionary page as the app\'s', () => {
        expect(navCoverageProblems(destinations, [{ site: 'srs', shows: '/' }, { site: 'dictionary', shows: '/grammar/x' }], { Kanji: 'not yet' }))
            .toEqual(['Grammar (/grammar/chapters) has no README shot: add one to readmeShots.ts and a README section, or say why in NOT_SHOWN']);
    });

    it('names a reason left behind once a shot shows the destination, or once it is gone', () => {
        expect(navCoverageProblems(destinations, [...shots, { site: 'srs', shows: '/kanji' }], { Kanji: 'not yet' })).toEqual(['Kanji is shown by a README shot: take it out of NOT_SHOWN']);
        expect(navCoverageProblems(destinations, shots, { Kanji: 'not yet', Shop: 'gone' })).toEqual(['NOT_SHOWN names Shop, which is no longer a header destination']);
    });
});
